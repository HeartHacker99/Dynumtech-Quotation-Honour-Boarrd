<script setup lang="ts">
import { Link, usePage } from '@inertiajs/vue3';
import { computed } from 'vue';
import Heading from '@/components/Heading.vue';
import { Separator } from '@/components/ui/separator';
import { useAppUrl } from '@/composables/useAppUrl';
import { useCurrentUrl } from '@/composables/useCurrentUrl';
import { toUrl } from '@/lib/utils';
import { edit as editAppearance } from '@/routes/appearance';
import { edit as editProfile } from '@/routes/profile';
import { edit as editSecurity } from '@/routes/security';
import type { NavItem } from '@/types';

const page = usePage();
const { isCurrentOrParentUrl } = useCurrentUrl();
const { appPath } = useAppUrl();

const sidebarNavItems = computed<NavItem[]>(() => {
    const items: NavItem[] = [
        {
            title: 'Profile',
            href: editProfile(),
        },
        {
            title: 'Security',
            href: editSecurity(),
        },
        {
            title: 'Appearance',
            href: editAppearance(),
        },
    ];

    if (page.props.auth.user?.is_super_admin) {
        items.push({
            title: 'Customization',
            href: appPath('/settings/customization'),
        });
    }

    return items;
});

const itemDescriptions: Record<string, string> = {
    Profile: 'Personal details and contact information.',
    Security: 'Password and account protection.',
    Appearance: 'Light, dark, or system viewing preference.',
    Customization: 'Workspace branding, themes, layout, and language.',
};
</script>

<template>
    <div class="px-4 py-6">
        <Heading
            title="Settings"
            description="Manage your profile and account settings"
        />

        <div class="brand-settings-shell">
            <aside class="brand-settings-sidebar w-full max-w-xl">
                <nav class="flex" aria-label="Settings">
                    <Link
                        v-for="item in sidebarNavItems"
                        :key="toUrl(item.href)"
                        :href="item.href"
                        class="brand-settings-tab mr-3"
                        :data-active="isCurrentOrParentUrl(item.href)"
                    >
                        <div class="space-y-1">
                            <p class="text-sm font-semibold">{{ item.title }}</p>
                            <p class="text-xs leading-5 text-muted-foreground">
                                {{ itemDescriptions[item.title] ?? 'Manage this settings area.' }}
                            </p>
                        </div>
                        <span class="brand-settings-tab-badge">
                            {{ isCurrentOrParentUrl(item.href) ? 'Current' : 'Open' }}
                        </span>
                    </Link>
                </nav>
            </aside>

            <Separator class="my-6 lg:hidden" />

            <div class="flex-1">
                <section class="space-y-12">
                    <slot />
                </section>
            </div>
        </div>
    </div>
</template>
