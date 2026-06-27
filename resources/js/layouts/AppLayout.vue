<script setup lang="ts">
import { computed } from 'vue';
import AppHeaderLayout from '@/layouts/app/AppHeaderLayout.vue';
import AppSidebarLayout from '@/layouts/app/AppSidebarLayout.vue';
import { useAppCustomization } from '@/composables/useAppCustomization';
import type { BreadcrumbItem } from '@/types';

type Props = {
    breadcrumbs?: BreadcrumbItem[];
};

withDefaults(defineProps<Props>(), {
    breadcrumbs: () => [],
});

const { customization } = useAppCustomization();
const layoutComponent = computed(() =>
    customization.value?.layoutMode === 'header'
        ? AppHeaderLayout
        : AppSidebarLayout,
);
</script>

<template>
    <component :is="layoutComponent" :breadcrumbs="breadcrumbs">
        <slot />
    </component>
</template>
