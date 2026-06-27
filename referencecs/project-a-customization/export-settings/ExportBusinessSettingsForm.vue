<script setup lang="ts">
import { router, useForm } from '@inertiajs/vue3';
import { Save, SwatchBook, Undo2 } from 'lucide-vue-next';
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import FileUploader from '@/components/FileUploader.vue';
import InputError from '@/components/InputError.vue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAppUrl } from '@/composables/useAppUrl';

type OptionalExtraSetting = {
    field: string;
    label: string;
    type: string;
    unit_label: string | null;
    editor_keys: string[];
    price: number;
};

type ExportSettingPayload = {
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

const { appPath } = useAppUrl();
const allowNavigation = ref(false);
const localQuoteLogoUrl = ref<string | null>(null);

const form = useForm({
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
const optionalExtras = computed(() => props.exportSetting.optional_extras);

watch(() => form.quote_logo, (file) => {
    if (localQuoteLogoUrl.value) {
        URL.revokeObjectURL(localQuoteLogoUrl.value);
        localQuoteLogoUrl.value = null;
    }

    if (file instanceof File) {
        form.remove_quote_logo = false;
        localQuoteLogoUrl.value = URL.createObjectURL(file);
    }
});

const quoteLogoPreviewUrl = computed(() =>
    form.remove_quote_logo ? null : (localQuoteLogoUrl.value || props.exportSetting.quote_logo_url),
);

const getOptionalExtraValue = (field: string) => Number(form[field as keyof typeof form] || 0);
const getFieldError = (field: string) => form.errors[field as keyof typeof form.errors];
const updateOptionalExtraValue = (field: string, value: string | number) => {
    form[field as keyof typeof form] = Number(value || 0) as never;
};

const beforeUnloadHandler = (event: BeforeUnloadEvent) => {
    if (!form.isDirty || allowNavigation.value) {
        return;
    }

    event.preventDefault();
    event.returnValue = '';
};

if (typeof window !== 'undefined') {
    window.addEventListener('beforeunload', beforeUnloadHandler);

    router.on('before', (event) => {
        if (!form.isDirty || allowNavigation.value) {
            return;
        }

        if (!window.confirm('You have unsaved export settings changes. Leave this page and discard them?')) {
            event.preventDefault();
        }
    });
}

const resetForm = () => {
    allowNavigation.value = true;
    form.defaults();
    form.reset();
    form.clearErrors();
    window.setTimeout(() => {
        allowNavigation.value = false;
    }, 50);
};

const submit = () => {
    allowNavigation.value = true;
    form.transform((data) => ({ ...data, _method: 'put' })).post(appPath('/export-settings'), {
        forceFormData: true,
        preserveScroll: true,
        onFinish: () => {
            allowNavigation.value = false;
        },
    });
};

onBeforeUnmount(() => {
    if (localQuoteLogoUrl.value) {
        URL.revokeObjectURL(localQuoteLogoUrl.value);
    }

    if (typeof window !== 'undefined') {
        window.removeEventListener('beforeunload', beforeUnloadHandler);
    }
});
</script>

<template>
    <form class="space-y-6" @submit.prevent="submit">
        <section class="customization-card">
            <div class="space-y-2">
                <p class="customization-section-label">Export settings</p>
                <h1 class="text-2xl font-semibold text-foreground">Quotation output and pricing controls</h1>
                <p class="text-sm leading-6 text-muted-foreground">
                    This is the original target settings workflow for quotation documents, watermark behavior, and optional extra pricing.
                </p>
            </div>
        </section>

        <div class="sticky top-4 z-20">
            <div class="rounded-[1.5rem] border border-border/80 bg-background/95 p-4 shadow-lg backdrop-blur">
                <div class="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    <p class="text-sm text-muted-foreground">
                        These settings affect quotation output and editor-side pricing. They do not replace workspace customization.
                    </p>
                    <div class="flex flex-wrap gap-3">
                        <Button type="button" variant="secondary" @click="resetForm" :disabled="form.processing || !form.isDirty">
                            <Undo2 class="mr-2 size-4" />
                            Discard changes
                        </Button>
                        <Button type="submit" :disabled="form.processing || !form.isDirty">
                            <Save class="mr-2 size-4" />
                            Save settings
                        </Button>
                    </div>
                </div>
            </div>
        </div>

        <section class="customization-card space-y-6">
            <div class="space-y-2">
                <p class="customization-section-label">Document branding</p>
                <h2 class="text-xl font-semibold text-foreground">Quotation title, logo, and footer</h2>
            </div>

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
                    help-text="Shown in quotation output and related previews."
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
        </section>

        <section class="customization-card space-y-6">
            <div class="space-y-2">
                <p class="customization-section-label">Watermark controls</p>
                <h2 class="text-xl font-semibold text-foreground">Manage watermark behavior</h2>
            </div>

            <div class="grid gap-3 md:grid-cols-3">
                <label class="customization-toggle-card">
                    <input v-model="form.watermark_enabled" type="checkbox" class="size-4 rounded border-border" />
                    <span><span class="block text-sm font-semibold text-foreground">Enable watermarks</span></span>
                </label>
                <label class="customization-toggle-card">
                    <input v-model="form.watermark_text_enabled" type="checkbox" class="size-4 rounded border-border" />
                    <span><span class="block text-sm font-semibold text-foreground">Text watermark</span></span>
                </label>
                <label class="customization-toggle-card">
                    <input v-model="form.watermark_logo_enabled" type="checkbox" class="size-4 rounded border-border" />
                    <span><span class="block text-sm font-semibold text-foreground">Logo watermark</span></span>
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
                    <span><span class="block text-sm font-semibold text-foreground">Show in editor</span></span>
                </label>
                <label class="customization-toggle-card">
                    <input v-model="form.watermark_include_in_exports" type="checkbox" class="size-4 rounded border-border" />
                    <span><span class="block text-sm font-semibold text-foreground">Show in exports</span></span>
                </label>
            </div>
        </section>

        <section class="customization-card space-y-6">
            <div class="space-y-2">
                <div class="flex items-center gap-2">
                    <SwatchBook class="size-4 text-primary" />
                    <p class="customization-section-label">Optional extras pricing</p>
                </div>
                <h2 class="text-xl font-semibold text-foreground">Manage fixed pricing used in quotations</h2>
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
        </section>
    </form>
</template>
