<script setup lang="ts">
import { Head, Link, router } from '@inertiajs/vue3';
import { computed, reactive, ref } from 'vue';
import EmptyState from '@/components/EmptyState.vue';
import PageHeader from '@/components/PageHeader.vue';
import ReorderCollection from '@/components/ReorderCollection.vue';
import SearchInput from '@/components/SearchInput.vue';
import TemplateCard from '@/components/templates/TemplateCard.vue';
import { Button } from '@/components/ui/button';
import ViewModeToggle from '@/components/ViewModeToggle.vue';
import { useAppUrl } from '@/composables/useAppUrl';
import AppLayout from '@/layouts/AppLayout.vue';
import { formatHumanDateTime } from '@/lib/dates';
import { dashboard } from '@/routes';
import { create, edit, index } from '@/routes/templates';
import type { BreadcrumbItem } from '@/types';

type TemplateItem = {
    id: number;
    name: string;
    description: string | null;
    category_id: number | null;
    category_name: string | null;
    category_slug: string | null;
    category_icon: string | null;
    is_global: boolean;
    user_id: number | null;
    order_column: number;
    thumbnail_path: string | null;
    thumbnail_url: string | null;
    board_type_key?: string | null;
    board_style_key?: string | null;
    board_size_key?: string | null;
    owner_name: string | null;
    reorder_scope_key: string;
    updated_at: string | null;
    template_payload?: {
        objects?: Array<Record<string, unknown>>;
    } | null;
    editable_zones?: Array<Record<string, unknown>> | null;
    template_schema?: Record<string, unknown> | null;
    can_manage: boolean;
    can_move_up: boolean;
    can_move_down: boolean;
};

type PaginationLink = {
    url: string | null;
    label: string;
    active: boolean;
};

type TemplatesPayload = {
    data: TemplateItem[];
    links: PaginationLink[];
};

type Option = {
    id: number;
    name: string;
};

type CategoryOption = {
    id: number;
    name: string;
    slug: string;
    icon: string | null;
};

const props = defineProps<{
    filters: {
        search: string;
        scope: string;
        user_id: number | null;
        category_slug: string;
    };
    scopeOptions: string[];
    categories: CategoryOption[];
    users: Option[];
    templates: TemplatesPayload;
    isSuperAdmin: boolean;
}>();

const { appPath } = useAppUrl();

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Dashboard',
        href: dashboard(),
    },
    {
        title: 'Templates',
        href: index(),
    },
];

const filters = reactive({
    search: props.filters.search,
    scope: props.filters.scope,
    user_id: props.filters.user_id?.toString() ?? '',
    category_slug: props.filters.category_slug,
});

const viewMode = ref<'table' | 'grid'>('grid');

const hasTemplates = computed(() => props.templates.data.length > 0);

const visibleTemplates = computed(() => props.templates.data);
const findTemplate = (id: number) =>
    props.templates.data.find((template) => template.id === id)!;

const templateGroups = computed(() => {
    const groups = new Map<
        string,
        {
            key: string;
            title: string;
            description: string;
            templates: TemplateItem[];
            canReorder: boolean;
        }
    >();

    for (const template of visibleTemplates.value) {
        const key = template.reorder_scope_key;
        const existing = groups.get(key);

        if (existing) {
            existing.templates.push(template);
            existing.canReorder =
                existing.templates.length > 1 &&
                existing.templates.every((item) => item.can_manage);
            continue;
        }

        groups.set(key, {
            key,
            title: template.is_global
                ? 'Shared templates'
                : `${template.owner_name ?? 'Private'} templates`,
            description: template.is_global
                ? 'These shared templates can be reordered together.'
                : 'These private templates can be reordered together.',
            templates: [template],
            canReorder: false,
        });
    }

    for (const group of groups.values()) {
        group.canReorder =
            group.templates.length > 1 &&
            group.templates.every((template) => template.can_manage);
    }

    return Array.from(groups.values());
});

const scopeLabels: Record<string, string> = {
    all: 'All visible',
    global: 'Shared',
    mine: 'My private',
    private: 'Private',
};

