<script setup lang="ts">
import { Head, router, useForm } from '@inertiajs/vue3';
import { useObjectUrl } from '@vueuse/core';
import { ChevronDown } from 'lucide-vue-next';
import { computed, ref, watch } from 'vue';
import AppearanceTabs from '@/components/AppearanceTabs.vue';
import ColorPicker from '@/components/customization/ColorPicker.vue';
import InputError from '@/components/InputError.vue';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAppCustomization } from '@/composables/useAppCustomization';
import type { AppCustomization } from '@/composables/useAppCustomization';
import { update as customizationUpdate } from '@/routes/customization';

type ThemePreset = {
    key: string;
    label: string;
    description: string;
    light: Record<string, string>;
    dark: Record<string, string>;
    radius: number;
};

type CustomizationFormValues = {
    brand_name: string;
    company_name: string;
    trading_name: string;
    sidebar_brand_display: 'logo_only' | 'text_only' | 'logo_and_text';
    logo_light: File | null;
    logo_dark: File | null;
    logo_collapsed: File | null;
    favicon: File | null;
    theme_preset: string;
    theme_tokens: {
        light: Record<string, string>;
        dark: Record<string, string>;
    };
    layout_density: 'comfortable' | 'compact';
    radius: number;
};

type CustomizationData = AppCustomization & {
    logo_light_path: string | null;
    logo_dark_path: string | null;
    logo_collapsed_path: string | null;
    favicon_path: string | null;
};

type SelectionOption = {
    value: string;
    label: string;
    description: string;
};

type Props = {
    customization: CustomizationData;
    themePresets: ThemePreset[];
    themeTokenKeys: string[];
    sidebarBrandDisplayOptions: SelectionOption[];
    layoutDensityOptions: SelectionOption[];
};

const props = defineProps<Props>();

const mainTokenKeys = [
    'background',
    'foreground',
    'primary',
    'secondary',
    'accent',
    'sidebar-background',
    'sidebar-foreground',
    'sidebar-primary',
] as const;

const advancedTokenKeys = computed(() => props.themeTokenKeys.filter((tokenKey) => !mainTokenKeys.includes(tokenKey as (typeof mainTokenKeys)[number])));

const form = useForm<CustomizationFormValues>({
    brand_name: props.customization.brand_name ?? '',
    company_name: props.customization.company_name ?? '',
    trading_name: props.customization.trading_name ?? '',
    sidebar_brand_display: props.customization.sidebar_brand_display ?? 'logo_and_text',
    logo_light: null,
    logo_dark: null,
    logo_collapsed: null,
    favicon: null,
    theme_preset: props.customization.theme_preset ?? 'kitchen-flow-default',
    theme_tokens: {
        light: { ...(props.customization.theme_tokens.light ?? {}) },
        dark: { ...(props.customization.theme_tokens.dark ?? {}) },
    },
    layout_density: props.customization.layout_density ?? 'comfortable',
    radius: props.customization.radius ?? 12,
});

const fileInputKeys = ref({
    logo_light: 0,
    logo_dark: 0,
    logo_collapsed: 0,
    favicon: 0,
});
const advancedTokensOpen = ref(false);

const lightLogoPreview = useObjectUrl(() => form.logo_light);
const darkLogoPreview = useObjectUrl(() => form.logo_dark);
const collapsedLogoPreview = useObjectUrl(() => form.logo_collapsed);
const faviconPreview = useObjectUrl(() => form.favicon);

function cloneTokens(tokens: { light: Record<string, string>; dark: Record<string, string> }): {
    light: Record<string, string>;
    dark: Record<string, string>;
} {
    return {
        light: { ...tokens.light },
        dark: { ...tokens.dark },
    };
}

function getLogoUrl(
    previewUrl: string | undefined,
    fallbackUrl: string | null,
): string | null {
    return previewUrl || fallbackUrl;
}

const previewCustomization = computed<AppCustomization>(() => ({
    brand_name: form.brand_name.trim() || props.customization.brand_name,
    company_name: form.company_name.trim() || null,
    trading_name: form.trading_name.trim() || null,
    logo_light_url: getLogoUrl(lightLogoPreview.value, props.customization.logo_light_url),
    logo_dark_url: getLogoUrl(darkLogoPreview.value, props.customization.logo_dark_url),
    logo_collapsed_url: getLogoUrl(collapsedLogoPreview.value, props.customization.logo_collapsed_url),
    favicon_url: faviconPreview.value || props.customization.favicon_url,
    sidebar_brand_display: form.sidebar_brand_display,
    theme_preset: form.theme_preset,
    theme_tokens: cloneTokens(form.theme_tokens),
    layout_density: form.layout_density,
    radius: form.radius,
}));

