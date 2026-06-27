<script setup lang="ts">
import { Head, router, useForm } from '@inertiajs/vue3';
import { useObjectUrl } from '@vueuse/core';
import { computed, ref, watch } from 'vue';
import AppLayout from '@/layouts/AppLayout.vue';
import SettingsLayout from '@/layouts/settings/Layout.vue';
import AppearanceTabs from '@/components/AppearanceTabs.vue';
import ColorPicker from '@/components/customization/ColorPicker.vue';
import InputError from '@/components/InputError.vue';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    buildCustomizationThemeCss,
    clearDraftCustomization,
    setDraftCustomization,
    type AppCustomization,
    type LayoutDensity,
    type LayoutMode,
    type ThemePreset,
} from '@/composables/useAppCustomization';
import type { BreadcrumbItem } from '@/types';

type BrandDisplay = 'logo_only' | 'text_only' | 'logo_and_text';
type AssetField = 'logo_light' | 'logo_dark' | 'logo_collapsed' | 'favicon';
type RemoveField =
    | 'remove_logo_light'
    | 'remove_logo_dark'
    | 'remove_logo_collapsed'
    | 'remove_favicon';

type FormValues = {
    brand_name: string;
    company_name: string;
    trading_name: string;
    sidebar_brand_display: BrandDisplay;
    layout_mode: LayoutMode;
    layout_density: LayoutDensity;
    radius: number;
    theme_preset: string;
    theme_tokens: AppCustomization['theme'];
    logo_light: File | null;
    logo_dark: File | null;
    logo_collapsed: File | null;
    favicon: File | null;
    remove_logo_light: boolean;
    remove_logo_dark: boolean;
    remove_logo_collapsed: boolean;
    remove_favicon: boolean;
};

const props = defineProps<{
    customization: AppCustomization;
}>();

const endpoint = '/settings/customization';
const activeTab = ref<'presets' | 'colors' | 'layout' | 'branding' | 'assets'>(
    'presets',
);
const advancedOpen = ref(false);
const fileInputKeys = ref<Record<AssetField, number>>({
    logo_light: 0,
    logo_dark: 0,
    logo_collapsed: 0,
    favicon: 0,
});

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Customization',
        href: endpoint,
    },
];

const tabItems = [
    { key: 'presets', label: 'Theme Presets' },
    { key: 'colors', label: 'Colors' },
    { key: 'layout', label: 'Layout' },
    { key: 'branding', label: 'Branding' },
    { key: 'assets', label: 'Assets' },
] as const;

const mainTokenKeys = [
    'background',
    'foreground',
    'card',
    'primary',
    'primaryForeground',
    'secondary',
    'muted',
    'accent',
    'border',
    'ring',
    'sidebarBackground',
    'sidebarPrimary',
] as const;

function cloneTheme(
    theme: AppCustomization['theme'],
): AppCustomization['theme'] {
    return {
        light: { ...theme.light },
        dark: { ...theme.dark },
    };
}

function formValuesFromCustomization(
    customization: AppCustomization,
): FormValues {
    return {
        brand_name: customization.brandName || '',
        company_name: customization.companyName || '',
        trading_name: customization.tradingName || '',
        sidebar_brand_display:
            customization.sidebarBrandDisplay || 'logo_and_text',
        layout_mode: customization.layoutMode || 'sidebar',
        layout_density: customization.layoutDensity || 'comfortable',
        radius: customization.radius ?? 12,
        theme_preset: customization.themePreset || 'emerald',
        theme_tokens: cloneTheme(customization.theme),
        logo_light: null,
        logo_dark: null,
        logo_collapsed: null,
        favicon: null,
        remove_logo_light: false,
        remove_logo_dark: false,
        remove_logo_collapsed: false,
        remove_favicon: false,
    };
}

const form = useForm<FormValues>(
    formValuesFromCustomization(props.customization),
);

const lightLogoPreview = useObjectUrl(() => form.logo_light);
const darkLogoPreview = useObjectUrl(() => form.logo_dark);
const collapsedLogoPreview = useObjectUrl(() => form.logo_collapsed);
const faviconPreview = useObjectUrl(() => form.favicon);

