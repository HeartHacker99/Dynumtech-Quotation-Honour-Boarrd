<script setup lang="ts">
import { Head, Link, router } from '@inertiajs/vue3';
import { computed, reactive, ref } from 'vue';
import EmptyState from '@/components/EmptyState.vue';
import PageHeader from '@/components/PageHeader.vue';
import ReorderCollection from '@/components/ReorderCollection.vue';
import SearchInput from '@/components/SearchInput.vue';
import SlideCard from '@/components/slides/SlideCard.vue';
import { Button } from '@/components/ui/button';
import ViewModeToggle from '@/components/ViewModeToggle.vue';
import AppLayout from '@/layouts/AppLayout.vue';
import { formatHumanDateTime } from '@/lib/dates';
import { dashboard } from '@/routes';
import { index as editorIndex } from '@/routes/editor';
import { create, edit, index, reorder } from '@/routes/slides';
import type { BreadcrumbItem } from '@/types';

type SlideItem = {
    id: number;
    user_id: number;
    user_name: string | null;
    template_id: number | null;
    template_name: string | null;
    name: string;
    duration: number;
    order_column: number;
    preview_image_path: string | null;
    preview_image_url: string | null;
    updated_at: string | null;
    can_manage: boolean;
};

type Option = {
    id: number;
    name: string;
    user_id?: number | null;
    is_global?: boolean;
};

const props = defineProps<{
    filters: {
        search: string;
        user_id: number | null;
        template_id: number | null;
    };
    slides: SlideItem[];
    users: Option[];
    templates: Option[];
    canReorder: boolean;
    isSuperAdmin: boolean;
    presentationUrl: string;
}>();

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Dashboard',
        href: dashboard(),
    },
    {
        title: 'Slides',
        href: index(),
    },
];

const filters = reactive({
    search: props.filters.search,
    user_id: props.filters.user_id?.toString() ?? '',
    template_id: props.filters.template_id?.toString() ?? '',
});

const groupedSlides = computed(() => {
    const groups = new Map<number, { userId: number; userName: string; slides: SlideItem[] }>();

    for (const slide of props.slides) {
        const existing = groups.get(slide.user_id);

        if (existing) {
            existing.slides.push(slide);
            continue;
        }

        groups.set(slide.user_id, {
            userId: slide.user_id,
            userName: slide.user_name ?? 'User',
            slides: [slide],
        });
    }

    return Array.from(groups.values());
});

const hasSlides = computed(() => props.slides.length > 0);
const viewMode = ref<'table' | 'grid'>('grid');
const canShowMoveControls = computed(() => props.canReorder);
const findSlide = (slides: SlideItem[], id: number) => slides.find((slide) => slide.id === id)!;
const copyStatus = ref<'idle' | 'copied' | 'failed'>('idle');

