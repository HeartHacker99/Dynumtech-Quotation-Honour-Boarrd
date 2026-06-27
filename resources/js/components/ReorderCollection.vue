<script setup lang="ts">
import { computed, ref, watch } from 'vue';

type ReorderItem = {
    id: number;
};

const props = withDefaults(defineProps<{
    items: ReorderItem[];
    as?: string;
    itemAs?: string;
    class?: string;
    itemClass?: string;
    disabled?: boolean;
}>(), {
    as: 'div',
    itemAs: 'div',
    class: '',
    itemClass: '',
    disabled: false,
});

const emit = defineEmits<{
    reordered: [ids: number[]];
}>();

const localItems = ref<ReorderItem[]>([...props.items]);
const draggedId = ref<number | null>(null);
const overId = ref<number | null>(null);

watch(
    () => props.items,
    (items) => {
        localItems.value = [...items];
    },
    { deep: true },
);

const containerClass = computed(() => props.class);

const getItemClass = (itemId: number) => {
    const states = [
        props.itemClass,
        props.disabled ? '' : 'cursor-grab active:cursor-grabbing',
        draggedId.value === itemId ? 'opacity-60' : '',
        overId.value === itemId && draggedId.value !== itemId ? 'ring-2 ring-primary/40' : '',
    ];

    return states.filter(Boolean).join(' ');
};

const onDragStart = (id: number) => {
    if (props.disabled) {
        return;
    }

    draggedId.value = id;
    overId.value = id;
};

const onDragEnter = (id: number) => {
    if (props.disabled || draggedId.value === null) {
        return;
    }

    overId.value = id;
};

const clearDrag = () => {
    draggedId.value = null;
    overId.value = null;
};

const onDrop = (targetId: number) => {
    if (props.disabled || draggedId.value === null || draggedId.value === targetId) {
        clearDrag();

        return;
    }

    const items = [...localItems.value];
    const fromIndex = items.findIndex((item) => item.id === draggedId.value);
    const toIndex = items.findIndex((item) => item.id === targetId);

    if (fromIndex === -1 || toIndex === -1) {
        clearDrag();

        return;
    }

    const [movedItem] = items.splice(fromIndex, 1);
    items.splice(toIndex, 0, movedItem);

    localItems.value = items;
    clearDrag();

    emit('reordered', items.map((item) => item.id));
};
</script>

<template>
    <component :is="as" :class="containerClass">
        <component
            :is="itemAs"
            v-for="item in localItems"
            :key="item.id"
            :class="getItemClass(item.id)"
            :draggable="!disabled"
            @dragstart="onDragStart(item.id)"
            @dragenter.prevent="onDragEnter(item.id)"
            @dragover.prevent
            @drop.prevent="onDrop(item.id)"
            @dragend="clearDrag"
        >
            <slot
                :item="item"
                :is-dragging="draggedId === item.id"
                :is-over="overId === item.id"
            />
        </component>
    </component>
</template>