const presets = computed(
    () => Object.values(props.customization.presets) as ThemePreset[],
);
const tokenKeys = computed(() => props.customization.themeTokenKeys);
const advancedTokenKeys = computed(() =>
    tokenKeys.value.filter(
        (key) => !mainTokenKeys.includes(key as (typeof mainTokenKeys)[number]),
    ),
);

const currentPreset = computed(
    () => props.customization.presets[form.theme_preset],
);
const normalizedRadius = computed(() =>
    Math.max(0, Math.min(32, Number(form.radius) || 0)),
);

const previewCustomization = computed<AppCustomization>(() => {
    const preview: AppCustomization = {
        ...props.customization,
        brandName: form.brand_name.trim() || 'Dynumtech',
        companyName: form.company_name.trim() || null,
        tradingName: form.trading_name.trim() || null,
        logoLightUrl: form.remove_logo_light
            ? null
            : lightLogoPreview.value || props.customization.logoLightUrl,
        logoDarkUrl: form.remove_logo_dark
            ? null
            : darkLogoPreview.value || props.customization.logoDarkUrl,
        logoCollapsedUrl: form.remove_logo_collapsed
            ? null
            : collapsedLogoPreview.value ||
              props.customization.logoCollapsedUrl,
        faviconUrl: form.remove_favicon
            ? null
            : faviconPreview.value || props.customization.faviconUrl,
        sidebarBrandDisplay: form.sidebar_brand_display,
        layoutMode: form.layout_mode,
        layoutDensity: form.layout_density,
        radius: normalizedRadius.value,
        themePreset: form.theme_preset,
        theme: cloneTheme(form.theme_tokens),
    };

    preview.logoUrl = preview.logoLightUrl || preview.logoDarkUrl;
    preview.themeCss = buildCustomizationThemeCss(preview);

    return preview;
});

function comparableCustomization(customization: AppCustomization): string {
    return JSON.stringify({
        brandName: customization.brandName,
        companyName: customization.companyName,
        tradingName: customization.tradingName,
        sidebarBrandDisplay: customization.sidebarBrandDisplay,
        layoutMode: customization.layoutMode,
        layoutDensity: customization.layoutDensity,
        radius: customization.radius,
        themePreset: customization.themePreset,
        theme: customization.theme,
        logoLightUrl: customization.logoLightUrl,
        logoDarkUrl: customization.logoDarkUrl,
        logoCollapsedUrl: customization.logoCollapsedUrl,
        faviconUrl: customization.faviconUrl,
    });
}

const savedSnapshot = computed(() =>
    comparableCustomization(props.customization),
);
const previewSnapshot = computed(() =>
    comparableCustomization(previewCustomization.value),
);
const hasUnsavedChanges = computed(
    () => savedSnapshot.value !== previewSnapshot.value,
);

watch(
    previewCustomization,
    (customization) => {
        if (hasUnsavedChanges.value) {
            setDraftCustomization(customization);
            return;
        }

        clearDraftCustomization(props.customization);
    },
    { deep: true, immediate: true },
);

watch(
    () => props.customization,
    (customization) => {
        Object.assign(form, formValuesFromCustomization(customization));
        form.defaults(formValuesFromCustomization(customization));
        resetFileInputs();
        clearDraftCustomization(customization);
    },
);

function applyPreset(key: string): void {
    const preset = props.customization.presets[key];

    if (!preset) {
        return;
    }

    form.theme_preset = key;
    form.theme_tokens = {
        light: { ...preset.light },
        dark: { ...preset.dark },
    };
    form.radius = preset.radius;
}

function resetFileInputs(): void {
    fileInputKeys.value.logo_light += 1;
    fileInputKeys.value.logo_dark += 1;
    fileInputKeys.value.logo_collapsed += 1;
    fileInputKeys.value.favicon += 1;
}

