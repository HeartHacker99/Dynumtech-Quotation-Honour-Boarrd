<script setup lang="ts">
import { Head, Link, router } from '@inertiajs/vue3';
import { computed, reactive, ref } from 'vue';
import ConfirmDialog from '@/components/ConfirmDialog.vue';
import EmptyState from '@/components/EmptyState.vue';
import PageHeader from '@/components/PageHeader.vue';
import SearchInput from '@/components/SearchInput.vue';
import { Button } from '@/components/ui/button';
import ViewModeToggle from '@/components/ViewModeToggle.vue';
import AppLayout from '@/layouts/AppLayout.vue';
import { formatHumanDateTime } from '@/lib/dates';
import { dashboard } from '@/routes';
import { create, destroy, edit, index } from '@/routes/users';
import type { BreadcrumbItem } from '@/types';

type UserItem = {
    id: number;
    name: string;
    email: string;
    organisation_name: string | null;
    is_super_admin: boolean;
    is_active: boolean;
    profile_photo_path: string | null;
    profile_photo_url: string | null;
    logo_path: string | null;
    logo_url: string | null;
    created_at: string | null;
};

type PaginationLink = {
    url: string | null;
    label: string;
    active: boolean;
};

type UsersPayload = {
    data: UserItem[];
    links: PaginationLink[];
};

const props = defineProps<{
    filters: {
        search: string;
        status: string;
    };
    users: UsersPayload;
}>();

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Dashboard',
        href: dashboard(),
    },
    {
        title: 'Profiles',
        href: index(),
    },
];

const filters = reactive({
    search: props.filters.search,
    status: props.filters.status,
});

const hasUsers = computed(() => props.users.data.length > 0);
const viewMode = ref<'table' | 'grid'>('table');

const applyFilters = () => {
    router.get(
        index().url,
        {
            search: filters.search || undefined,
            status: filters.status === 'all' ? undefined : filters.status,
        },
        {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        },
    );
};

const clearFilters = () => {
    filters.search = '';
    filters.status = 'all';
    applyFilters();
};

const deleteUser = (userId: number) => {
    router.delete(destroy({ user: userId }).url, {
        preserveScroll: true,
    });
};
</script>

