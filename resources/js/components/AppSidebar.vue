<script setup lang="ts">
import { Link } from '@inertiajs/vue3';
import { computed } from 'vue';
import AppLogo from '@/components/AppLogo.vue';
import NavMain from '@/components/NavMain.vue';
import NavUser from '@/components/NavUser.vue';
import { useAppUrl } from '@/composables/useAppUrl';
import { mainNavigationItems } from '@/lib/appNavigation';
import { dashboard } from '@/routes';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/components/ui/sidebar';
import type { NavItem } from '@/types';

const { appUrl } = useAppUrl();

const mainNavItems = computed<NavItem[]>(() => {
    return mainNavigationItems().map((item) => ({
        ...item,
        href: appUrl(item.href),
    }));
});
</script>

<template>
    <Sidebar collapsible="icon" variant="inset">
        <SidebarHeader class="px-3 py-3">
            <SidebarMenu>
                <SidebarMenuItem>
                    <SidebarMenuButton
                        size="lg"
                        as-child
                        class="min-h-16 rounded-[1.4rem] px-4"
                    >
                        <Link :href="appUrl(dashboard())">
                            <AppLogo surface="sidebar" />
                        </Link>
                    </SidebarMenuButton>
                </SidebarMenuItem>
            </SidebarMenu>
        </SidebarHeader>

        <SidebarContent class="px-1">
            <NavMain :items="mainNavItems" />
        </SidebarContent>

        <SidebarFooter class="px-3 pb-4">
            <NavUser />
        </SidebarFooter>
    </Sidebar>
    <slot />
</template>