function updateUploadedFile(event: Event, field: AssetField): void {
    const input = event.target as HTMLInputElement;
    form[field] = input.files?.[0] ?? null;
    form[`remove_${field}` as RemoveField] = false;
}

function removeAsset(field: AssetField): void {
    form[field] = null;
    form[`remove_${field}` as RemoveField] = true;
    fileInputKeys.value[field] += 1;
}

function discardChanges(): void {
    Object.assign(form, formValuesFromCustomization(props.customization));
    form.clearErrors();
    resetFileInputs();
    clearDraftCustomization(props.customization);
}

function resetToDefaults(): void {
    if (!window.confirm('Reset all customization fields to defaults?')) {
        return;
    }

    const preset = props.customization.presets.emerald;
    form.brand_name = 'Dynumtech';
    form.company_name = '';
    form.trading_name = '';
    form.sidebar_brand_display = 'logo_and_text';
    form.layout_mode = 'sidebar';
    form.layout_density = 'comfortable';
    form.radius = 12;
    form.theme_preset = 'emerald';
    form.theme_tokens = {
        light: { ...preset.light },
        dark: { ...preset.dark },
    };
    form.logo_light = null;
    form.logo_dark = null;
    form.logo_collapsed = null;
    form.favicon = null;
    form.remove_logo_light = true;
    form.remove_logo_dark = true;
    form.remove_logo_collapsed = true;
    form.remove_favicon = true;
    resetFileInputs();

    router.patch(
        endpoint,
        { reset_to_defaults: true },
        {
            preserveScroll: true,
            onSuccess: () => clearDraftCustomization(),
        },
    );
}

function saveCustomization(): void {
    form.radius = normalizedRadius.value;
    form.transform((data) => ({
        ...data,
        brand_name: data.brand_name.trim(),
        company_name: data.company_name.trim(),
        trading_name: data.trading_name.trim(),
        radius: normalizedRadius.value,
    })).patch(endpoint, {
        forceFormData: true,
        preserveScroll: true,
        onSuccess: () => {
            form.logo_light = null;
            form.logo_dark = null;
            form.logo_collapsed = null;
            form.favicon = null;
            form.remove_logo_light = false;
            form.remove_logo_dark = false;
            form.remove_logo_collapsed = false;
            form.remove_favicon = false;
            resetFileInputs();
            clearDraftCustomization();
        },
    });
}

function formatTokenLabel(key: string): string {
    return key
        .replace(/([A-Z])/g, ' $1')
        .replace(/^./, (letter) => letter.toUpperCase());
}

function assetPreview(field: AssetField): string | null {
    if (field === 'logo_light') {
        return form.remove_logo_light
            ? null
            : lightLogoPreview.value || props.customization.logoLightUrl;
    }

    if (field === 'logo_dark') {
        return form.remove_logo_dark
            ? null
            : darkLogoPreview.value || props.customization.logoDarkUrl;
    }

    if (field === 'logo_collapsed') {
        return form.remove_logo_collapsed
            ? null
            : collapsedLogoPreview.value ||
                  props.customization.logoCollapsedUrl;
    }

    return form.remove_favicon
        ? null
        : faviconPreview.value || props.customization.faviconUrl;
}
</script>

