<script setup lang="ts">
import { ref, watch } from 'vue';

type ReorderItem = {
    id: number;
};

const props = defineProps<{
    items: ReorderItem[];
    disabled?: boolean;
}>();

const emit = defineEmits<{
    reordered: [ids: number[]];
}>();

const localItems = ref<ReorderItem[]>([...props.items]);
const draggedId = ref<number | null>(null);

watch(
    () => props.items,
    (items) => {
        localItems.value = [...items];
    },
    { deep: true },
);

const onDragStart = (id: number) => {
    if (props.disabled) {
        return;
    }

    draggedId.value = id;
};

const onDrop = (targetId: number) => {
    if (props.disabled || draggedId.value === null || draggedId.value === targetId) {
        draggedId.value = null;

        return;
    }

    const items = [...localItems.value];
    const fromIndex = items.findIndex((item) => item.id === draggedId.value);
    const toIndex = items.findIndex((item) => item.id === targetId);

    if (fromIndex === -1 || toIndex === -1) {
        draggedId.value = null;

        return;
    }

    const [movedItem] = items.splice(fromIndex, 1);
    items.splice(toIndex, 0, movedItem);

    localItems.value = items;
    draggedId.value = null;

    emit(
        'reordered',
        items.map((item) => item.id),
    );
};
</script>

<template>
    <div class="space-y-3">
        <div
            v-for="item in localItems"
            :key="item.id"
            :draggable="!disabled"
            class="cursor-move"
            @dragstart="onDragStart(item.id)"
            @dragover.prevent
            @drop="onDrop(item.id)"
        >
            <slot :item="item" />
        </div>
    </div>
</template>
