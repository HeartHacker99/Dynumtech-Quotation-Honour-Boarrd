<script setup lang="ts">
import { router, useForm } from '@inertiajs/vue3';
import {
    Check,
    Languages,
    LayoutPanelTop,
    Save,
    Sparkles,
    SwatchBook,
    Undo2,
} from 'lucide-vue-next';
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import AppearanceTabs from '@/components/AppearanceTabs.vue';
import FileUploader from '@/components/FileUploader.vue';
import InputError from '@/components/InputError.vue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    buildThemeCssFromTheme,
    clearDraftCustomization,
    setDraftCustomization,
    useAppCustomization,
} from '@/composables/useAppCustomization';
import { useAppUrl } from '@/composables/useAppUrl';
import type {
    CustomizationPreset,
    LayoutMode,
    LayoutModeOption,
    LocaleOption,
    ThemeConfig,
    ThemeMode,
    ThemeTokenKey,
} from '@/types';

type OptionalExtraSetting = {
    field: string;
    label: string;
    type: string;
    unit_label: string | null;
    editor_keys: string[];
    price: number;
};

type ExportSettingPayload = {
    id: number;
    brand_name: string | null;
    app_logo_path: string | null;
    app_logo_url: string | null;
    favicon_path: string | null;
    favicon_url: string | null;
    show_brand_name: boolean;
    layout_mode: LayoutMode;
    layout_modes: Record<LayoutMode, LayoutModeOption>;
    theme_preset: string;
    theme_tokens: ThemeConfig;
    default_theme: ThemeConfig;
    presets: Record<string, CustomizationPreset>;
    language_default: string;
    language_fallback: string;
    languages: Record<string, LocaleOption>;
    quote_title: string;
    quote_subtitle: string | null;
    quote_footer: string | null;
    quote_logo_url: string | null;
    watermark_enabled: boolean;
    watermark_text_enabled: boolean;
    watermark_logo_enabled: boolean;
    watermark_text: string;
    watermark_rows: number;
    watermark_columns: number;
    watermark_opacity: number;
    watermark_rotation: number;
    watermark_font_size: number;
    watermark_include_in_editor: boolean;
    watermark_include_in_exports: boolean;
    optional_extras: OptionalExtraSetting[];
    dark_oak_finish_price: number;
    pinstripe_vinyl_border_price: number;
    vinyl_dividing_line_price: number;
    full_colour_printed_logo_laminated_price: number;
    single_colour_vinyl_logo_price: number;
    polished_brass_fixings_price: number;
    additional_entries_price: number;
    bespoke_artwork_price: number;
    extra_artwork_hour_price: number;
};

const props = defineProps<{
    exportSetting: ExportSettingPayload;
}>();

const colorFieldGroups: Array<{
    title: string;
    description: string;
    fields: Array<{ key: ThemeTokenKey; label: string }>;
}> = [
    {
        title: 'Core colours',
        description: 'These are the main colours most teams adjust first.',
        fields: [
            { key: 'primary', label: 'Main brand colour' },
            { key: 'secondary', label: 'Soft highlight colour' },
            { key: 'background', label: 'Page background' },
            { key: 'sidebar', label: 'Navigation background' },
        ],
    },
];

const advancedTokenGroups: Array<{
    title: string;
    description: string;
    keys: ThemeTokenKey[];
}> = [
    {
        title: 'Surface colours',
        description: 'Fine tune cards, page backgrounds, and navigation surfaces.',
        keys: ['background', 'surface', 'sidebar', 'topbar'],
    },
    {
        title: 'Text and borders',
        description: 'These control readability and lighter outline treatments.',
        keys: ['text', 'muted_text', 'border', 'ring'],
    },
    {
        title: 'Action colours',
        description: 'These affect buttons, highlights, and softer emphasis states.',
        keys: ['primary', 'secondary', 'accent'],
    },
];

const themeTokenLabels: Record<ThemeTokenKey, string> = {
    primary: 'Primary',
    secondary: 'Secondary',
    accent: 'Accent',
    background: 'Background',
    surface: 'Surface',
    text: 'Text',
    muted_text: 'Muted text',
    border: 'Border',
    ring: 'Focus ring',
    sidebar: 'Sidebar',
    topbar: 'Top bar',
};

const { appPath } = useAppUrl();
const { savedCustomization } = useAppCustomization();

const showAdvancedColours = ref(false);
const showBusinessSettings = ref(false);
const allowNavigation = ref(false);
const localAppLogoUrl = ref<string | null>(null);
const localFaviconUrl = ref<string | null>(null);
const localQuoteLogoUrl = ref<string | null>(null);

const createThemeClone = (theme: ThemeConfig): ThemeConfig => ({
    light: { ...theme.light },
    dark: { ...theme.dark },
});