<template>
    <AppLayout :breadcrumbs="breadcrumbs">
        <Head title="Customization" />

        <SettingsLayout>
            <form class="space-y-6 pb-10" @submit.prevent="saveCustomization">
                <div
                    class="sticky top-0 z-20 -mx-4 border-b border-border bg-background/92 px-4 py-3 backdrop-blur"
                >
                    <div
                        class="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between"
                    >
                        <div class="space-y-1">
                            <p class="text-lg font-semibold">Customization</p>
                            <p class="text-sm text-muted-foreground">
                                {{
                                    hasUnsavedChanges
                                        ? 'Live preview is active. Save to keep these changes after refresh.'
                                        : 'Saved customization is applied across the app.'
                                }}
                            </p>
                        </div>
                        <div class="flex flex-wrap items-center gap-2">
                            <Badge
                                :variant="
                                    hasUnsavedChanges ? 'secondary' : 'outline'
                                "
                            >
                                {{
                                    hasUnsavedChanges
                                        ? 'Unsaved changes'
                                        : 'Saved'
                                }}
                            </Badge>
                            <Button
                                type="button"
                                variant="secondary"
                                :disabled="
                                    form.processing || !hasUnsavedChanges
                                "
                                @click="discardChanges"
                            >
                                Discard
                            </Button>
                            <Button
                                type="button"
                                variant="outline"
                                :disabled="form.processing"
                                @click="resetToDefaults"
                            >
                                Reset
                            </Button>
                            <Button
                                type="submit"
                                :disabled="
                                    form.processing || !hasUnsavedChanges
                                "
                            >
                                {{ form.processing ? 'Saving...' : 'Save' }}
                            </Button>
                        </div>
                    </div>
                </div>

                <div class="brand-tab-strip">
                    <button
                        v-for="tab in tabItems"
                        :key="tab.key"
                        type="button"
                        class="brand-tab"
                        :class="
                            activeTab === tab.key
                                ? 'brand-tab-active'
                                : 'brand-tab-inactive'
                        "
                        @click="activeTab = tab.key"
                    >
                        {{ tab.label }}
                    </button>
                </div>

                <section
                    v-if="activeTab === 'presets'"
                    class="grid gap-4 lg:grid-cols-3"
                >
                    <button
                        v-for="preset in presets"
                        :key="preset.key"
                        type="button"
                        class="brand-surface flex min-h-64 flex-col p-5 text-left transition hover:-translate-y-0.5"
                        :class="
                            form.theme_preset === preset.key
                                ? 'ring-2 ring-primary'
                                : ''
                        "
                        @click="applyPreset(preset.key)"
                    >
                        <div class="flex items-start justify-between gap-3">
                            <div class="space-y-1">
                                <p class="font-semibold">{{ preset.label }}</p>
                                <p
                                    class="text-sm leading-6 text-muted-foreground"
                                >
                                    {{ preset.description }}
                                </p>
                            </div>
                            <Badge v-if="form.theme_preset === preset.key"
                                >Selected</Badge
                            >
                        </div>
                        <div class="mt-5 grid grid-cols-4 gap-2">
                            <span
                                class="h-11 rounded-[var(--radius)] border border-border"
                                :style="{ background: preset.light.primary }"
                            />
                            <span
                                class="h-11 rounded-[var(--radius)] border border-border"
                                :style="{ background: preset.light.secondary }"
                            />
                            <span
                                class="h-11 rounded-[var(--radius)] border border-border"
                                :style="{ background: preset.light.accent }"
                            />
                            <span
                                class="h-11 rounded-[var(--radius)] border border-border"
                                :style="{ background: preset.light.background }"
                            />
                        </div>
                        <div class="mt-auto pt-5 text-sm text-muted-foreground">
                            Recommended radius: {{ preset.radius }}px
                        </div>
                    </button>
                </section>

                <section v-if="activeTab === 'colors'" class="space-y-6">
                    <Card>
                        <CardHeader>
                            <CardTitle>Appearance Mode</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <AppearanceTabs />
                        </CardContent>
                    </Card>

                    <div class="grid gap-6 xl:grid-cols-2">
                        <Card>
                            <CardHeader>
                                <CardTitle>Light Colors</CardTitle>
                            </CardHeader>
                            <CardContent class="grid gap-3 sm:grid-cols-2">
                                <ColorPicker
                                    v-for="token in mainTokenKeys"
                                    :key="`light-${token}`"
                                    v-model="form.theme_tokens.light[token]"
                                    :label="formatTokenLabel(token)"
                                />
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <CardTitle>Dark Colors</CardTitle>
                            </CardHeader>
                            <CardContent class="grid gap-3 sm:grid-cols-2">
                                <ColorPicker
                                    v-for="token in mainTokenKeys"
                                    :key="`dark-${token}`"
                                    v-model="form.theme_tokens.dark[token]"
                                    :label="formatTokenLabel(token)"
                                />
                            </CardContent>
                        </Card>
                    </div>

                    <Card>
                        <CardHeader
                            class="flex flex-row items-center justify-between"
                        >
                            <CardTitle>Advanced Tokens</CardTitle>
                            <Button
                                type="button"
                                variant="outline"
                                @click="advancedOpen = !advancedOpen"
                            >
                                {{ advancedOpen ? 'Hide' : 'Show' }}
                            </Button>
                        </CardHeader>
                        <CardContent
                            v-if="advancedOpen"
                            class="grid gap-6 xl:grid-cols-2"
                        >
                            <div class="grid gap-3 sm:grid-cols-2">
                                <ColorPicker
                                    v-for="token in advancedTokenKeys"
                                    :key="`light-advanced-${token}`"
                                    v-model="form.theme_tokens.light[token]"
                                    :label="`Light ${formatTokenLabel(token)}`"
                                />
                            </div>
                            <div class="grid gap-3 sm:grid-cols-2">
                                <ColorPicker
                                    v-for="token in advancedTokenKeys"
                                    :key="`dark-advanced-${token}`"
                                    v-model="form.theme_tokens.dark[token]"
                                    :label="`Dark ${formatTokenLabel(token)}`"
                                />
                            </div>
                        </CardContent>
                    </Card>
                </section>

                <section
                    v-if="activeTab === 'layout'"
                    class="grid gap-6 xl:grid-cols-2"
                >
                    <Card>
                        <CardHeader>
                            <CardTitle>Layout Mode</CardTitle>
                        </CardHeader>
                        <CardContent class="grid gap-3 sm:grid-cols-2">
                            <button
                                v-for="mode in ['sidebar', 'header']"
                                :key="mode"
                                type="button"
                                class="brand-subtle p-4 text-left"
                                :class="
                                    form.layout_mode === mode
                                        ? 'ring-2 ring-primary'
                                        : ''
                                "
                                @click="form.layout_mode = mode as LayoutMode"
                            >
                                <span class="font-semibold capitalize">{{
                                    mode
                                }}</span>
                                <span
                                    class="mt-2 block text-sm text-muted-foreground"
                                >
                                    {{
                                        mode === 'sidebar'
                                            ? 'Use the left navigation shell.'
                                            : 'Use the top navigation shell and remove the sidebar.'
                                    }}
                                </span>
                            </button>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle>Density And Radius</CardTitle>
                        </CardHeader>
                        <CardContent class="space-y-5">
                            <div class="space-y-2">
                                <Label for="layout_density">Density</Label>
                                <select
                                    id="layout_density"
                                    v-model="form.layout_density"
                                    class="brand-select h-11 w-full"
                                >
                                    <option value="compact">Compact</option>
                                    <option value="comfortable">
                                        Comfortable
                                    </option>
                                    <option value="spacious">Spacious</option>
                                </select>
                            </div>
                            <div class="space-y-3">
                                <div class="flex items-center justify-between">
                                    <Label for="radius">Radius</Label>
                                    <span class="text-sm font-medium"
                                        >{{ normalizedRadius }}px</span
                                    >
                                </div>
                                <input
                                    id="radius"
                                    v-model.number="form.radius"
                                    type="range"
                                    min="0"
                                    max="32"
                                    step="1"
                                    class="brand-range"
                                />
                                <Input
                                    v-model.number="form.radius"
                                    type="number"
                                    min="0"
                                    max="32"
                                    @blur="form.radius = normalizedRadius"
                                />
                                <InputError :message="form.errors.radius" />
                            </div>
                            <div class="grid grid-cols-2 gap-3">
                                <div
                                    class="rounded-[var(--radius)] border border-border bg-card p-4"
                                >
                                    Card radius preview
                                </div>
                                <Button type="button">Button preview</Button>
                            </div>
                        </CardContent>
                    </Card>
                </section>

                <section
                    v-if="activeTab === 'branding'"
                    class="grid gap-6 xl:grid-cols-2"
                >
                    <Card>
                        <CardHeader>
                            <CardTitle>Names</CardTitle>
                        </CardHeader>
                        <CardContent class="space-y-4">
                            <div class="space-y-2">
                                <Label for="brand_name">Brand name</Label>
                                <Input
                                    id="brand_name"
                                    v-model="form.brand_name"
                                />
                                <InputError :message="form.errors.brand_name" />
                            </div>
                            <div class="space-y-2">
                                <Label for="company_name">Company name</Label>
                                <Input
                                    id="company_name"
                                    v-model="form.company_name"
                                />
                                <InputError
                                    :message="form.errors.company_name"
                                />
                            </div>
                            <div class="space-y-2">
                                <Label for="trading_name">Trading name</Label>
                                <Input
                                    id="trading_name"
                                    v-model="form.trading_name"
                                />
                                <InputError
                                    :message="form.errors.trading_name"
                                />
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle>Brand Display</CardTitle>
                        </CardHeader>
                        <CardContent class="grid gap-3">
                            <button
                                v-for="option in [
                                    ['logo_and_text', 'Logo and text'],
                                    ['logo_only', 'Logo only'],
                                    ['text_only', 'Text only'],
                                ]"
                                :key="option[0]"
                                type="button"
                                class="brand-subtle p-4 text-left"
                                :class="
                                    form.sidebar_brand_display === option[0]
                                        ? 'ring-2 ring-primary'
                                        : ''
                                "
                                @click="
                                    form.sidebar_brand_display =
                                        option[0] as BrandDisplay
                                "
                            >
                                {{ option[1] }}
                            </button>
                            <InputError
                                :message="form.errors.sidebar_brand_display"
                            />
                        </CardContent>
                    </Card>
                </section>

                <section
                    v-if="activeTab === 'assets'"
                    class="grid gap-6 xl:grid-cols-2"
                >
                    <Card
                        v-for="asset in [
                            [
                                'logo_light',
                                'Light logo',
                                'Used for full brand areas on light surfaces.',
                            ],
                            [
                                'logo_dark',
                                'Dark logo',
                                'Used first on darker sidebar/header surfaces.',
                            ],
                            [
                                'logo_collapsed',
                                'Collapsed logo',
                                'Used only for icon-only/collapsed brand areas.',
                            ],
                            [
                                'favicon',
                                'Favicon',
                                'Used only for the browser tab icon.',
                            ],
                        ]"
                        :key="asset[0]"
                    >
                        <CardHeader>
                            <CardTitle>{{ asset[1] }}</CardTitle>
                            <p class="text-sm text-muted-foreground">
                                {{ asset[2] }}
                            </p>
                        </CardHeader>
                        <CardContent
                            class="grid gap-4 sm:grid-cols-[7rem_minmax(0,1fr)]"
                        >
                            <div
                                class="flex h-24 w-24 items-center justify-center overflow-hidden rounded-[var(--radius)] border border-border bg-muted"
                            >
                                <img
                                    v-if="assetPreview(asset[0] as AssetField)"
                                    :src="assetPreview(asset[0] as AssetField)!"
                                    :alt="`${asset[1]} preview`"
                                    class="h-full w-full object-contain p-2"
                                />
                                <span
                                    v-else
                                    class="text-xs text-muted-foreground"
                                    >None</span
                                >
                            </div>
                            <div class="space-y-3">
                                <Input
                                    :key="fileInputKeys[asset[0] as AssetField]"
                                    type="file"
                                    accept="image/*"
                                    @change="
                                        updateUploadedFile(
                                            $event,
                                            asset[0] as AssetField,
                                        )
                                    "
                                />
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    :disabled="
                                        !assetPreview(asset[0] as AssetField)
                                    "
                                    @click="removeAsset(asset[0] as AssetField)"
                                >
                                    Remove
                                </Button>
                                <InputError
                                    :message="
                                        form.errors[asset[0] as AssetField]
                                    "
                                />
                            </div>
                        </CardContent>
                    </Card>
                </section>
            </form>
        </SettingsLayout>
    </AppLayout>
</template>
