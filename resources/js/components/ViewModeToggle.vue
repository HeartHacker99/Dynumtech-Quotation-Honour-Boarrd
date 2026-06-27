<script setup lang="ts">
import { LayoutGrid, List } from 'lucide-vue-next';
import { computed, onMounted, watch } from 'vue';
import { Button } from '@/components/ui/button';

type ViewMode = 'table' | 'grid';

const props = defineProps<{
    storageKey: string;
    tableLabel?: string;
}>();

const viewMode = defineModel<ViewMode>({ required: true });

const options = computed(() => [
    { value: 'table' as const, label: props.tableLabel ?? 'Table', icon: List },
    { value: 'grid' as const, label: 'Grid', icon: LayoutGrid },
]);

onMounted(() => {
    const saved = window.localStorage.getItem(props.storageKey);

    if (saved === 'table' || saved === 'grid') {
        viewMode.value = saved;
    }
});

watch(viewMode, (value) => {
    window.localStorage.setItem(props.storageKey, value);
});
</script>

<template>
    <div class="inline-flex items-center gap-1 rounded-xl border border-sidebar-border/70 bg-muted/30 p-1">
        <Button
            v-for="option in options"
            :key="option.value"
            :variant="viewMode === option.value ? 'default' : 'ghost'"
            size="sm"
            class="gap-2"
            @click="viewMode = option.value"
        >
            <component :is="option.icon" class="size-4" />
            {{ option.label }}
        </Button>
    </div>
</template>
