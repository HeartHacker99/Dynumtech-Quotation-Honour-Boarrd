<script setup lang="ts">
import { computed } from 'vue';
import type { HTMLAttributes } from 'vue';
import { useAppCustomization } from '@/composables/useAppCustomization';

defineOptions({
    inheritAttrs: false,
});

type Props = {
    className?: HTMLAttributes['class'];
    collapsed?: boolean;
    surface?: 'sidebar' | 'header' | 'light' | 'dark';
};
const props = withDefaults(defineProps<Props>(), {
    collapsed: false,
    surface: 'light',
});

const { customization } = useAppCustomization();

const logoUrl = computed(() => {
    const current = customization.value;

    if (!current) {
        return null;
    }

    if (props.collapsed) {
        return (
            current.logoCollapsedUrl ||
            current.logoLightUrl ||
            current.logoDarkUrl ||
            null
        );
    }

    if (props.surface === 'dark' || props.surface === 'sidebar') {
        return current.logoDarkUrl || current.logoLightUrl || current.logoUrl;
    }

    return current.logoLightUrl || current.logoDarkUrl || current.logoUrl;
});

const initials = computed(() => {
    const name = customization.value?.brandName || 'Dynumtech';

    return name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part.charAt(0).toUpperCase())
        .join('');
});
</script>

<template>
    <img
        v-if="logoUrl"
        :src="logoUrl"
        :alt="customization?.brandName || 'Dynumtech'"
        :class="className"
        class="max-h-12 w-auto object-contain"
        v-bind="$attrs"
    />
    <span
        v-else
        :class="className"
        class="inline-flex size-10 items-center justify-center rounded-[var(--radius)] bg-primary text-sm font-bold text-primary-foreground"
        v-bind="$attrs"
    >
        {{ initials || 'D' }}
    </span>
</template>
