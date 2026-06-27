<script setup lang="ts">
import AppLogoIcon from '@/components/AppLogoIcon.vue';
import { computed } from 'vue';
import { useAppCustomization } from '@/composables/useAppCustomization';

const props = withDefaults(
    defineProps<{
        surface?: 'sidebar' | 'header' | 'light' | 'dark';
        collapsed?: boolean;
    }>(),
    {
        surface: 'sidebar',
        collapsed: false,
    },
);

const { customization } = useAppCustomization();
const showLogo = computed(
    () => customization.value?.sidebarBrandDisplay !== 'text_only',
);
const showText = computed(
    () =>
        !props.collapsed &&
        customization.value?.sidebarBrandDisplay !== 'logo_only',
);
const brandName = computed(() => customization.value?.brandName || 'Dynumtech');
const subName = computed(
    () =>
        customization.value?.tradingName ||
        customization.value?.companyName ||
        'Management Suite',
);
</script>

<template>
    <div class="flex min-w-0 items-center gap-3" style="max-width: 14rem">
        <AppLogoIcon
            v-if="showLogo"
            :surface="surface"
            :collapsed="collapsed"
            class="shrink-0"
        />
        <div v-if="showText" class="grid min-w-0 flex-1 text-left text-sm">
            <span
                class="truncate text-[1rem] leading-tight font-semibold tracking-normal text-sidebar-foreground"
            >
                {{ brandName }}
            </span>
            <span
                class="truncate text-xs font-medium tracking-normal text-sidebar-foreground/60 uppercase"
            >
                {{ subName }}
            </span>
        </div>
    </div>
</template>