const createInitialFormState = () => ({
    brand_name: props.exportSetting.brand_name ?? savedCustomization.value.brandName,
    app_logo: null as File | null,
    remove_app_logo: false,
    favicon: null as File | null,
    remove_favicon: false,
    show_brand_name: props.exportSetting.show_brand_name,
    layout_mode: props.exportSetting.layout_mode,
    theme_preset: props.exportSetting.theme_preset,
    theme_tokens: createThemeClone(props.exportSetting.theme_tokens),
    language_default: props.exportSetting.language_default,
    language_fallback: props.exportSetting.language_fallback,
    quote_title: props.exportSetting.quote_title,
    quote_subtitle: props.exportSetting.quote_subtitle ?? '',
    quote_footer: props.exportSetting.quote_footer ?? '',
    quote_logo: null as File | null,
    remove_quote_logo: false,
    watermark_enabled: props.exportSetting.watermark_enabled,
    watermark_text_enabled: props.exportSetting.watermark_text_enabled,
    watermark_logo_enabled: props.exportSetting.watermark_logo_enabled,
    watermark_text: props.exportSetting.watermark_text,
    watermark_rows: props.exportSetting.watermark_rows,
    watermark_columns: props.exportSetting.watermark_columns,
    watermark_opacity: props.exportSetting.watermark_opacity,
    watermark_rotation: props.exportSetting.watermark_rotation,
    watermark_font_size: props.exportSetting.watermark_font_size,
    watermark_include_in_editor: props.exportSetting.watermark_include_in_editor,
    watermark_include_in_exports: props.exportSetting.watermark_include_in_exports,
    dark_oak_finish_price: props.exportSetting.dark_oak_finish_price,
    pinstripe_vinyl_border_price: props.exportSetting.pinstripe_vinyl_border_price,
    vinyl_dividing_line_price: props.exportSetting.vinyl_dividing_line_price,
    full_colour_printed_logo_laminated_price: props.exportSetting.full_colour_printed_logo_laminated_price,
    single_colour_vinyl_logo_price: props.exportSetting.single_colour_vinyl_logo_price,
    polished_brass_fixings_price: props.exportSetting.polished_brass_fixings_price,
    additional_entries_price: props.exportSetting.additional_entries_price,
    bespoke_artwork_price: props.exportSetting.bespoke_artwork_price,
    extra_artwork_hour_price: props.exportSetting.extra_artwork_hour_price,
});

const form = useForm(createInitialFormState());

const revokeObjectUrl = (value: string | null) => {
    if (value) {
        URL.revokeObjectURL(value);
    }
};

const syncObjectPreview = (incoming: File | null, localRef: typeof localAppLogoUrl, onSelect?: () => void) => {
    revokeObjectUrl(localRef.value);
    localRef.value = null;

    if (incoming instanceof File) {
        onSelect?.();
        localRef.value = URL.createObjectURL(incoming);
    }
};

watch(() => form.app_logo, (file) => syncObjectPreview(file, localAppLogoUrl, () => {
    form.remove_app_logo = false;
}));
watch(() => form.favicon, (file) => syncObjectPreview(file, localFaviconUrl, () => {
    form.remove_favicon = false;
}));
watch(() => form.quote_logo, (file) => syncObjectPreview(file, localQuoteLogoUrl, () => {
    form.remove_quote_logo = false;
}));

const appLogoPreviewUrl = computed(() =>
    form.remove_app_logo ? null : (localAppLogoUrl.value || props.exportSetting.app_logo_url),
);
const faviconPreviewUrl = computed(() =>
    form.remove_favicon ? null : (localFaviconUrl.value || props.exportSetting.favicon_url),
);
const quoteLogoPreviewUrl = computed(() =>
    form.remove_quote_logo ? null : (localQuoteLogoUrl.value || props.exportSetting.quote_logo_url),
);
const presets = computed(() => Object.entries(props.exportSetting.presets));
const layoutModes = computed(() => Object.entries(props.exportSetting.layout_modes) as Array<[LayoutMode, LayoutModeOption]>);
const languages = computed(() => Object.entries(props.exportSetting.languages));
const optionalExtras = computed(() => props.exportSetting.optional_extras);
const hasUnsavedChanges = computed(() => form.isDirty);
const previewBrandName = computed(() => form.brand_name.trim() || 'Dynumtech');
const previewLanguage = computed(() => props.exportSetting.languages[form.language_default] ?? props.exportSetting.languages.en);
const fallbackLanguage = computed(() => props.exportSetting.languages[form.language_fallback] ?? props.exportSetting.languages.en);
const currentLayout = computed(() => props.exportSetting.layout_modes[form.layout_mode]);

const getOptionalExtraValue = (field: string) => Number(form[field as keyof typeof form] || 0);
const getFieldError = (field: string) => form.errors[field as keyof typeof form.errors];
const updateOptionalExtraValue = (field: string, value: string | number) => {
    form[field as keyof typeof form] = Number(value || 0) as never;
};

const buildDraftCustomization = () => ({
    ...savedCustomization.value,
    brandName: previewBrandName.value,
    logoUrl: appLogoPreviewUrl.value,
    faviconUrl: faviconPreviewUrl.value,
    showBrandName: form.show_brand_name,
    layoutMode: form.layout_mode,
    themePreset: form.theme_preset,
    theme: createThemeClone(form.theme_tokens),
    themeCss: buildThemeCssFromTheme(form.theme_tokens),
    themeColor: form.theme_tokens.light.primary,
    language: {
        current: form.language_default,
        default: form.language_default,
        fallback: form.language_fallback,
        available: props.exportSetting.languages,
        isRtl: Boolean(props.exportSetting.languages[form.language_default]?.rtl),
    },
});

watch(
    [
        () => form.brand_name,
        () => form.remove_app_logo,
        () => form.remove_favicon,
        () => form.show_brand_name,
        () => form.layout_mode,
        () => form.theme_preset,
        () => form.language_default,
        () => form.language_fallback,
        appLogoPreviewUrl,
        faviconPreviewUrl,
        () => form.theme_tokens,
        hasUnsavedChanges,
    ],
    () => {
        if (!hasUnsavedChanges.value) {
            clearDraftCustomization(savedCustomization.value);
            return;
        }

        setDraftCustomization(buildDraftCustomization());
    },
    { deep: true, immediate: true },
);