<template>
    <Head title="Profiles" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-col gap-6 p-4 md:p-6">
            <PageHeader
                title="Profiles"
                description="Manage user accounts, access level, and organisation details."
            >
                <template #actions>
                    <Button as-child>
                        <Link :href="create()">Add user</Link>
                    </Button>
                </template>
            </PageHeader>

            <div class="brand-surface grid gap-4 p-5">
                <div class="flex flex-col gap-3 md:flex-row">
                    <div class="flex-1">
                        <SearchInput
                            v-model="filters.search"
                            placeholder="Search by name, email, or organisation"
                        />
                    </div>
                    <select v-model="filters.status" class="brand-select">
                        <option value="all">All users</option>
                        <option value="active">Active only</option>
                        <option value="inactive">Inactive only</option>
                    </select>
                    <Button @click="applyFilters">Apply</Button>
                    <Button variant="secondary" @click="clearFilters">
                        Reset
                    </Button>
                    <ViewModeToggle
                        v-model="viewMode"
                        storage-key="users-index-view-mode"
                    />
                </div>

                <EmptyState
                    v-if="!hasUsers"
                    title="No users found"
                    description="Create your first managed profile or adjust the filters to see more results."
                >
                    <template #action>
                        <Button as-child>
                            <Link :href="create()">Create user</Link>
                        </Button>
                    </template>
                </EmptyState>

                <div v-else-if="viewMode === 'table'" class="brand-table">
                    <div class="overflow-x-auto">
                        <table
                            class="min-w-full divide-y divide-sidebar-border/70"
                        >
                            <thead class="brand-table-head">
                                <tr
                                    class="text-left text-sm text-muted-foreground"
                                >
                                    <th class="px-4 py-3 font-medium">User</th>
                                    <th class="px-4 py-3 font-medium">
                                        Organisation
                                    </th>
                                    <th class="px-4 py-3 font-medium">Role</th>
                                    <th class="px-4 py-3 font-medium">
                                        Status
                                    </th>
                                    <th class="px-4 py-3 font-medium">
                                        Created
                                    </th>
                                    <th
                                        class="px-4 py-3 text-right font-medium"
                                    >
                                        Actions
                                    </th>
                                </tr>
                            </thead>
                            <tbody
                                class="brand-table-body divide-y divide-sidebar-border/70"
                            >
                                <tr
                                    v-for="user in users.data"
                                    :key="user.id"
                                    class="text-sm"
                                >
                                    <td class="px-4 py-4">
                                        <div class="flex items-center gap-3">
                                            <div
                                                class="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-muted font-semibold text-foreground"
                                            >
                                                <img
                                                    v-if="
                                                        user.profile_photo_url
                                                    "
                                                    :src="
                                                        user.profile_photo_url
                                                    "
                                                    :alt="user.name"
                                                    class="size-full object-cover"
                                                />
                                                <span v-else>
                                                    {{ user.name.charAt(0) }}
                                                </span>
                                            </div>
                                            <div class="space-y-0.5">
                                                <p
                                                    class="font-medium text-foreground"
                                                >
                                                    {{ user.name }}
                                                </p>
                                                <p
                                                    class="text-muted-foreground"
                                                >
                                                    {{ user.email }}
                                                </p>
                                            </div>
                                        </div>
                                    </td>
                                    <td class="px-4 py-4 text-muted-foreground">
                                        {{
                                            user.organisation_name ||
                                            'Unassigned'
                                        }}
                                    </td>
                                    <td class="px-4 py-4">
                                        <span
                                            class="inline-flex rounded-full px-2.5 py-1 text-xs font-medium"
                                            :class="
                                                user.is_super_admin
                                                    ? 'bg-primary/10 text-primary'
                                                    : 'bg-secondary text-secondary-foreground'
                                            "
                                        >
                                            {{
                                                user.is_super_admin
                                                    ? 'Super Admin'
                                                    : 'User'
                                            }}
                                        </span>
                                    </td>
                                    <td class="px-4 py-4">
                                        <span
                                            class="inline-flex rounded-full px-2.5 py-1 text-xs font-medium"
                                            :class="
                                                user.is_active
                                                    ? 'bg-primary/10 text-primary'
                                                    : 'bg-amber-100 text-amber-700'
                                            "
                                        >
                                            {{
                                                user.is_active
                                                    ? 'Active'
                                                    : 'Inactive'
                                            }}
                                        </span>
                                    </td>
                                    <td class="px-4 py-4 text-muted-foreground">
                                        {{
                                            formatHumanDateTime(user.created_at)
                                        }}
                                    </td>
                                    <td class="px-4 py-4">
                                        <div class="flex justify-end gap-2">
                                            <Button
                                                variant="secondary"
                                                size="sm"
                                                as-child
                                            >
                                                <Link
                                                    :href="
                                                        edit({ user: user.id })
                                                    "
                                                >
                                                    Edit
                                                </Link>
                                            </Button>
                                            <ConfirmDialog
                                                title="Delete user?"
                                                description="This will permanently remove the user account, profile photo, and any uploaded crest/logo."
                                                confirm-text="Delete user"
                                                destructive
                                                @confirm="deleteUser(user.id)"
                                            >
                                                <template #trigger>
                                                    <Button
                                                        variant="destructive"
                                                        size="sm"
                                                    >
                                                        Delete
                                                    </Button>
                                                </template>
                                            </ConfirmDialog>
                                        </div>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>

                <div
                    v-else
                    class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4"
                >
                    <div
                        v-for="user in users.data"
                        :key="user.id"
                        class="brand-surface p-5"
                    >
                        <div class="flex items-start gap-3">
                            <div
                                class="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-muted font-semibold text-foreground"
                            >
                                <img
                                    v-if="user.profile_photo_url"
                                    :src="user.profile_photo_url"
                                    :alt="user.name"
                                    class="size-full object-cover"
                                />
                                <span v-else>{{ user.name.charAt(0) }}</span>
                            </div>

                            <div class="min-w-0 flex-1 space-y-1">
                                <h3
                                    class="truncate font-semibold text-foreground"
                                >
                                    {{ user.name }}
                                </h3>
                                <p
                                    class="truncate text-sm text-muted-foreground"
                                >
                                    {{ user.email }}
                                </p>
                            </div>
                        </div>

                        <div class="mt-4 flex flex-wrap gap-2">
                            <span
                                class="inline-flex rounded-full px-2.5 py-1 text-xs font-medium"
                                :class="
                                    user.is_super_admin
                                        ? 'bg-primary/10 text-primary'
                                        : 'bg-secondary text-secondary-foreground'
                                "
                            >
                                {{
                                    user.is_super_admin ? 'Super Admin' : 'User'
                                }}
                            </span>

                            <span
                                class="inline-flex rounded-full px-2.5 py-1 text-xs font-medium"
                                :class="
                                    user.is_active
                                        ? 'bg-primary/10 text-primary'
                                        : 'bg-amber-100 text-amber-700'
                                "
                            >
                                {{ user.is_active ? 'Active' : 'Inactive' }}
                            </span>
                        </div>

                        <div
                            class="mt-4 grid gap-1 text-xs text-muted-foreground"
                        >
                            <p>
                                Organisation:
                                {{ user.organisation_name || 'Unassigned' }}
                            </p>
                            <p>
                                Created:
                                {{ formatHumanDateTime(user.created_at) }}
                            </p>
                        </div>

                        <div class="mt-4 flex flex-wrap items-center gap-2">
                            <Button variant="secondary" size="sm" as-child>
                                <Link :href="edit({ user: user.id })">
                                    Edit
                                </Link>
                            </Button>

                            <ConfirmDialog
                                title="Delete user?"
                                description="This will permanently remove the user account, profile photo, and any uploaded crest/logo."
                                confirm-text="Delete user"
                                destructive
                                @confirm="deleteUser(user.id)"
                            >
                                <template #trigger>
                                    <Button variant="destructive" size="sm">
                                        Delete
                                    </Button>
                                </template>
                            </ConfirmDialog>
                        </div>
                    </div>
                </div>

                <div
                    v-if="hasUsers"
                    class="flex flex-wrap items-center justify-end gap-2 border-t border-sidebar-border/70 pt-4"
                >
                    <template v-for="link in users.links" :key="link.label">
                        <Button
                            v-if="link.url"
                            :variant="link.active ? 'default' : 'secondary'"
                            size="sm"
                            as-child
                        >
                            <Link
                                :href="link.url"
                                preserve-scroll
                                v-html="link.label"
                            />
                        </Button>
                        <Button
                            v-else
                            :variant="link.active ? 'default' : 'secondary'"
                            size="sm"
                            disabled
                            v-html="link.label"
                        />
                    </template>
                </div>
            </div>
        </div>
    </AppLayout>
</template>
