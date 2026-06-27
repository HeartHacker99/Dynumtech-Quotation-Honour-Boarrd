<script setup lang="ts">
import Heading from '@/components/Heading.vue';

type Props = {
    title: string;
    description?: string;
};

defineProps<Props>();
</script>

<template>
    <div
        class="brand-surface-strong flex flex-col gap-5 p-7 md:flex-row md:items-center md:justify-between md:p-8"
    >
        <Heading :title="title" :description="description" />
        <div v-if="$slots.actions" class="flex flex-wrap items-center gap-3">
            <slot name="actions" />
        </div>
    </div>
</template>