const beforeUnloadHandler = (event: BeforeUnloadEvent) => {
    if (!hasUnsavedChanges.value || allowNavigation.value) {
        return;
    }

    event.preventDefault();
    event.returnValue = '';
};

if (typeof window !== 'undefined') {
    window.addEventListener('beforeunload', beforeUnloadHandler);

    router.on('before', (event) => {
        if (!hasUnsavedChanges.value || allowNavigation.value) {
            return;
        }

        if (!window.confirm('You have unsaved customization changes. Leave this page and discard them?')) {
            event.preventDefault();
        }
    });
}

const applyPreset = (presetKey: string) => {
    const preset = props.exportSetting.presets[presetKey];

    if (!preset) {
        return;
    }

    form.theme_preset = presetKey;
    form.theme_tokens = {
        light: { ...props.exportSetting.default_theme.light, ...(preset.tokens.light ?? {}) },
        dark: { ...props.exportSetting.default_theme.dark, ...(preset.tokens.dark ?? {}) },
    };
};

const discardChanges = () => {
    allowNavigation.value = true;
    form.defaults(createInitialFormState());
    form.reset();
    form.clearErrors();
    showAdvancedColours.value = false;
    clearDraftCustomization(savedCustomization.value);

    window.setTimeout(() => {
        allowNavigation.value = false;
    }, 50);
};

const submit = () => {
    allowNavigation.value = true;

    form.transform((data) => ({ ...data, _method: 'patch' })).post(appPath('/settings/customization'), {
        forceFormData: true,
        preserveScroll: true,
        onSuccess: () => clearDraftCustomization(),
        onFinish: () => {
            allowNavigation.value = false;
        },
    });
};

onBeforeUnmount(() => {
    revokeObjectUrl(localAppLogoUrl.value);
    revokeObjectUrl(localFaviconUrl.value);
    revokeObjectUrl(localQuoteLogoUrl.value);

    if (typeof window !== 'undefined') {
        window.removeEventListener('beforeunload', beforeUnloadHandler);
    }
});
</script>