useAppCustomization(previewCustomization);

const mainThemeTokens = computed(() => mainTokenKeys.map((tokenKey) => ({
    key: tokenKey,
    label: tokenKey
        .split('-')
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(' '),
})));

watch(
    () => form.theme_preset,
    (presetKey) => {
        const preset = props.themePresets.find((themePreset) => themePreset.key === presetKey);

        if (!preset) {
            return;
        }

        form.theme_tokens = cloneTokens({
            light: preset.light,
            dark: preset.dark,
        });
        form.radius = preset.radius;
    },
);

function applyPreset(presetKey: string): void {
    form.theme_preset = presetKey;
}

function updateUploadedFile(
    event: Event,
    field: 'logo_light' | 'logo_dark' | 'logo_collapsed' | 'favicon',
): void {
    const input = event.target as HTMLInputElement;
    form[field] = input.files?.[0] ?? null;
}

function clearUploadedFile(
    field: 'logo_light' | 'logo_dark' | 'logo_collapsed' | 'favicon',
): void {
    form[field] = null;
    fileInputKeys.value[field] += 1;
}

function resetFileInputs(): void {
    fileInputKeys.value.logo_light += 1;
    fileInputKeys.value.logo_dark += 1;
    fileInputKeys.value.logo_collapsed += 1;
    fileInputKeys.value.favicon += 1;
}

function normalizeTokens(tokens: Record<string, string>): Record<string, string> {
    return Object.fromEntries(
        Object.entries(tokens).map(([key, value]) => [key, value.trim().toLowerCase()]),
    );
}

function saveCustomization(): void {
    const savedThemeTokens = {
        light: normalizeTokens(form.theme_tokens.light),
        dark: normalizeTokens(form.theme_tokens.dark),
    };
    const savedBrandName = form.brand_name.trim();
    const savedCompanyName = form.company_name.trim();
    const savedTradingName = form.trading_name.trim();

    form.transform((data) => ({
        ...data,
        brand_name: data.brand_name.trim(),
        company_name: data.company_name.trim(),
        trading_name: data.trading_name.trim(),
        theme_tokens: {
            light: normalizeTokens(data.theme_tokens.light),
            dark: normalizeTokens(data.theme_tokens.dark),
        },
    })).patch(customizationUpdate.url(), {
        preserveScroll: true,
        forceFormData: true,
        onSuccess: () => {
            form.defaults({
                brand_name: savedBrandName,
                company_name: savedCompanyName,
                trading_name: savedTradingName,
                sidebar_brand_display: form.sidebar_brand_display,
                logo_light: null,
                logo_dark: null,
                logo_collapsed: null,
                favicon: null,
                theme_preset: form.theme_preset,
                theme_tokens: cloneTokens(savedThemeTokens),
                layout_density: form.layout_density,
                radius: form.radius,
            });
            form.logo_light = null;
            form.logo_dark = null;
            form.logo_collapsed = null;
            form.favicon = null;
            resetFileInputs();
        },
    });
}

function discardChanges(): void {
    form.reset();
    form.clearErrors();
    resetFileInputs();
}

function resetToDefaults(): void {
    if (typeof window !== 'undefined' && !window.confirm('Reset customization to the default Kitchen Flow theme?')) {
        return;
    }

    router.patch(customizationUpdate.url(), {
        reset_to_defaults: true,
    }, {
        preserveScroll: true,
        onSuccess: () => {
            form.reset();
            resetFileInputs();
        },
    });
}

function swatchStyle(value: string): Record<string, string> {
    return {
        background: value,
    };
}

function formatTokenLabel(tokenKey: string): string {
    return tokenKey
        .split('-')
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(' ');
}

</script>

