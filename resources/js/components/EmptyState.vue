<script setup lang="ts">
type Props = {
    title: string;
    description: string;
};

defineProps<Props>();
</script>

<template>
    <div
        class="brand-surface rounded-xl border-dashed p-10 text-center"
    >
        <div class="mx-auto max-w-md space-y-3">
            <h3 class="text-lg font-semibold text-foreground">{{ title }}</h3>
            <p class="text-sm text-muted-foreground">{{ description }}</p>
            <div v-if="$slots.action" class="pt-2">
                <slot name="action" />
            </div>
        </div>
    </div>
</template>