<template>
    <form class="space-y-6 pb-14" @submit.prevent="submit">
        <section class="customization-page-shell rounded-[1.8rem] border border-border/70 bg-card/95 p-5 shadow-sm md:p-6">
            <div class="flex flex-col gap-5 xl:flex-row xl:items-start xl:justify-between">
                <div class="space-y-3">
                    <div class="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.28em] text-muted-foreground">
                        <Sparkles class="size-4 text-primary" />
                        Customization settings
                    </div>
                    <div class="space-y-2">
                        <h1 class="text-2xl font-semibold tracking-[-0.02em] text-foreground md:text-[2rem]">
                            Settings-style branding and workspace controls
                        </h1>
                        <p class="max-w-3xl text-sm leading-6 text-muted-foreground">
                            Update branding, theme, layout, and language in one place. Changes preview across the real app immediately, but they only become permanent when you save.
                        </p>
                    </div>
                </div>

                <div class="flex flex-col gap-3 xl:items-end">
                    <div class="rounded-2xl border border-border/70 bg-background/80 p-2">
                        <AppearanceTabs />
                    </div>
                    <div class="flex items-center gap-2 rounded-full border border-border/70 bg-background/80 px-3 py-2 text-sm text-muted-foreground">
                        <Languages class="size-4 text-primary" />
                        <span>{{ previewLanguage?.label ?? 'English' }}</span>
                        <span class="text-border">/</span>
                        <span>{{ fallbackLanguage?.label ?? 'English' }}</span>
                    </div>
                </div>
            </div>

            <div class="mt-6 rounded-[1.35rem] border border-border/70 bg-background/70 p-4">
                <div class="flex items-start gap-3">
                    <div class="rounded-xl bg-primary/10 p-2 text-primary">
                        <Check class="size-4" />
                    </div>
                    <div class="space-y-1">
                        <div class="text-sm font-semibold text-foreground">Customization is part of Settings</div>
                        <div class="text-sm leading-6 text-muted-foreground">
                            Use the settings navigation above this page to move between profile, security, appearance, and workspace customization without leaving the shared settings flow.
                        </div>
                    </div>
                </div>
            </div>
        </section>

        <div class="sticky top-4 z-20">
            <div class="rounded-[1.5rem] border border-border/80 bg-background/95 p-4 shadow-lg backdrop-blur">
                <div class="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    <div class="space-y-1">
                        <div class="flex items-center gap-2">
                            <span
                                class="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold"
                                :class="hasUnsavedChanges ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'"
                            >
                                {{ hasUnsavedChanges ? 'Unsaved live preview' : 'Saved version active' }}
                            </span>
                        </div>
                        <p class="text-sm text-muted-foreground">
                            {{ hasUnsavedChanges
                                ? 'You are previewing temporary customization changes across the app. Refreshing or leaving without saving restores the saved version.'
                                : 'The live app is showing the saved customization. Make changes below to preview them safely before saving.' }}
                        </p>
                    </div>

                    <div class="flex flex-wrap gap-3">
                        <Button type="button" variant="secondary" @click="discardChanges" :disabled="form.processing || !hasUnsavedChanges">
                            <Undo2 class="mr-2 size-4" />
                            Discard changes
                        </Button>
                        <Button type="submit" :disabled="form.processing || !hasUnsavedChanges">
                            <Save class="mr-2 size-4" />
                            Save customization
                        </Button>
                    </div>
                </div>
            </div>
        </div>

        <div class="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
            <div class="space-y-6">
                <section class="customization-card">
                    <div class="space-y-2">
                        <p class="customization-section-label">Workspace branding</p>
                        <h2 class="text-xl font-semibold text-foreground">Choose the overall look before saving</h2>
                        <p class="text-sm leading-6 text-muted-foreground">
                            A simple order works best: pick a preset, confirm the brand name and logo, then open the advanced colour tools only if you need a finer adjustment.
                        </p>
                    </div>

                    <div class="grid gap-3 md:grid-cols-3">
                        <div class="customization-step-card">
                            <div class="text-sm font-semibold text-foreground">1. Adjust your brand</div>
                            <p class="mt-2 text-sm leading-6 text-muted-foreground">Add the saved brand name, logo, and favicon that staff should see around the workspace.</p>
                        </div>
                        <div class="customization-step-card">
                            <div class="text-sm font-semibold text-foreground">2. Pick a visual starting point</div>
                            <p class="mt-2 text-sm leading-6 text-muted-foreground">Preset themes usually get you close enough before any detailed colour changes are needed.</p>
                        </div>
                        <div class="customization-step-card">
                            <div class="text-sm font-semibold text-foreground">3. Check the live app</div>
                            <p class="mt-2 text-sm leading-6 text-muted-foreground">The app itself is the preview surface now, so you can move around confidently before saving.</p>
                        </div>
                    </div>
                </section>

                <section class="customization-card">
                    <div class="space-y-2">
                        <p class="customization-section-label">Branding</p>
                        <h2 class="text-xl font-semibold text-foreground">Brand name, logo, and favicon</h2>
                        <p class="text-sm leading-6 text-muted-foreground">
                            Keep these details easy to recognise for non-technical users. If no logo is uploaded, the workspace falls back to the brand name text.
                        </p>
                    </div>

                    <div class="grid gap-4 md:grid-cols-2">
                        <div class="grid gap-2 md:col-span-2">
                            <Label for="brand_name">Brand name</Label>
                            <Input id="brand_name" v-model="form.brand_name" placeholder="Dynumtech" />
                            <InputError :message="form.errors.brand_name" />
                            <p class="text-sm text-muted-foreground">This is the default text fallback used anywhere the uploaded logo is not available.</p>
                        </div>

                        <label class="customization-toggle-card">
                            <input v-model="form.show_brand_name" type="checkbox" class="size-4 rounded border-border" />
                            <span>
                                <span class="block text-sm font-semibold text-foreground">Show brand text beside the logo</span>
                                <span class="mt-1 block text-sm text-muted-foreground">Useful when the logo mark is small and staff still need the workspace name visible.</span>
                            </span>
                        </label>

                        <div class="customization-preview-card">
                            <div class="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">Saved preview</div>
                            <div class="mt-4 flex items-center gap-3">
                                <img
                                    v-if="appLogoPreviewUrl"
                                    :src="appLogoPreviewUrl"
                                    alt="Workspace logo preview"
                                    class="max-h-10 w-auto max-w-[8rem] object-contain"
                                >
                                <div v-else class="text-lg font-semibold text-foreground">{{ previewBrandName }}</div>
                                <div v-if="form.show_brand_name && appLogoPreviewUrl" class="min-w-0">
                                    <p class="truncate text-sm font-semibold text-foreground">{{ previewBrandName }}</p>
                                    <p class="text-xs text-muted-foreground">Workspace header</p>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="grid gap-4 lg:grid-cols-2">
                        <div class="space-y-3">
                            <FileUploader
                                id="app_logo"
                                label="Brand logo"
                                :model-value="form.app_logo"
                                :preview-url="appLogoPreviewUrl"
                                :error="form.errors.app_logo"
                                help-text="Used in the sidebar, shared logo components, and app header branding."
                                @update:model-value="form.app_logo = $event"
                                @remove="(() => { form.app_logo = null; form.remove_app_logo = true; })()"
                            />
                            <label class="inline-flex items-center gap-2 text-sm text-muted-foreground">
                                <input v-model="form.remove_app_logo" type="checkbox" class="size-4 rounded border-border" />
                                Remove the current workspace logo on next save
                            </label>
                        </div>

                        <div class="space-y-3">
                            <FileUploader
                                id="favicon"
                                label="Browser icon"
                                :model-value="form.favicon"
                                :preview-url="faviconPreviewUrl"
                                :error="form.errors.favicon"
                                help-text="Shown in browser tabs, bookmarks, and saved shortcuts."
                                @update:model-value="form.favicon = $event"
                                @remove="(() => { form.favicon = null; form.remove_favicon = true; })()"
                            />
                            <label class="inline-flex items-center gap-2 text-sm text-muted-foreground">
                                <input v-model="form.remove_favicon" type="checkbox" class="size-4 rounded border-border" />
                                Remove the current browser icon on next save
                            </label>
                        </div>
                    </div>
                </section>

                <section class="customization-card">
                    <div class="space-y-2">
                        <p class="customization-section-label">Theme presets</p>
                        <h2 class="text-xl font-semibold text-foreground">Choose from 9 starting points</h2>
                        <p class="text-sm leading-6 text-muted-foreground">
                            Presets are the safest way to change the look quickly. They update both light and dark tokens together, which keeps the app balanced.
                        </p>
                    </div>

                    <div class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                        <button
                            v-for="[presetKey, preset] in presets"
                            :key="presetKey"
                            type="button"
                            class="preset-card"
                            :class="{ 'preset-card-active': form.theme_preset === presetKey }"
                            @click="applyPreset(presetKey)"
                        >
                            <div class="flex items-center justify-between gap-3">
                                <div class="text-sm font-semibold text-foreground">{{ preset.label }}</div>
                                <span v-if="form.theme_preset === presetKey" class="rounded-full bg-primary/10 px-2 py-1 text-[11px] font-semibold text-primary">
                                    Active
                                </span>
                            </div>
                            <p class="mt-2 text-sm leading-6 text-muted-foreground">{{ preset.description }}</p>
                            <div class="mt-4 grid grid-cols-4 gap-2">
                                <div
                                    v-for="tokenKey in ['primary', 'secondary', 'accent', 'background']"
                                    :key="tokenKey"
                                    class="h-10 rounded-xl border border-border/60"
                                    :style="{ backgroundColor: (preset.tokens.light?.[tokenKey as ThemeTokenKey] ?? props.exportSetting.default_theme.light[tokenKey as ThemeTokenKey]) }"
                                />
                            </div>
                        </button>
                    </div>
                </section>

                <section class="customization-card">
                    <div class="space-y-2">
                        <p class="customization-section-label">Appearance mode</p>
                        <h2 class="text-xl font-semibold text-foreground">Personal light and dark preference</h2>
                        <p class="text-sm leading-6 text-muted-foreground">
                            This control stays available for quick access, but it is shown here too so teams understand that presets include both light and dark theme tokens.
                        </p>
                    </div>

                    <div class="rounded-[1.4rem] border border-border/70 bg-background/70 p-4">
                        <AppearanceTabs />
                    </div>
                </section>

                <section class="customization-card">
                    <div class="space-y-2">
                        <p class="customization-section-label">Colours</p>
                        <h2 class="text-xl font-semibold text-foreground">Adjust the most important colours only</h2>
                        <p class="text-sm leading-6 text-muted-foreground">
                            These are the main colours most teams change. Use advanced fine tuning only when a preset needs extra polish.
                        </p>
                    </div>

                    <div class="space-y-5">
                        <div
                            v-for="group in colorFieldGroups"
                            :key="group.title"
                            class="rounded-[1.35rem] border border-border/70 bg-background/65 p-4"
                        >
                            <div class="space-y-1">
                                <h3 class="text-sm font-semibold text-foreground">{{ group.title }}</h3>
                                <p class="text-sm text-muted-foreground">{{ group.description }}</p>
                            </div>

                            <div class="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                                <div v-for="field in group.fields" :key="field.key" class="space-y-2">
                                    <Label :for="`quick-${field.key}`">{{ field.label }}</Label>
                                    <div class="flex items-center gap-3 rounded-xl border border-border/70 bg-card px-3 py-2">
                                        <input
                                            :id="`quick-${field.key}`"
                                            v-model="form.theme_tokens.light[field.key]"
                                            type="color"
                                            class="h-10 w-12 rounded-md border border-border/70 bg-transparent"
                                        >
                                        <Input v-model="form.theme_tokens.light[field.key]" />
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div class="rounded-[1.35rem] border border-dashed border-border/80 bg-background/55 p-4">
                            <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                <div class="space-y-1">
                                    <h3 class="text-sm font-semibold text-foreground">Advanced colour fine tuning</h3>
                                    <p class="text-sm text-muted-foreground">
                                        Open this only when you need to refine the full light and dark token set after choosing a preset.
                                    </p>
                                </div>
                                <Button type="button" variant="secondary" @click="showAdvancedColours = !showAdvancedColours">
                                    {{ showAdvancedColours ? 'Hide advanced colours' : 'Open advanced colours' }}
                                </Button>
                            </div>

                            <div v-if="showAdvancedColours" class="mt-5 space-y-5">
                                <div
                                    v-for="mode in ['light', 'dark'] as ThemeMode[]"
                                    :key="mode"
                                    class="rounded-[1.25rem] border border-border/70 bg-card/80 p-4"
                                >
                                    <div class="mb-4 flex items-center justify-between gap-3">
                                        <div>
                                            <h4 class="text-sm font-semibold capitalize text-foreground">{{ mode }} mode</h4>
                                            <p class="text-sm text-muted-foreground">Fine tune the complete token set for this mode.</p>
                                        </div>
                                    </div>

                                    <div class="space-y-4">
                                        <div
                                            v-for="group in advancedTokenGroups"
                                            :key="`${mode}-${group.title}`"
                                            class="rounded-xl border border-border/65 bg-background/70 p-4"
                                        >
                                            <div class="space-y-1">
                                                <h5 class="text-sm font-semibold text-foreground">{{ group.title }}</h5>
                                                <p class="text-sm text-muted-foreground">{{ group.description }}</p>
                                            </div>

                                            <div class="mt-4 grid gap-4 md:grid-cols-2">
                                                <div v-for="token in group.keys" :key="`${mode}-${token}`" class="space-y-2">
                                                    <Label :for="`${mode}-${token}`">{{ themeTokenLabels[token] }}</Label>
                                                    <div class="flex items-center gap-3 rounded-xl border border-border/70 bg-card px-3 py-2">
                                                        <input
                                                            :id="`${mode}-${token}`"
                                                            v-model="form.theme_tokens[mode][token]"
                                                            type="color"
                                                            class="h-10 w-12 rounded-md border border-border/70 bg-transparent"
                                                        >
                                                        <Input v-model="form.theme_tokens[mode][token]" />
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                <section class="customization-card">
                    <div class="space-y-2">
                        <p class="customization-section-label">Layout</p>
                        <h2 class="text-xl font-semibold text-foreground">Choose how dense the workspace feels</h2>
                        <p class="text-sm leading-6 text-muted-foreground">
                            This project uses the same main sidebar workflow throughout the app, so layout choices here adjust density rather than inventing a new navigation pattern.
                        </p>
                    </div>

                    <div class="grid gap-4 md:grid-cols-2">
                        <button
                            v-for="[layoutKey, layoutOption] in layoutModes"
                            :key="layoutKey"
                            type="button"
                            class="layout-card"
                            :class="{ 'layout-card-active': form.layout_mode === layoutKey }"
                            @click="form.layout_mode = layoutKey"
                        >
                            <div class="flex items-center justify-between gap-3">
                                <div class="flex items-center gap-3">
                                    <div class="rounded-xl bg-primary/10 p-2 text-primary">
                                        <LayoutPanelTop class="size-4" />
                                    </div>
                                    <div>
                                        <div class="text-sm font-semibold text-foreground">{{ layoutOption.label }}</div>
                                        <div class="text-sm text-muted-foreground">{{ layoutOption.description }}</div>
                                    </div>
                                </div>
                                <span
                                    class="inline-flex size-5 items-center justify-center rounded-full border"
                                    :class="form.layout_mode === layoutKey ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background'"
                                >
                                    <Check v-if="form.layout_mode === layoutKey" class="size-3.5" />
                                </span>
                            </div>
                        </button>
                    </div>
                </section>

                <section class="customization-card">
                    <div class="space-y-2">
                        <p class="customization-section-label">Language</p>
                        <h2 class="text-xl font-semibold text-foreground">Set the primary and fallback workspace language</h2>
                        <p class="text-sm leading-6 text-muted-foreground">
                            These settings are saved as workspace-level language metadata and applied to document language and direction. Choose a reliable fallback so the app always has a safe default.
                        </p>
                    </div>

                    <div class="grid gap-4 md:grid-cols-2">
                        <div class="space-y-2">
                            <Label for="language_default">Primary language</Label>
                            <select id="language_default" v-model="form.language_default" class="brand-select w-full">
                                <option v-for="[localeKey, locale] in languages" :key="localeKey" :value="localeKey">
                                    {{ locale.label }} - {{ locale.native_label }}
                                </option>
                            </select>
                            <InputError :message="form.errors.language_default" />
                        </div>

                        <div class="space-y-2">
                            <Label for="language_fallback">Fallback language</Label>
                            <select id="language_fallback" v-model="form.language_fallback" class="brand-select w-full">
                                <option v-for="[localeKey, locale] in languages" :key="`fallback-${localeKey}`" :value="localeKey">
                                    {{ locale.label }} - {{ locale.native_label }}
                                </option>
                            </select>
                            <InputError :message="form.errors.language_fallback" />
                        </div>
                    </div>

                    <div class="grid gap-4 md:grid-cols-2">
                        <div class="customization-preview-card">
                            <div class="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">Current language setup</div>
                            <div class="mt-3 space-y-2 text-sm text-muted-foreground">
                                <p><span class="font-semibold text-foreground">Primary:</span> {{ previewLanguage?.label }} ({{ previewLanguage?.native_label }})</p>
                                <p><span class="font-semibold text-foreground">Fallback:</span> {{ fallbackLanguage?.label }} ({{ fallbackLanguage?.native_label }})</p>
                                <p><span class="font-semibold text-foreground">Direction:</span> {{ previewLanguage?.rtl ? 'RTL' : 'LTR' }}</p>
                            </div>
                        </div>

                        <div class="customization-preview-card">
                            <div class="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">Guidance</div>
                            <ul class="mt-3 space-y-2 text-sm leading-6 text-muted-foreground">
                                <li>Use the primary language your team expects to see by default.</li>
                                <li>Pick a fallback language your staff can still safely understand.</li>
                                <li>RTL-ready languages switch document direction during preview and after save.</li>
                            </ul>
                        </div>
                    </div>
                </section>

                <section class="customization-card">
                    <div class="space-y-2">
                        <p class="customization-section-label">Additional export settings</p>
                        <h2 class="text-xl font-semibold text-foreground">Keep quotation-specific controls secondary</h2>
                        <p class="text-sm leading-6 text-muted-foreground">
                            These settings still belong to this project, but they should support the customization workflow rather than dominate it.
                        </p>
                    </div>

                    <div class="rounded-[1.35rem] border border-border/70 bg-background/60 p-4">
                        <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div class="space-y-1">
                                <h3 class="text-sm font-semibold text-foreground">Quotation output and pricing</h3>
                                <p class="text-sm text-muted-foreground">Open only when you need to maintain PDF presentation or optional extra pricing.</p>
                            </div>
                            <Button type="button" variant="secondary" @click="showBusinessSettings = !showBusinessSettings">
                                {{ showBusinessSettings ? 'Hide quotation settings' : 'Show quotation settings' }}
                            </Button>
                        </div>

                        <div v-if="showBusinessSettings" class="mt-5 space-y-5">
                            <div class="grid gap-4 md:grid-cols-2">
                                <div class="grid gap-2">
                                    <Label for="quote_title">Quote title</Label>
                                    <Input id="quote_title" v-model="form.quote_title" />
                                    <InputError :message="form.errors.quote_title" />
                                </div>

                                <div class="grid gap-2">
                                    <Label for="quote_subtitle">Quote subtitle</Label>
                                    <Input id="quote_subtitle" v-model="form.quote_subtitle" />
                                    <InputError :message="form.errors.quote_subtitle" />
                                </div>
                            </div>

                            <div class="space-y-3">
                                <FileUploader
                                    id="quote_logo"
                                    label="Quote document logo"
                                    :model-value="form.quote_logo"
                                    :preview-url="quoteLogoPreviewUrl"
                                    :error="form.errors.quote_logo"
                                    help-text="Used for quotation output only. It does not replace the workspace logo above."
                                    @update:model-value="form.quote_logo = $event"
                                    @remove="(() => { form.quote_logo = null; form.remove_quote_logo = true; })()"
                                />
                                <label class="inline-flex items-center gap-2 text-sm text-muted-foreground">
                                    <input v-model="form.remove_quote_logo" type="checkbox" class="size-4 rounded border-border" />
                                    Remove the current quote document logo on next save
                                </label>
                            </div>

                            <div class="grid gap-2">
                                <Label for="quote_footer">Quote footer</Label>
                                <textarea id="quote_footer" v-model="form.quote_footer" rows="4" class="brand-textarea" />
                                <InputError :message="form.errors.quote_footer" />
                            </div>

                            <div class="grid gap-3 md:grid-cols-3">
                                <label class="customization-toggle-card">
                                    <input v-model="form.watermark_enabled" type="checkbox" class="size-4 rounded border-border" />
                                    <span>
                                        <span class="block text-sm font-semibold text-foreground">Enable watermarks</span>
                                        <span class="mt-1 block text-sm text-muted-foreground">Use the watermark tools below for draft and export protection.</span>
                                    </span>
                                </label>
                                <label class="customization-toggle-card">
                                    <input v-model="form.watermark_text_enabled" type="checkbox" class="size-4 rounded border-border" />
                                    <span>
                                        <span class="block text-sm font-semibold text-foreground">Text watermark</span>
                                        <span class="mt-1 block text-sm text-muted-foreground">Adds the saved watermark text to quotation output.</span>
                                    </span>
                                </label>
                                <label class="customization-toggle-card">
                                    <input v-model="form.watermark_logo_enabled" type="checkbox" class="size-4 rounded border-border" />
                                    <span>
                                        <span class="block text-sm font-semibold text-foreground">Logo watermark</span>
                                        <span class="mt-1 block text-sm text-muted-foreground">Uses the quote logo as part of the watermark pattern.</span>
                                    </span>
                                </label>
                            </div>

                            <div class="grid gap-4 md:grid-cols-2">
                                <div class="grid gap-2 md:col-span-2">
                                    <Label for="watermark_text">Watermark text</Label>
                                    <Input id="watermark_text" v-model="form.watermark_text" />
                                    <InputError :message="form.errors.watermark_text" />
                                </div>

                                <div class="grid gap-2">
                                    <Label for="watermark_rows">Rows</Label>
                                    <Input id="watermark_rows" v-model="form.watermark_rows" type="number" min="1" max="8" />
                                </div>
                                <div class="grid gap-2">
                                    <Label for="watermark_columns">Columns</Label>
                                    <Input id="watermark_columns" v-model="form.watermark_columns" type="number" min="1" max="8" />
                                </div>
                                <div class="grid gap-2">
                                    <Label for="watermark_opacity">Opacity</Label>
                                    <Input id="watermark_opacity" v-model="form.watermark_opacity" type="number" min="0" max="100" />
                                </div>
                                <div class="grid gap-2">
                                    <Label for="watermark_rotation">Rotation</Label>
                                    <Input id="watermark_rotation" v-model="form.watermark_rotation" type="number" min="-90" max="90" />
                                </div>
                                <div class="grid gap-2 md:col-span-2">
                                    <Label for="watermark_font_size">Watermark font size</Label>
                                    <Input id="watermark_font_size" v-model="form.watermark_font_size" type="number" min="12" max="160" />
                                </div>
                            </div>

                            <div class="grid gap-3 md:grid-cols-2">
                                <label class="customization-toggle-card">
                                    <input v-model="form.watermark_include_in_editor" type="checkbox" class="size-4 rounded border-border" />
                                    <span>
                                        <span class="block text-sm font-semibold text-foreground">Show in editor</span>
                                        <span class="mt-1 block text-sm text-muted-foreground">Preview the watermark pattern while preparing designs.</span>
                                    </span>
                                </label>
                                <label class="customization-toggle-card">
                                    <input v-model="form.watermark_include_in_exports" type="checkbox" class="size-4 rounded border-border" />
                                    <span>
                                        <span class="block text-sm font-semibold text-foreground">Show in exports</span>
                                        <span class="mt-1 block text-sm text-muted-foreground">Include the watermark pattern in client-facing output when needed.</span>
                                    </span>
                                </label>
                            </div>

                            <div class="rounded-[1.25rem] border border-border/70 bg-card/80 p-4">
                                <div class="mb-4 flex items-center gap-2">
                                    <SwatchBook class="size-4 text-primary" />
                                    <h3 class="text-sm font-semibold text-foreground">Optional extras pricing</h3>
                                </div>

                                <div class="grid gap-4 md:grid-cols-2">
                                    <div
                                        v-for="extra in optionalExtras"
                                        :key="extra.field"
                                        class="rounded-xl border border-border/65 bg-background/70 p-4"
                                    >
                                        <div class="space-y-1">
                                            <div class="text-sm font-semibold text-foreground">{{ extra.label }}</div>
                                            <div class="text-xs text-muted-foreground">
                                                {{ extra.type === 'quantity' ? `Charged per ${extra.unit_label ?? 'unit'}.` : 'Flat optional extra price.' }}
                                            </div>
                                        </div>
                                        <div class="mt-4 grid gap-2">
                                            <Label :for="extra.field">Price</Label>
                                            <Input
                                                :id="extra.field"
                                                :model-value="String(getOptionalExtraValue(extra.field))"
                                                type="number"
                                                min="0"
                                                step="0.01"
                                                @update:model-value="updateOptionalExtraValue(extra.field, $event)"
                                            />
                                            <InputError :message="getFieldError(extra.field)" />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>
            </div>

            <div class="space-y-6">
                <section class="customization-card customization-sidebar-panel">
                    <div class="space-y-2">
                        <p class="customization-section-label">Live app preview status</p>
                        <h2 class="text-lg font-semibold text-foreground">The app itself is the preview</h2>
                        <p class="text-sm leading-6 text-muted-foreground">
                            Instead of a large local mockup, use the real workspace around you as the preview surface while you edit this page.
                        </p>
                    </div>

                    <div class="space-y-3">
                        <div class="customization-preview-card">
                            <div class="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">Current preview</div>
                            <div class="mt-3 space-y-2 text-sm text-muted-foreground">
                                <p><span class="font-semibold text-foreground">Brand:</span> {{ previewBrandName }}</p>
                                <p><span class="font-semibold text-foreground">Preset:</span> {{ props.exportSetting.presets[form.theme_preset]?.label ?? form.theme_preset }}</p>
                                <p><span class="font-semibold text-foreground">Layout:</span> {{ currentLayout?.label ?? 'Comfortable' }}</p>
                                <p><span class="font-semibold text-foreground">Language:</span> {{ previewLanguage?.label ?? 'English' }}</p>
                            </div>
                        </div>

                        <div class="customization-preview-card">
                            <div class="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">What to check</div>
                            <ul class="mt-3 space-y-2 text-sm leading-6 text-muted-foreground">
                                <li>Move to another page if you want to confirm colours in real navigation, tables, or cards.</li>
                                <li>Refresh only after saving if you want to keep the previewed changes.</li>
                                <li>Use discard when you want to return to the last saved workspace settings immediately.</li>
                            </ul>
                        </div>
                    </div>
                </section>

                <section class="customization-card customization-sidebar-panel">
                    <div class="space-y-2">
                        <p class="customization-section-label">Workspace details</p>
                        <h2 class="text-lg font-semibold text-foreground">Saved summary</h2>
                    </div>

                    <div class="space-y-3">
                        <div class="customization-preview-card">
                            <div class="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">Branding</div>
                            <div class="mt-3 flex items-center gap-3">
                                <img
                                    v-if="appLogoPreviewUrl"
                                    :src="appLogoPreviewUrl"
                                    alt="Brand logo preview"
                                    class="max-h-9 w-auto max-w-[7rem] object-contain"
                                >
                                <div v-else class="text-base font-semibold text-foreground">{{ previewBrandName }}</div>
                                <div class="flex size-10 items-center justify-center overflow-hidden rounded-xl border border-border/70 bg-background">
                                    <img v-if="faviconPreviewUrl" :src="faviconPreviewUrl" alt="Favicon preview" class="size-6 object-contain">
                                    <span v-else class="text-[11px] font-semibold text-muted-foreground">Icon</span>
                                </div>
                            </div>
                        </div>

                        <div class="customization-preview-card">
                            <div class="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">Fine tuning</div>
                            <div class="mt-3 grid gap-3 sm:grid-cols-2">
                                <div class="rounded-xl border border-border/65 bg-background/70 p-3">
                                    <div class="text-xs uppercase tracking-[0.16em] text-muted-foreground">Primary</div>
                                    <div class="mt-2 flex items-center gap-2">
                                        <span class="size-5 rounded-full border border-border/70" :style="{ backgroundColor: form.theme_tokens.light.primary }" />
                                        <span class="text-sm font-medium text-foreground">{{ form.theme_tokens.light.primary }}</span>
                                    </div>
                                </div>
                                <div class="rounded-xl border border-border/65 bg-background/70 p-3">
                                    <div class="text-xs uppercase tracking-[0.16em] text-muted-foreground">Dark primary</div>
                                    <div class="mt-2 flex items-center gap-2">
                                        <span class="size-5 rounded-full border border-border/70" :style="{ backgroundColor: form.theme_tokens.dark.primary }" />
                                        <span class="text-sm font-medium text-foreground">{{ form.theme_tokens.dark.primary }}</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>
            </div>
        </div>
    </form>
</template>