const applyFilters = () => {
    router.get(
        index().url,
        {
            search: filters.search || undefined,
            scope: filters.scope === 'all' ? undefined : filters.scope,
            user_id: filters.user_id || undefined,
            category_slug:
                filters.category_slug === '' ? undefined : filters.category_slug,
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
    filters.scope = 'all';
    filters.user_id = '';
    filters.category_slug = '';
    applyFilters();
};

const reorderTemplatesList = (templateIds: number[]) => {
    router.patch(
        appPath('/templates/reorder'),
        { template_ids: templateIds },
        {
            preserveScroll: true,
        },
    );
};
</script>

<template>
    <Head title="Templates" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-col gap-6 p-4 md:p-6">
            <PageHeader
                title="Templates"
                description="Create shared or private templates visually in the editor, then reuse them across slides and honour board layouts."
            >
                <template #actions>
                    <Button as-child>
                        <Link :href="create()">New template</Link>
                    </Button>
                </template>
            </PageHeader>

            <div class="brand-surface grid gap-4 p-5">
                <div class="flex flex-col gap-3 md:flex-row">
                    <div class="flex-1">
                        <SearchInput
                            v-model="filters.search"
                            placeholder="Search by template name or description"
                        />
                    </div>

                    <select
                        v-if="isSuperAdmin"
                        v-model="filters.user_id"
                        class="brand-select"
                    >
                        <option value="">All owners</option>
                        <option
                            v-for="user in users"
                            :key="user.id"
                            :value="user.id.toString()"
                        >
                            {{ user.name }}
                        </option>
                    </select>

                        <select v-model="filters.scope" class="brand-select">
                            <option
                                v-for="scope in scopeOptions"
                                :key="scope"
                                :value="scope"
                            >
                                {{ scopeLabels[scope] ?? scope }}
                            </option>
                        </select>

                        <select
                            v-model="filters.category_slug"
                            class="brand-select"
                        >
                            <option value="">All categories</option>
                            <option
                                v-for="category in categories"
                                :key="category.slug"
                                :value="category.slug"
                            >
                                {{
                                    category.icon
                                        ? `${category.icon} `
                                        : ''
                                }}{{ category.name }}
                            </option>
                        </select>

                        <Button @click="applyFilters">Apply</Button>

                    <Button variant="secondary" @click="clearFilters">
                        Reset
                    </Button>

                    <ViewModeToggle
                        v-model="viewMode"
                        storage-key="templates-index-view-mode"
                    />
                </div>

                <EmptyState
                    v-if="!hasTemplates"
                    title="No templates found"
                    description="Save a new template or adjust the current filters to reveal more results."
                >
                    <template #action>
                        <Button as-child>
                            <Link :href="create()">Create template</Link>
                        </Button>
                    </template>
                </EmptyState>

                <template v-else>
                    <div class="space-y-6">
                        <section
                            v-for="group in templateGroups"
                            :key="group.key"
                            class="space-y-3"
                        >
                            <div
                                class="flex items-center justify-between gap-3"
                            >
                                <div>
                                    <h2
                                        class="text-lg font-semibold text-foreground"
                                    >
                                        {{ group.title }}
                                    </h2>
                                    <p class="text-sm text-muted-foreground">
                                        {{ group.description }}
                                    </p>
                                </div>
                            </div>

                            <ReorderCollection
                                v-if="viewMode === 'grid'"
                                :items="group.templates"
                                :disabled="!group.canReorder"
                                class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4"
                                item-class="h-full"
                                @reordered="reorderTemplatesList"
                            >
                                <template #default="{ item }">
                                    <TemplateCard
                                        :template="findTemplate(item.id)"
                                        :is-super-admin="isSuperAdmin"
                                        :can-reorder="group.canReorder"
                                    />
                                </template>
                            </ReorderCollection>

                            <div v-else class="brand-table">
                                <div class="overflow-x-auto">
                                    <table
                                        class="min-w-full divide-y divide-sidebar-border/70"
                                    >
                                        <thead class="brand-table-head">
                                            <tr
                                                class="text-left text-sm text-muted-foreground"
                                            >
                                                <th
                                                    class="px-4 py-3 font-medium"
                                                >
                                                    Template
                                                </th>
                                                <th
                                                    class="px-4 py-3 font-medium"
                                                >
                                                    Scope
                                                </th>
                                                <th
                                                    class="px-4 py-3 font-medium"
                                                >
                                                    Category
                                                </th>
                                                <th
                                                    class="px-4 py-3 font-medium"
                                                >
                                                    Owner
                                                </th>
                                                <th
                                                    class="px-4 py-3 font-medium"
                                                >
                                                    Order
                                                </th>
                                                <th
                                                    class="px-4 py-3 font-medium"
                                                >
                                                    Updated
                                                </th>
                                                <th
                                                    class="px-4 py-3 text-right font-medium"
                                                >
                                                    Actions
                                                </th>
                                            </tr>
                                        </thead>

                                        <ReorderCollection
                                            as="tbody"
                                            item-as="tr"
                                            :items="group.templates"
                                            :disabled="!group.canReorder"
                                            class="brand-table-body divide-y divide-sidebar-border/70"
                                            item-class="text-sm"
                                            @reordered="reorderTemplatesList"
                                        >
                                            <template #default="{ item }">
                                                <td class="px-4 py-4">
                                                    <div
                                                        class="flex items-center gap-3"
                                                    >
                                                        <div
                                                            class="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-muted/40"
                                                        >
                                                            <img
                                                                v-if="
                                                                    findTemplate(
                                                                        item.id,
                                                                    )
                                                                        .thumbnail_url
                                                                "
                                                                :src="
                                                                    findTemplate(
                                                                        item.id,
                                                                    )
                                                                        .thumbnail_url!
                                                                "
                                                                :alt="
                                                                    findTemplate(
                                                                        item.id,
                                                                    ).name
                                                                "
                                                                class="size-full object-cover"
                                                            />
                                                            <span
                                                                v-else
                                                                class="text-xs text-muted-foreground"
                                                                >No image</span
                                                            >
                                                        </div>

                                                        <div
                                                            class="space-y-0.5"
                                                        >
                                                            <p
                                                                class="font-medium text-foreground"
                                                            >
                                                                {{
                                                                    findTemplate(
                                                                        item.id,
                                                                    ).name
                                                                }}
                                                            </p>
                                                            <p
                                                                class="text-muted-foreground"
                                                            >
                                                                {{
                                                                    findTemplate(
                                                                        item.id,
                                                                    )
                                                                        .description ||
                                                                    'No description added.'
                                                                }}
                                                            </p>
                                                        </div>
                                                    </div>
                                                </td>

                                                <td class="px-4 py-4">
                                                    <span
                                                        class="inline-flex rounded-full px-2.5 py-1 text-xs font-medium"
                                                        :class="
                                                            findTemplate(
                                                                item.id,
                                                            ).is_global
                                                                ? 'bg-primary/10 text-primary'
                                                                : 'bg-secondary text-secondary-foreground'
                                                        "
                                                        >
                                                            {{
                                                                findTemplate(
                                                                    item.id,
                                                                ).is_global
                                                                ? 'Shared'
                                                                : 'Private'
                                                        }}
                                                    </span>
                                                </td>

                                                <td
                                                    class="px-4 py-4 text-muted-foreground"
                                                >
                                                    {{
                                                        findTemplate(item.id)
                                                            .category_name ||
                                                        'Uncategorized'
                                                    }}
                                                </td>

                                                <td
                                                    class="px-4 py-4 text-muted-foreground"
                                                >
                                                    {{
                                                        findTemplate(item.id)
                                                            .owner_name ??
                                                        'Super Admin'
                                                    }}
                                                </td>

                                                <td
                                                    class="px-4 py-4 text-muted-foreground"
                                                >
                                                    {{
                                                        findTemplate(item.id)
                                                            .order_column
                                                    }}
                                                </td>

                                                <td
                                                    class="px-4 py-4 text-muted-foreground"
                                                >
                                                    {{
                                                        formatHumanDateTime(
                                                            findTemplate(
                                                                item.id,
                                                            ).updated_at,
                                                        )
                                                    }}
                                                </td>

                                                <td class="px-4 py-4">
                                                    <div
                                                        class="flex justify-end gap-2"
                                                    >
                                                        <Button
                                                            variant="secondary"
                                                            size="sm"
                                                            as-child
                                                        >
                                                            <Link
                                                                :href="
                                                                    edit({
                                                                        template:
                                                                            item.id,
                                                                    })
                                                                "
                                                                >Open
                                                                editor</Link
                                                            >
                                                        </Button>
                                                    </div>
                                                </td>
                                            </template>
                                        </ReorderCollection>
                                    </table>
                                </div>
                            </div>
                        </section>
                    </div>
                </template>

                <div
                    v-if="hasTemplates"
                    class="flex flex-wrap items-center justify-end gap-2 border-t border-sidebar-border/70 pt-4"
                >
                    <template v-for="link in templates.links" :key="link.label">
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
