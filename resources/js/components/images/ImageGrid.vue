<script setup lang="ts">
import { Link, router } from '@inertiajs/vue3';
import { ArrowDown, ArrowUp, Pencil } from 'lucide-vue-next';
import ConfirmDialog from '@/components/ConfirmDialog.vue';
import ReorderCollection from '@/components/ReorderCollection.vue';
import { Button } from '@/components/ui/button';
import { formatHumanDateTime } from '@/lib/dates';
import { destroy, edit, reorder } from '@/routes/images';

type ImageItem = {
    id: number;
    title: string;
    alt_text: string | null;
    file_path: string;
    file_url: string;
    order_column: number;
    updated_at: string | null;
    can_move_up: boolean;
    can_move_down: boolean;
};

const props = defineProps<{
    images: ImageItem[];
    viewMode?: 'table' | 'grid';
    draggable?: boolean;
}>();

const emit = defineEmits<{
    reordered: [ids: number[]];
}>();

const findImage = (id: number) => props.images.find((image) => image.id === id)!;

const move = (imageId: number, direction: 'up' | 'down') => {
    router.patch(
        reorder({ image: imageId }).url,
        { direction },
        { preserveScroll: true },
    );
};

const remove = (imageId: number) => {
    router.delete(destroy({ image: imageId }).url, {
        preserveScroll: true,
    });
};
</script>

<template>
    <ReorderCollection
        :items="images"
        :disabled="!props.draggable"
        :class="
            props.viewMode === 'table'
                ? 'grid gap-4'
                : 'grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4'
        "
        item-class="h-full"
        @reordered="emit('reordered', $event)"
    >
        <template #default="{ item }">
        <div
            class="brand-surface overflow-hidden"
        >
            <img
                :src="findImage(item.id).file_url"
                :alt="findImage(item.id).alt_text || findImage(item.id).title"
                class="aspect-[4/3] w-full object-cover"
            />

            <div class="space-y-4 p-5">
                <div class="space-y-1">
                    <h3 class="font-semibold text-foreground">{{ findImage(item.id).title }}</h3>
                    <p class="text-sm text-muted-foreground">
                        {{
                            findImage(item.id).alt_text ||
                            'No alt text provided for this shared asset.'
                        }}
                    </p>
                </div>

                <div class="grid gap-1 text-xs text-muted-foreground">
                    <p>Order: {{ findImage(item.id).order_column }}</p>
                    <p class="truncate">Path: {{ findImage(item.id).file_path }}</p>
                    <p v-if="findImage(item.id).updated_at">Updated: {{ formatHumanDateTime(findImage(item.id).updated_at) }}</p>
                </div>

                <div class="flex flex-wrap items-center gap-2">
                    <Button variant="secondary" size="sm" as-child>
                        <Link :href="edit({ image: item.id })">
                            <Pencil class="size-4" />
                            Edit
                        </Link>
                    </Button>

                    <Button
                        variant="secondary"
                        size="sm"
                        :disabled="!findImage(item.id).can_move_up"
                        @click="move(item.id, 'up')"
                    >
                        <ArrowUp class="size-4" />
                    </Button>

                    <Button
                        variant="secondary"
                        size="sm"
                        :disabled="!findImage(item.id).can_move_down"
                        @click="move(item.id, 'down')"
                    >
                        <ArrowDown class="size-4" />
                    </Button>

                    <ConfirmDialog
                        title="Delete image asset?"
                        description="This removes the stored file and the shared asset record."
                        confirm-text="Delete image"
                        destructive
                        @confirm="remove(item.id)"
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
        </template>
    </ReorderCollection>
</template>
