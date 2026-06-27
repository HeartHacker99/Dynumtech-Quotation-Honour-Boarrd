<script setup lang="ts">
import AppContent from '@/components/AppContent.vue';
import AppFlashMessage from '@/components/AppFlashMessage.vue';
import AppShell from '@/components/AppShell.vue';
import AppSidebar from '@/components/AppSidebar.vue';
import AppSidebarHeader from '@/components/AppSidebarHeader.vue';
import type { BreadcrumbItem } from '@/types';

type Props = {
    breadcrumbs?: BreadcrumbItem[];
};

withDefaults(defineProps<Props>(), {
    breadcrumbs: () => [],
});
</script>

<template>
    <AppShell variant="sidebar">
        <AppSidebar />
        <AppContent variant="sidebar" class="brand-app-shell overflow-x-hidden">
            <AppSidebarHeader :breadcrumbs="breadcrumbs" />
            <div class="px-[var(--shell-padding)] pt-[var(--shell-gap)]">
                <AppFlashMessage />
            </div>
            <slot />
        </AppContent>
    </AppShell>
</template>
