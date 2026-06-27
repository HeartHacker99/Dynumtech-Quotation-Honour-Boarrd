<script setup lang="ts">
type Props = {
    title: string;
    description?: string;
    variant?: 'default' | 'small';
};

withDefaults(defineProps<Props>(), {
    variant: 'default',
});
</script>

<template>
    <header :class="variant === 'small' ? '' : 'mb-8 space-y-0.5'">
        <h2
            :class="
                variant === 'small'
                    ? 'mb-0.5 text-lg font-semibold tracking-[-0.01em]'
                    : 'text-2xl font-semibold tracking-[-0.02em] md:text-[1.75rem]'
            "
        >
            {{ title }}
        </h2>
        <p v-if="description" class="max-w-3xl text-[0.98rem] leading-7 text-muted-foreground">
            {{ description }}
        </p>
    </header>
</template>
