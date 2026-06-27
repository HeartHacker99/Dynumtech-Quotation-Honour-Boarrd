<script setup lang="ts">
import { Link, router } from '@inertiajs/vue3';
import {
    ArrowDown,
    ArrowUp,
    GripVertical,
    Pencil,
    TabletSmartphone,
} from 'lucide-vue-next';
import ConfirmDialog from '@/components/ConfirmDialog.vue';
import { Button } from '@/components/ui/button';
import { formatHumanDateTime } from '@/lib/dates';
import { index as editorIndex } from '@/routes/editor';
import { destroy, edit } from '@/routes/slides';

type SlideItem = {
    id: number;
    user_id: number;
    user_name: string | null;
    template_id: number | null;
    template_name: string | null;
    name: string;
    duration: number;
    order_column: number;
    preview_image_url: string | null;
    updated_at: string | null;
    can_manage: boolean;
};

const props = defineProps<{
    slide: SlideItem;
    draggable?: boolean;
    showOwner?: boolean;
    canReorder?: boolean;
}>();

const remove = (slideId: number) => {
    router.delete(destroy({ slide: slideId }).url, {
        preserveScroll: true,
    });
};

const emit = defineEmits<{
    move: [direction: 'up' | 'down'];
}>();
</script>

<template>
    <div class="group brand-surface overflow-hidden">
        <div class="flex-1">
            <div
                class="relative flex aspect-[16/8] items-center justify-center bg-[var(--brand-gradient)]"
            >
                <div
                    v-if="draggable || props.canReorder"
                    class="absolute top-3 right-3 z-10 rounded-full border border-white/60 bg-black/50 p-2 text-white opacity-0 shadow-sm transition-opacity duration-200 group-hover:opacity-100"
                >
                    <GripVertical class="size-4" />
                </div>
                <img
                    v-if="slide.preview_image_url"
                    :src="slide.preview_image_url"
                    :alt="slide.name"
                    class="size-full object-cover"
                />
                <div v-else class="px-6 text-center">
                    <p class="text-sm font-semibold text-foreground">
                        {{ slide.name }}
                    </p>
                    <p class="mt-1 text-xs text-muted-foreground">
                        Preview image not uploaded
                    </p>
                </div>
            </div>

            <div class="space-y-4 p-5">
                <div class="space-y-1">
                    <h3 class="font-semibold text-foreground">
                        {{ slide.name }}
                    </h3>
                    <p class="text-sm text-muted-foreground">
                        {{
                            slide.template_name
                                ? `Template: ${slide.template_name}`
                                : 'No template linked'
                        }}
                    </p>
                </div>

                <div class="grid gap-1 text-xs text-muted-foreground">
                    <p v-if="showOwner && slide.user_name">
                        Owner: {{ slide.user_name }}
                    </p>
                    <p>Duration: {{ slide.duration }}s</p>
                    <p>Order: {{ slide.order_column }}</p>
                    <p v-if="slide.updated_at">
                        Updated: {{ formatHumanDateTime(slide.updated_at) }}
                    </p>
                </div>

                <div
                    v-if="slide.can_manage"
                    class="flex flex-wrap items-center gap-2"
                >
                    <Button size="sm" as-child>
                        <Link
                            :href="editorIndex({ query: { slide: slide.id } })"
                        >
                            <TabletSmartphone class="size-4" />
                            Open in editor
                        </Link>
                    </Button>

                    <Button variant="secondary" size="sm" as-child>
                        <Link :href="edit({ slide: slide.id })">
                            <Pencil class="size-4" />
                            Edit details
                        </Link>
                    </Button>

                    <Button
                        v-if="props.canReorder"
                        variant="secondary"
                        size="sm"
                        @click="emit('move', 'up')"
                    >
                        <ArrowUp class="size-4" />
                    </Button>

                    <Button
                        v-if="props.canReorder"
                        variant="secondary"
                        size="sm"
                        @click="emit('move', 'down')"
                    >
                        <ArrowDown class="size-4" />
                    </Button>

                    <ConfirmDialog
                        title="Delete slide?"
                        description="This removes the slide and any uploaded preview image."
                        confirm-text="Delete slide"
                        destructive
                        @confirm="remove(slide.id)"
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
    </div>
</template>