const applyFilters = () => {
    router.get(
        index().url,
        {
            search: filters.search || undefined,
            user_id: filters.user_id || undefined,
            template_id: filters.template_id || undefined,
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
    filters.template_id = '';
    applyFilters();
};

const reorderGroup = (userId: number, slideIds: number[]) => {
    router.patch(
        reorder().url,
        { slide_ids: slideIds },
        {
            preserveScroll: true,
            onSuccess: () => {
                filters.user_id = filters.user_id || userId.toString();
            },
        },
    );
};

const moveSlide = (userId: number, slides: SlideItem[], slideId: number, direction: 'up' | 'down') => {
    if (!props.canReorder) {
        return;
    }

    const currentIndex = slides.findIndex((slide) => slide.id === slideId);

    if (currentIndex === -1) {
        return;
    }

    const targetIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;

    if (targetIndex < 0 || targetIndex >= slides.length) {
        return;
    }

    const reordered = slides.map((slide) => slide.id);
    const [movedId] = reordered.splice(currentIndex, 1);
    reordered.splice(targetIndex, 0, movedId);

    reorderGroup(userId, reordered);
};

const copyPresentationUrl = async () => {
    try {
        await navigator.clipboard.writeText(props.presentationUrl);
        copyStatus.value = 'copied';
        window.setTimeout(() => {
            copyStatus.value = 'idle';
        }, 2500);
    } catch {
        copyStatus.value = 'failed';
        window.setTimeout(() => {
            copyStatus.value = 'idle';
        }, 3500);
    }
};
</script>

<template>
    <Head title="Slides" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-col gap-6 p-4 md:p-6">
            <PageHeader
                title="Slides"
                description="Manage published slide outputs, preview images, and per-user ordering."
            >
                <template #actions>
                    <Button variant="secondary" as-child>
                        <a :href="presentationUrl" target="_blank" rel="noopener noreferrer">View presentation</a>
                    </Button>
                    <Button variant="secondary" @click="copyPresentationUrl">
                        {{ copyStatus === 'copied' ? 'Link copied' : copyStatus === 'failed' ? 'Copy failed' : 'Copy presentation link' }}
                    </Button>
                    <Button variant="secondary" as-child>
                        <Link :href="create()">Manual slide entry</Link>
                    </Button>
                    <Button as-child>
                        <Link :href="editorIndex()">Open editor</Link>
                    </Button>
                </template>
            </PageHeader>

            <div class="brand-surface grid gap-4 p-5">
                <div class="flex flex-col gap-3 md:flex-row">
                    <div class="flex-1">
                        <SearchInput
                            v-model="filters.search"
                            placeholder="Search by slide name"
                        />
                    </div>

                    <select
                        v-if="isSuperAdmin"
                        v-model="filters.user_id"
                        class="brand-select"
                    >
                        <option value="">All users</option>
                        <option v-for="user in users" :key="user.id" :value="user.id.toString()">
                            {{ user.name }}
                        </option>
                    </select>

                    <select
                        v-model="filters.template_id"
                        class="brand-select"
                    >
                        <option value="">All templates</option>
                        <option
                            v-for="template in templates"
                            :key="template.id"
                            :value="template.id.toString()"
                        >
                            {{ template.name }}
                        </option>
                    </select>

                    <Button @click="applyFilters">Apply</Button>
                    <Button variant="secondary" @click="clearFilters">
                        Reset
                    </Button>
                    <ViewModeToggle
                        v-model="viewMode"
                        storage-key="slides-index-view-mode"
                    />
                </div>

                <p
                    v-if="hasSlides"
                    class="rounded-xl bg-muted/40 px-3 py-2 text-sm text-muted-foreground"
                >
                    {{
                        viewMode === 'grid'
                            ? 'Use grid view for a visual library layout. Switch to table view for a denser management view.'
                            : canShowMoveControls
                              ? 'Ordering controls are available in the Order column when search is clear and no template filter is applied.'
                              : 'Ordering is disabled while search or template filters are active.'
                    }}
                </p>

                <p class="rounded-xl bg-background/70 px-3 py-2 text-sm text-muted-foreground">
                    Public presentation URL:
                    <a :href="presentationUrl" target="_blank" rel="noopener noreferrer" class="font-medium text-foreground underline underline-offset-4">
                        {{ presentationUrl }}
                    </a>
                </p>

                <EmptyState
                    v-if="!hasSlides"
                    title="No slides found"
                    description="Start in the editor to design and publish a new slide, or use manual entry when you only need metadata."
                >
                    <template #action>
                        <div class="flex flex-wrap items-center gap-3">
                            <Button as-child>
                                <Link :href="editorIndex()">Open editor</Link>
                            </Button>

                            <Button variant="secondary" as-child>
                                <Link :href="create()">Manual slide entry</Link>
                            </Button>
                        </div>
                    </template>
                </EmptyState>

                <div v-else class="space-y-6">
                    <section
                        v-for="group in groupedSlides"
                        :key="group.userId"
                        class="space-y-3"
                    >
                        <div class="flex items-center justify-between">
                            <div>
                                <h2 class="text-lg font-semibold text-foreground">
                                    {{ isSuperAdmin ? group.userName : 'Your slides' }}
                                </h2>
                                <p class="text-sm text-muted-foreground">
                                    {{ group.slides.length }} slide{{ group.slides.length === 1 ? '' : 's' }}
                                </p>
                            </div>
                        </div>

                        <div
                            v-if="viewMode === 'grid'"
                        >
                            <ReorderCollection
                                :items="group.slides"
                                :disabled="!canShowMoveControls"
                                class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4"
                                item-class="h-full"
                                @reordered="reorderGroup(group.userId, $event)"
                            >
                                <template #default="{ item }">
                                    <SlideCard
                                        :slide="findSlide(group.slides, item.id)"
                                        :draggable="canShowMoveControls"
                                        :show-owner="isSuperAdmin && !filters.user_id"
                                        :can-reorder="canShowMoveControls"
                                        @move="moveSlide(group.userId, group.slides, item.id, $event)"
                                    />
                                </template>
                            </ReorderCollection>
                        </div>

                        <div v-else class="brand-table">
                            <div class="overflow-x-auto">
                                <table class="min-w-full divide-y divide-sidebar-border/70">
                                    <thead class="brand-table-head">
                                        <tr class="text-left text-sm text-muted-foreground">
                                            <th class="px-4 py-3 font-medium">Slide</th>
                                            <th class="px-4 py-3 font-medium">Template</th>
                                            <th class="px-4 py-3 font-medium">Duration</th>
                                            <th class="px-4 py-3 font-medium">Order</th>
                                            <th class="px-4 py-3 font-medium">Updated</th>
                                            <th class="px-4 py-3 font-medium text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <ReorderCollection
                                        as="tbody"
                                        item-as="tr"
                                        :items="group.slides"
                                        :disabled="!canShowMoveControls"
                                        class="brand-table-body divide-y divide-sidebar-border/70"
                                        item-class="text-sm"
                                        @reordered="reorderGroup(group.userId, $event)"
                                    >
                                        <template #default="{ item }">
                                            <td class="px-4 py-4">
                                                <div class="flex items-center gap-3">
                                                    <div class="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-muted/40">
                                                        <img
                                                            v-if="findSlide(group.slides, item.id).preview_image_url"
                                                            :src="findSlide(group.slides, item.id).preview_image_url!"
                                                            :alt="findSlide(group.slides, item.id).name"
                                                            class="size-full object-cover"
                                                        />
                                                        <span v-else class="text-xs text-muted-foreground">No preview</span>
                                                    </div>
                                                    <div class="space-y-0.5">
                                                        <p class="font-medium text-foreground">{{ findSlide(group.slides, item.id).name }}</p>
                                                        <p v-if="isSuperAdmin && !filters.user_id && findSlide(group.slides, item.id).user_name" class="text-muted-foreground">
                                                            {{ findSlide(group.slides, item.id).user_name }}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td class="px-4 py-4 text-muted-foreground">{{ findSlide(group.slides, item.id).template_name || 'No template linked' }}</td>
                                            <td class="px-4 py-4 text-muted-foreground">{{ findSlide(group.slides, item.id).duration }}s</td>
                                            <td class="px-4 py-4">
                                                <div class="flex items-center gap-2 text-muted-foreground">
                                                    <span>{{ findSlide(group.slides, item.id).order_column }}</span>
                                                    <div v-if="canShowMoveControls" class="flex items-center gap-1">
                                                        <Button variant="secondary" size="icon" class="size-8" @click="moveSlide(group.userId, group.slides, item.id, 'up')">
                                                            Up
                                                        </Button>
                                                        <Button variant="secondary" size="icon" class="size-8" @click="moveSlide(group.userId, group.slides, item.id, 'down')">
                                                            Down
                                                        </Button>
                                                    </div>
                                                </div>
                                            </td>
                                            <td class="px-4 py-4 text-muted-foreground">{{ formatHumanDateTime(findSlide(group.slides, item.id).updated_at) }}</td>
                                            <td class="px-4 py-4">
                                                <div class="flex justify-end gap-2">
                                                    <Button size="sm" as-child>
                                                        <Link :href="editorIndex({ query: { slide: item.id } })">Open in editor</Link>
                                                    </Button>
                                                    <Button variant="secondary" size="sm" as-child>
                                                        <Link :href="edit({ slide: item.id })">Edit</Link>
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
            </div>
        </div>
    </AppLayout>
</template>