<template>
    <Head title="Customization" />
    <form class="space-y-6" @submit.prevent="saveCustomization">
        <Card class="border-border/70">
            <CardContent class="flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
                <div class="space-y-1">
                    <p class="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">Customization</p>
                    <p class="text-sm text-muted-foreground">
                        Update branding, theme presets, tokens, and layout settings.
                        <br>
                        The app reflects changes live before you save them.
                    </p>
                </div>

                <div class="flex flex-wrap gap-3">
                    <Button type="button" variant="secondary" :disabled="form.processing" @click="discardChanges">
                        Discard changes
                    </Button>
                    <Button type="button" variant="ghost" :disabled="form.processing" @click="resetToDefaults">
                        Reset to default
                    </Button>
                    <Button type="submit" :disabled="form.processing">
                        {{ form.processing ? 'Saving...' : 'Save customization' }}
                    </Button>
                </div>
            </CardContent>
        </Card>

        <div class="grid gap-6 xl:grid-cols-2">
            <Card class="border-border/70">
                <CardHeader class="space-y-2">
                    <CardTitle class="text-lg">Brand identity</CardTitle>
                    <p class="text-sm text-muted-foreground">Set the saved brand, company, and trading names used throughout the app.</p>
                </CardHeader>
                <CardContent class="grid gap-4 md:grid-cols-3">
                    <div class="space-y-2">
                        <Label for="brand_name">Brand name</Label>
                        <Input id="brand_name" v-model="form.brand_name" name="brand_name" placeholder="Kitchen Flow" />
                        <InputError :message="form.errors.brand_name" />
                    </div>
                    <div class="space-y-2">
                        <Label for="company_name">Company name</Label>
                        <Input id="company_name" v-model="form.company_name" name="company_name" placeholder="Kitchen Flow Limited" />
                        <InputError :message="form.errors.company_name" />
                    </div>
                    <div class="space-y-2">
                        <Label for="trading_name">Trading name</Label>
                        <Input id="trading_name" v-model="form.trading_name" name="trading_name" placeholder="Kitchen Flow" />
                        <InputError :message="form.errors.trading_name" />
                    </div>
                </CardContent>
            </Card>

            <Card class="border-border/70">
                <CardHeader class="space-y-2">
                    <CardTitle class="text-lg">Appearance mode</CardTitle>
                    <p class="text-sm text-muted-foreground">Choose the current UI mode for the live app shell.</p>
                </CardHeader>
                <CardContent>
                    <AppearanceTabs />
                </CardContent>
            </Card>

            <Card class="border-border/70">
                <CardHeader class="space-y-2">
                    <CardTitle class="text-lg">Sidebar brand display</CardTitle>
                    <p class="text-sm text-muted-foreground">Choose whether the sidebar should show the logo, the text, or both.</p>
                </CardHeader>
                <CardContent class="grid gap-3 md:grid-cols-3">
                    <button
                        v-for="option in sidebarBrandDisplayOptions"
                        :key="option.value"
                        type="button"
                        class="rounded-2xl border border-border/70 bg-background p-4 text-left transition hover:border-primary/40 hover:bg-accent"
                        :class="form.sidebar_brand_display === option.value ? 'border-primary bg-primary/5 shadow-sm ring-1 ring-primary/20' : ''"
                        @click="form.sidebar_brand_display = option.value as 'logo_only' | 'text_only' | 'logo_and_text'"
                    >
                        <div class="flex items-center justify-between gap-3">
                            <p class="font-semibold">{{ option.label }}</p>
                            <Badge v-if="form.sidebar_brand_display === option.value" variant="secondary">Active</Badge>
                        </div>
                        <p class="mt-2 text-sm leading-6 text-muted-foreground">{{ option.description }}</p>
                    </button>
                    <InputError class="md:col-span-3" :message="form.errors.sidebar_brand_display" />
                </CardContent>
            </Card>

            <Card class="border-border/70">
                <CardHeader class="space-y-2">
                    <CardTitle class="text-lg">Layout</CardTitle>
                    <p class="text-sm text-muted-foreground">Control spacing and rounding across the app shell and cards.</p>
                </CardHeader>
                <CardContent class="grid gap-4 md:grid-cols-2">
                    <div class="space-y-2">
                        <Label for="layout_density">Layout density</Label>
                        <select
                            id="layout_density"
                            v-model="form.layout_density"
                            name="layout_density"
                            class="h-11 w-full rounded-xl border border-input bg-background px-3 py-1 text-sm shadow-xs"
                        >
                            <option
                                v-for="option in layoutDensityOptions"
                                :key="option.value"
                                :value="option.value"
                            >
                                {{ option.label }}
                            </option>
                        </select>
                        <p class="text-xs text-muted-foreground">
                            {{ layoutDensityOptions.find((option) => option.value === form.layout_density)?.description }}
                        </p>
                        <InputError :message="form.errors.layout_density" />
                    </div>

                    <div class="space-y-2">
                        <Label for="radius">Radius</Label>
                        <Input
                            id="radius"
                            v-model.number="form.radius"
                            name="radius"
                            type="number"
                            min="0"
                            max="64"
                        />
                        <p class="text-xs text-muted-foreground">Used by cards, inputs, buttons, and other rounded UI pieces.</p>
                        <InputError :message="form.errors.radius" />
                    </div>
                </CardContent>
            </Card>

            <Card class="border-border/70 xl:col-span-2">
                <CardHeader class="space-y-2">
                    <CardTitle class="text-lg">Brand assets</CardTitle>
                    <p class="text-sm text-muted-foreground">Upload light, dark, collapsed, and favicon assets with live previews.</p>
                </CardHeader>
                <CardContent class="grid gap-4 lg:grid-cols-2">
                    <div class="space-y-3 rounded-2xl border border-border/70 bg-muted/20 p-5">
                        <div class="space-y-1">
                            <Label for="logo_light">Light logo upload</Label>
                            <p class="text-xs text-muted-foreground">Used on light surfaces.</p>
                        </div>
                        <div class="grid gap-3 sm:grid-cols-[7rem_minmax(0,1fr)] sm:items-start">
                            <div class="flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl border border-border/70 bg-background">
                                <img v-if="previewCustomization.logo_light_url" :src="previewCustomization.logo_light_url" alt="Light logo preview" class="h-full w-full object-contain" />
                                <span v-else class="text-xs text-muted-foreground">None</span>
                            </div>
                            <div class="space-y-2">
                                <Input :key="fileInputKeys.logo_light" id="logo_light" type="file" accept="image/*" name="logo_light" @change="updateUploadedFile($event, 'logo_light')" />
                                <Button v-if="form.logo_light" type="button" variant="ghost" size="sm" class="h-9 px-3" @click="clearUploadedFile('logo_light')">Remove</Button>
                            </div>
                        </div>
                        <InputError :message="form.errors.logo_light" />
                    </div>

                    <div class="space-y-3 rounded-2xl border border-border/70 bg-muted/20 p-5">
                        <div class="space-y-1">
                            <Label for="logo_dark">Dark logo upload</Label>
                            <p class="text-xs text-muted-foreground">Used on dark surfaces.</p>
                        </div>
                        <div class="grid gap-3 sm:grid-cols-[7rem_minmax(0,1fr)] sm:items-start">
                            <div class="flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl border border-border/70 bg-background">
                                <img v-if="previewCustomization.logo_dark_url" :src="previewCustomization.logo_dark_url" alt="Dark logo preview" class="h-full w-full object-contain" />
                                <span v-else class="text-xs text-muted-foreground">None</span>
                            </div>
                            <div class="space-y-2">
                                <Input :key="fileInputKeys.logo_dark" id="logo_dark" type="file" accept="image/*" name="logo_dark" @change="updateUploadedFile($event, 'logo_dark')" />
                                <Button v-if="form.logo_dark" type="button" variant="ghost" size="sm" class="h-9 px-3" @click="clearUploadedFile('logo_dark')">Remove</Button>
                            </div>
                        </div>
                        <InputError :message="form.errors.logo_dark" />
                    </div>

                    <div class="space-y-3 rounded-2xl border border-border/70 bg-muted/20 p-5">
                        <div class="space-y-1">
                            <Label for="logo_collapsed">Collapsed logo upload</Label>
                            <p class="text-xs text-muted-foreground">Shown in icon-only sidebar mode.</p>
                        </div>
                        <div class="grid gap-3 sm:grid-cols-[7rem_minmax(0,1fr)] sm:items-start">
                            <div class="flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl border border-border/70 bg-background">
                                <img v-if="previewCustomization.logo_collapsed_url" :src="previewCustomization.logo_collapsed_url" alt="Collapsed logo preview" class="h-full w-full object-contain" />
                                <span v-else class="text-xs text-muted-foreground">None</span>
                            </div>
                            <div class="space-y-2">
                                <Input :key="fileInputKeys.logo_collapsed" id="logo_collapsed" type="file" accept="image/*" name="logo_collapsed" @change="updateUploadedFile($event, 'logo_collapsed')" />
                                <Button v-if="form.logo_collapsed" type="button" variant="ghost" size="sm" class="h-9 px-3" @click="clearUploadedFile('logo_collapsed')">Remove</Button>
                            </div>
                        </div>
                        <InputError :message="form.errors.logo_collapsed" />
                    </div>

                    <div class="space-y-3 rounded-2xl border border-border/70 bg-muted/20 p-5">
                        <div class="space-y-1">
                            <Label for="favicon">Favicon upload</Label>
                            <p class="text-xs text-muted-foreground">Updates the browser tab icon.</p>
                        </div>
                        <div class="grid gap-3 sm:grid-cols-[7rem_minmax(0,1fr)] sm:items-start">
                            <div class="flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl border border-border/70 bg-background">
                                <img v-if="previewCustomization.favicon_url" :src="previewCustomization.favicon_url" alt="Favicon preview" class="h-8 w-8 object-contain" />
                                <span v-else class="text-xs text-muted-foreground">None</span>
                            </div>
                            <div class="space-y-2">
                                <Input :key="fileInputKeys.favicon" id="favicon" type="file" accept="image/*" name="favicon" @change="updateUploadedFile($event, 'favicon')" />
                                <Button v-if="form.favicon" type="button" variant="ghost" size="sm" class="h-9 px-3" @click="clearUploadedFile('favicon')">Remove</Button>
                            </div>
                        </div>
                        <InputError :message="form.errors.favicon" />
                    </div>
                </CardContent>
            </Card>

            <Card class="border-border/70 xl:col-span-2">
                <CardHeader class="space-y-2">
                    <CardTitle class="text-lg">Theme presets</CardTitle>
                    <p class="text-sm text-muted-foreground">Pick a starting point, then fine tune the colors below.</p>
                </CardHeader>
                <CardContent class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    <button
                        v-for="preset in themePresets"
                        :key="preset.key"
                        type="button"
                        class="flex min-h-[16rem] flex-col rounded-3xl border border-border/70 bg-background p-5 text-left transition duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-sm"
                        :class="form.theme_preset === preset.key ? 'border-primary bg-primary/5 shadow-sm ring-1 ring-primary/20' : ''"
                        @click="applyPreset(preset.key)"
                    >
                        <div class="flex items-start justify-between gap-3">
                            <div class="space-y-1">
                                <p class="text-sm font-semibold text-foreground">{{ preset.label }}</p>
                                <p class="text-sm leading-6 text-muted-foreground">{{ preset.description }}</p>
                            </div>
                            <Badge v-if="form.theme_preset === preset.key" variant="secondary">Selected</Badge>
                        </div>

                        <div class="mt-4 grid grid-cols-4 gap-2">
                            <div class="h-10 rounded-xl border border-border/70" :style="swatchStyle(preset.light.primary)" />
                            <div class="h-10 rounded-xl border border-border/70" :style="swatchStyle(preset.light.secondary)" />
                            <div class="h-10 rounded-xl border border-border/70" :style="swatchStyle(preset.light.accent)" />
                            <div class="h-10 rounded-xl border border-border/70" :style="swatchStyle(preset.light.background)" />
                        </div>

                        <div class="mt-4 grid gap-3 rounded-2xl border border-border/70 bg-muted/20 p-4">
                            <div class="flex items-center justify-between gap-3">
                                <span class="text-xs uppercase tracking-[0.18em] text-muted-foreground">Radius</span>
                                <span class="rounded-full bg-background px-2.5 py-1 text-xs font-medium text-foreground">{{ preset.radius }}px</span>
                            </div>
                            <div class="flex items-center gap-2">
                                <span class="h-2.5 flex-1 rounded-full" :style="swatchStyle(preset.light.primary)" />
                                <span class="h-2.5 flex-1 rounded-full" :style="swatchStyle(preset.light.secondary)" />
                                <span class="h-2.5 flex-1 rounded-full" :style="swatchStyle(preset.light.accent)" />
                            </div>
                        </div>
                    </button>
                    <InputError class="sm:col-span-2 xl:col-span-3" :message="form.errors.theme_preset" />
                </CardContent>
            </Card>

            <Card class="border-border/70 xl:col-span-2">
                <CardHeader class="space-y-2">
                    <CardTitle class="text-lg">Main color controls</CardTitle>
                    <p class="text-sm text-muted-foreground">
                        Adjust the most visible colors used in the app shell and major surfaces.
                    </p>
                </CardHeader>

                <CardContent class="space-y-6">
                    <div class="grid gap-6 lg:grid-cols-2">
                        <div class="space-y-4">
                            <h3 class="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                                Light mode
                            </h3>

                            <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                                <ColorPicker
                                    v-for="token in mainThemeTokens"
                                    :key="`light-${token.key}`"
                                    :id="`light-${token.key}`"
                                    :label="token.label"
                                    v-model="form.theme_tokens.light[token.key]"
                                />
                            </div>
                        </div>

                        <div class="space-y-4 border-t border-border pt-6 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
                            <h3 class="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                                Dark mode
                            </h3>

                            <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                                <ColorPicker
                                    v-for="token in mainThemeTokens"
                                    :key="`dark-${token.key}`"
                                    :id="`dark-${token.key}`"
                                    :label="token.label"
                                    v-model="form.theme_tokens.dark[token.key]"
                                />
                            </div>
                        </div>
                    </div>
                </CardContent>
            </Card>

            <Card class="border-border/70 xl:col-span-2">
                <CardContent class="py-6">
                    <Collapsible v-model:open="advancedTokensOpen">
                        <div class="flex flex-wrap items-center justify-between gap-3">
                            <div class="space-y-1">
                                <CardTitle class="text-lg">Advanced theme tokens</CardTitle>
                                <p class="text-sm text-muted-foreground">Optional fine tuning for the rest of the interface surfaces and states.</p>
                            </div>
                            <CollapsibleTrigger as-child>
                                <Button type="button" variant="outline" class="gap-2">
                                    <span>{{ advancedTokensOpen ? 'Hide advanced tokens' : 'Show advanced tokens' }}</span>
                                    <ChevronDown class="size-4 transition-transform" :class="advancedTokensOpen ? 'rotate-180' : ''" />
                                </Button>
                            </CollapsibleTrigger>
                        </div>

                        <CollapsibleContent class="mt-6 space-y-6">
                            <div class="grid gap-6 lg:grid-cols-2">
                                <div class="space-y-4">
                                    <h3 class="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                                        Light mode
                                    </h3>

                                    <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                                        <ColorPicker
                                            v-for="token in advancedTokenKeys"
                                            :key="`light-advanced-${token}`"
                                            :id="`light-advanced-${token}`"
                                            :label="formatTokenLabel(token)"
                                            v-model="form.theme_tokens.light[token]"
                                        />
                                    </div>
                                </div>

                                <div class="space-y-4 border-t border-border pt-6 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
                                    <h3 class="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                                        Dark mode
                                    </h3>

                                    <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                                        <ColorPicker
                                            v-for="token in advancedTokenKeys"
                                            :key="`dark-advanced-${token}`"
                                            :id="`dark-advanced-${token}`"
                                            :label="formatTokenLabel(token)"
                                            v-model="form.theme_tokens.dark[token]"
                                        />
                                    </div>
                                </div>
                            </div>
                        </CollapsibleContent>
                    </Collapsible>
                </CardContent>
            </Card>
        </div>

        <Card class="border-border/70">
            <CardContent class="flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
                <div class="space-y-1">
                    <p class="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">Customization</p>
                    <p class="text-sm text-muted-foreground">
                        Update branding, theme presets, tokens, and layout settings.
                        <br>
                        The app reflects changes live before you save them.
                    </p>
                </div>

                <div class="flex flex-wrap gap-3">
                    <Button type="button" variant="secondary" :disabled="form.processing" @click="discardChanges">
                        Discard changes
                    </Button>
                    <Button type="button" variant="ghost" :disabled="form.processing" @click="resetToDefaults">
                        Reset to default
                    </Button>
                    <Button type="submit" :disabled="form.processing">
                        {{ form.processing ? 'Saving...' : 'Save customization' }}
                    </Button>
                </div>
            </CardContent>
        </Card>
    </form>
</template>
