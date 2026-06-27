<script setup lang="ts">
import { Head, Link, router } from '@inertiajs/vue3';
import { computed, reactive, ref } from 'vue';
import EmptyState from '@/components/EmptyState.vue';
import ImageGrid from '@/components/images/ImageGrid.vue';
import PageHeader from '@/components/PageHeader.vue';
import ReorderCollection from '@/components/ReorderCollection.vue';
import SearchInput from '@/components/SearchInput.vue';
import { Button } from '@/components/ui/button';
import ViewModeToggle from '@/components/ViewModeToggle.vue';
import AppLayout from '@/layouts/AppLayout.vue';
import { formatHumanDateTime } from '@/lib/dates';
import { dashboard } from '@/routes';
import { create, edit, index } from '@/routes/images';
import type { BreadcrumbItem } from '@/types';

type ImageItem = {
    id: number;
    title: string;
    alt_text: string | null;
    file_path: string;
    file_url: string;
    order_column: number;
    created_by_user_id: number | null;
    owner_name: string | null;
    updated_at: string | null;
    can_move_up: boolean;
    can_move_down: boolean;
};

type Option = {
    id: number;
    name: string;
};

type PaginationLink = {
    url: string | null;
    label: string;
    active: boolean;
};

type ImagesPayload = {
    data: ImageItem[];
    links: PaginationLink[];
};

const props = defineProps<{
    filters: {
        search: string;
        user_id: number | null;
    };
    images: ImagesPayload;
    users: Option[];
    isSuperAdmin: boolean;
}>();

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Dashboard',
        href: dashboard(),
    },
    {
        title: 'Images',
        href: index(),
    },
];

const filters = reactive({
    search: props.filters.search,
    user_id: props.filters.user_id?.toString() ?? '',
});

const viewMode = ref<'table' | 'grid'>('grid');

const hasImages = computed(() => props.images.data.length > 0);
const canDragReorder = computed(() => hasImages.value);
const findImage = (id: number) => props.images.data.find((image) => image.id === id)!;

const applyFilters = () => {
    router.get(
        index().url,
        {
            search: filters.search || undefined,
            user_id: filters.user_id || undefined,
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
    filters.user_id = '';
    applyFilters();
};

const reorderImagesList = (imageIds: number[]) => {
    router.patch('/images/reorder', { image_ids: imageIds }, {
        preserveScroll: true,
    });
};
</script>

<template>
    <Head title="Images" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-col gap-6 p-4 md:p-6">
            <PageHeader
                title="Images"
                description="Manage shared image assets for the editor library."
            >
                <template #actions>
                    <Button as-child>
                        <Link :href="create()">Upload image</Link>
                    </Button>
                </template>
            </PageHeader>

            <div
                class="brand-surface grid gap-4 p-5"
            >
                <div class="flex flex-col gap-3 md:flex-row">
                    <div class="flex-1">
                        <SearchInput
                            v-model="filters.search"
                            placeholder="Search by title or alt text"
                        />
                    </div>
                    <select
                        v-if="isSuperAdmin"
                        v-model="filters.user_id"
                        class="brand-select"
                    >
                        <option value="">All uploaders</option>
                        <option
                            v-for="user in users"
                            :key="user.id"
                            :value="user.id.toString()"
                        >
                            {{ user.name }}
                        </option>
                    </select>
                    <Button @click="applyFilters">Apply</Button>
                    <Button variant="secondary" @click="clearFilters">
                        Reset
                    </Button>
                    <ViewModeToggle
                        v-model="viewMode"
                        storage-key="images-index-view-mode"
                    />
                </div>

                <EmptyState
                    v-if="!hasImages"
                    title="No shared images yet"
                    description="Upload the first shared asset for the editor library or adjust the current filter."
                >
                    <template #action>
                        <Button as-child>
                            <Link :href="create()">Upload image</Link>
                        </Button>
                    </template>
                </EmptyState>

                <template v-else>
                    <p
                        class="rounded-xl bg-muted/40 px-3 py-2 text-sm text-muted-foreground"
                    >
                        Drag and drop images to change the shared library order in grid or table view.
                    </p>

                    <ImageGrid
                        v-if="viewMode === 'grid'"
                        :images="images.data"
                        :view-mode="viewMode"
                        :draggable="canDragReorder"
                        @reordered="reorderImagesList"
                    />

                    <div v-else class="brand-table">
                        <div class="overflow-x-auto">
                            <table class="min-w-full divide-y divide-sidebar-border/70">
                                <thead class="brand-table-head">
                                    <tr class="text-left text-sm text-muted-foreground">
                                        <th class="px-4 py-3 font-medium">Image</th>
                                        <th class="px-4 py-3 font-medium">Uploader</th>
                                        <th class="px-4 py-3 font-medium">Alt text</th>
                                        <th class="px-4 py-3 font-medium">Order</th>
                                        <th class="px-4 py-3 font-medium">Updated</th>
                                        <th class="px-4 py-3 font-medium text-right">Actions</th>
                                    </tr>
                                </thead>
                                <ReorderCollection
                                    as="tbody"
                                    item-as="tr"
                                    :items="images.data"
                                    :disabled="!canDragReorder"
                                    class="brand-table-body divide-y divide-sidebar-border/70"
                                    item-class="text-sm"
                                    @reordered="reorderImagesList"
                                >
                                    <template #default="{ item }">
                                        <td class="px-4 py-4">
                                            <div class="flex items-center gap-3">
                                                <img
                                                    :src="findImage(item.id).file_url"
                                                    :alt="findImage(item.id).alt_text || findImage(item.id).title"
                                                    class="size-14 rounded-xl object-cover"
                                                />
                                                <div class="space-y-0.5">
                                                    <p class="font-medium text-foreground">{{ findImage(item.id).title }}</p>
                                                    <p class="text-muted-foreground">{{ findImage(item.id).file_path }}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td class="px-4 py-4 text-muted-foreground">
                                            {{ findImage(item.id).owner_name || 'Unknown uploader' }}
                                        </td>
                                        <td class="px-4 py-4 text-muted-foreground">
                                            {{ findImage(item.id).alt_text || 'No alt text provided.' }}
                                        </td>
                                        <td class="px-4 py-4 text-muted-foreground">{{ findImage(item.id).order_column }}</td>
                                        <td class="px-4 py-4 text-muted-foreground">{{ formatHumanDateTime(findImage(item.id).updated_at) }}</td>
                                        <td class="px-4 py-4">
                                            <div class="flex justify-end gap-2">
                                                <Button variant="secondary" size="sm" as-child>
                                                    <Link :href="edit({ image: item.id })">Edit</Link>
                                                </Button>
                                            </div>
                                        </td>
                                    </template>
                                </ReorderCollection>
                            </table>
                        </div>
                    </div>
                </template>

                <div
                    v-if="hasImages"
                    class="flex flex-wrap items-center justify-end gap-2 border-t border-sidebar-border/70 pt-4"
                >
                    <template v-for="link in images.links" :key="link.label">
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
