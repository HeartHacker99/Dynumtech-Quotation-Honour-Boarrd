<script setup lang="ts">
import { useForm } from '@inertiajs/vue3';
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import FileUploader from '@/components/FileUploader.vue';
import InputError from '@/components/InputError.vue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAppUrl } from '@/composables/useAppUrl';
import { update } from '@/routes/export-settings';

type OptionalExtraSetting = {
    field: string;
    label: string;
    type: string;
    unit_label: string | null;
    editor_keys: string[];
    price: number;
    category?: string | null;
    finish_key?: string | null;
};

const props = defineProps<{
    exportSetting: {
        id: number;
        quote_title: string;
        quote_subtitle: string | null;
        pdf_title: string;
        pdf_subtitle: string | null;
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
        included_finish_label?: string;
        mid_oak_finish_price: number;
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
}>();

const { appPath } = useAppUrl();

const activeTab = ref<'quote' | 'extras'>('quote');
const localLogoUrl = ref<string | null>(null);

const form = useForm({
    quote_title: props.exportSetting.quote_title,
    quote_subtitle: props.exportSetting.quote_subtitle ?? '',
    pdf_title: props.exportSetting.pdf_title,
    pdf_subtitle: props.exportSetting.pdf_subtitle ?? '',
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
    watermark_include_in_editor:
        props.exportSetting.watermark_include_in_editor,
    watermark_include_in_exports:
        props.exportSetting.watermark_include_in_exports,
    mid_oak_finish_price: props.exportSetting.mid_oak_finish_price,
    dark_oak_finish_price: props.exportSetting.dark_oak_finish_price,
    pinstripe_vinyl_border_price:
        props.exportSetting.pinstripe_vinyl_border_price,
    vinyl_dividing_line_price: props.exportSetting.vinyl_dividing_line_price,
    full_colour_printed_logo_laminated_price:
        props.exportSetting.full_colour_printed_logo_laminated_price,
    single_colour_vinyl_logo_price:
        props.exportSetting.single_colour_vinyl_logo_price,
    polished_brass_fixings_price:
        props.exportSetting.polished_brass_fixings_price,
    additional_entries_price: props.exportSetting.additional_entries_price,
    bespoke_artwork_price: props.exportSetting.bespoke_artwork_price,
    extra_artwork_hour_price: props.exportSetting.extra_artwork_hour_price,
});

watch(
    () => form.quote_logo,
    (file) => {
        if (localLogoUrl.value) {
            URL.revokeObjectURL(localLogoUrl.value);
            localLogoUrl.value = null;
        }

        if (file instanceof File) {
            form.remove_quote_logo = false;
            localLogoUrl.value = URL.createObjectURL(file);
        }
    },
);

onBeforeUnmount(() => {
    if (localLogoUrl.value) {
        URL.revokeObjectURL(localLogoUrl.value);
    }
});

const previewLogoUrl = computed(() => {
    if (form.remove_quote_logo) {
        return null;
    }

    return localLogoUrl.value || props.exportSetting.quote_logo_url;
});

const watermarkCells = computed(() =>
    Array.from({
        length:
            Math.max(1, Number(form.watermark_rows || 1)) *
            Math.max(1, Number(form.watermark_columns || 1)),
    }),
);

const previewBoardStyle = computed(() => ({
    width: '62%',
    height: '88%',
    left: '50%',
    top: '50%',
    transform: 'translate(-50%, -50%)',
}));

const previewWatermarkGridStyle = computed(() => ({
    gridTemplateColumns: `repeat(${form.watermark_columns}, minmax(0, 1fr))`,
    gridTemplateRows: `repeat(${form.watermark_rows}, minmax(0, 1fr))`,
}));

const previewLogoSizeStyle = computed(() => ({
    maxHeight: `${Math.max(40, Number(form.watermark_font_size) * 1.2)}px`,
    maxWidth: `${Math.max(80, Number(form.watermark_font_size) * 3.2)}px`,
}));

const optionalExtras = computed(() => props.exportSetting.optional_extras);
const standardExtras = computed(() =>
    optionalExtras.value.filter((extra) => extra.category !== 'finish'),
);

const roundMoney = (value: number) =>
    Math.round(Number(value || 0) * 100) / 100;
const formatCurrency = (value: number) => `£${Number(value || 0).toFixed(2)}`;

const optionalExtraPreviewRows = computed(() =>
    optionalExtras.value.map((extra) => ({
        ...extra,
        price: Number(form[extra.field as keyof typeof form] || 0),
    })),
);

const previewBaseTotal = computed(() => 0);
const previewExtrasTotal = computed(() =>
    roundMoney(
        optionalExtraPreviewRows.value.reduce(
            (total, extra) => total + Number(extra.price || 0),
            0,
        ),
    ),
);
const previewDeliveryTotal = computed(() => 95);
const previewGrandTotal = computed(() =>
    roundMoney(
        previewBaseTotal.value +
            previewExtrasTotal.value +
            previewDeliveryTotal.value,
    ),
);

const getFieldError = (field: string) =>
    form.errors[field as keyof typeof form.errors];
const getOptionalExtraValue = (field: string) =>
    Number(form[field as keyof typeof form] || 0);
const updateOptionalExtraValue = (field: string, value: string | number) => {
    form[field as keyof typeof form] = Number(value || 0) as never;
};

const submit = () => {
    form.transform((data) => ({
        ...data,
        _method: 'put',
    })).post(appPath(update().url), {
        forceFormData: true,
        preserveScroll: true,
    });
};
</script>

<template>
    <form
        class="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]"
        @submit.prevent="submit"
    >
        <div class="space-y-6">
            <div class="brand-surface space-y-5 p-6">
                <div class="space-y-2">
                    <div
                        class="text-sm font-medium tracking-[0.24em] text-primary uppercase"
                    >
                        Settings
                    </div>
                    <h2 class="text-2xl font-semibold text-foreground">
                        Quote export and optional extras
                    </h2>
                    <p class="text-sm text-muted-foreground">
                        Control the quote look, watermark options, and optional
                        extras prices in one place.
                    </p>
                </div>

                <div class="space-y-3">
                    <div class="text-sm text-muted-foreground">
                        Choose which export settings section to edit.
                    </div>
                    <div class="brand-tab-strip">
                        <button
                            type="button"
                            class="brand-tab"
                            :class="
                                activeTab === 'quote'
                                    ? 'brand-tab-active'
                                    : 'brand-tab-inactive'
                            "
                            @click="activeTab = 'quote'"
                        >
                            Export & PDF
                        </button>
                        <button
                            type="button"
                            class="brand-tab"
                            :class="
                                activeTab === 'extras'
                                    ? 'brand-tab-active'
                                    : 'brand-tab-inactive'
                            "
                            @click="activeTab = 'extras'"
                        >
                            Optional Extras Pricing
                        </button>
                    </div>
                </div>
            </div>

            <div
                v-if="activeTab === 'quote'"
                class="brand-surface space-y-6 p-6"
            >
                <div class="grid gap-4 md:grid-cols-2">
                    <div class="grid gap-2">
                        <Label for="quote_title">Popup title</Label>
                        <Input id="quote_title" v-model="form.quote_title" />
                        <InputError :message="form.errors.quote_title" />
                    </div>

                    <div class="grid gap-2">
                        <Label for="quote_subtitle">Popup subtitle</Label>
                        <Input
                            id="quote_subtitle"
                            v-model="form.quote_subtitle"
                        />
                        <InputError :message="form.errors.quote_subtitle" />
                    </div>
                </div>

                <div class="grid gap-4 md:grid-cols-2">
                    <div class="grid gap-2">
                        <Label for="pdf_title">PDF title</Label>
                        <Input id="pdf_title" v-model="form.pdf_title" />
                        <InputError :message="form.errors.pdf_title" />
                    </div>

                    <div class="grid gap-2">
                        <Label for="pdf_subtitle">PDF subtitle</Label>
                        <Input id="pdf_subtitle" v-model="form.pdf_subtitle" />
                        <InputError :message="form.errors.pdf_subtitle" />
                    </div>
                </div>

                <div class="grid gap-2">
                    <Label>Quote logo</Label>
                    <FileUploader
                        id="quote_logo"
                        label="Quote logo"
                        :model-value="form.quote_logo"
                        :preview-url="previewLogoUrl"
                        :error="form.errors.quote_logo"
                        help-text="Shown in the client-facing PDF and quotation preview."
                        @update:model-value="form.quote_logo = $event"
                        @remove="
                            (() => {
                                form.quote_logo = null;
                                form.remove_quote_logo = true;
                            })()
                        "
                    />
                </div>

                <div class="grid gap-2">
                    <Label for="quote_footer">Quote footer legal copy</Label>
                    <textarea
                        id="quote_footer"
                        v-model="form.quote_footer"
                        rows="5"
                        class="brand-textarea"
                    />
                    <InputError :message="form.errors.quote_footer" />
                </div>

                <div class="grid gap-4 md:grid-cols-3">
                    <label
                        class="flex items-center justify-between gap-4 rounded-2xl border border-sidebar-border px-4 py-4 text-sm"
                    >
                        <div>
                            <div class="font-medium text-foreground">
                                Enable watermarks
                            </div>
                            <div class="text-xs text-muted-foreground">
                                Turn watermark previews on or off.
                            </div>
                        </div>
                        <div>
                            <input
                                v-model="form.watermark_enabled"
                                type="checkbox"
                                class="peer sr-only"
                            />
                            <span class="brand-switch"></span>
                        </div>
                    </label>
                    <label
                        class="flex items-center justify-between gap-4 rounded-2xl border border-sidebar-border px-4 py-4 text-sm"
                    >
                        <div>
                            <div class="font-medium text-foreground">
                                Text watermark
                            </div>
                            <div class="text-xs text-muted-foreground">
                                Repeat your watermark text across the preview.
                            </div>
                        </div>
                        <div>
                            <input
                                v-model="form.watermark_text_enabled"
                                type="checkbox"
                                class="peer sr-only"
                            />
                            <span class="brand-switch"></span>
                        </div>
                    </label>
                    <label
                        class="flex items-center justify-between gap-4 rounded-2xl border border-sidebar-border px-4 py-4 text-sm"
                    >
                        <div>
                            <div class="font-medium text-foreground">
                                Quote logo watermark
                            </div>
                            <div class="text-xs text-muted-foreground">
                                Use the uploaded logo as part of the watermark.
                            </div>
                        </div>
                        <div>
                            <input
                                v-model="form.watermark_logo_enabled"
                                type="checkbox"
                                class="peer sr-only"
                            />
                            <span class="brand-switch"></span>
                        </div>
                    </label>
                </div>

                <div class="grid gap-2">
                    <Label for="watermark_text">Watermark text</Label>
                    <Input id="watermark_text" v-model="form.watermark_text" />
                    <InputError :message="form.errors.watermark_text" />
                </div>

                <div class="grid gap-4 md:grid-cols-2">
                    <div class="grid gap-2">
                        <div class="flex items-center justify-between text-sm">
                            <Label for="watermark_rows">Rows</Label>
                            <span class="text-muted-foreground">{{
                                form.watermark_rows
                            }}</span>
                        </div>
                        <input
                            id="watermark_rows"
                            v-model="form.watermark_rows"
                            type="range"
                            min="1"
                            max="8"
                            class="brand-range"
                        />
                        <InputError :message="form.errors.watermark_rows" />
                    </div>

                    <div class="grid gap-2">
                        <div class="flex items-center justify-between text-sm">
                            <Label for="watermark_columns">Columns</Label>
                            <span class="text-muted-foreground">{{
                                form.watermark_columns
                            }}</span>
                        </div>
                        <input
                            id="watermark_columns"
                            v-model="form.watermark_columns"
                            type="range"
                            min="1"
                            max="8"
                            class="brand-range"
                        />
                        <InputError :message="form.errors.watermark_columns" />
                    </div>

                    <div class="grid gap-2">
                        <div class="flex items-center justify-between text-sm">
                            <Label for="watermark_opacity">Opacity</Label>
                            <span class="text-muted-foreground"
                                >{{ form.watermark_opacity }}%</span
                            >
                        </div>
                        <input
                            id="watermark_opacity"
                            v-model="form.watermark_opacity"
                            type="range"
                            min="0"
                            max="100"
                            class="brand-range"
                        />
                        <InputError :message="form.errors.watermark_opacity" />
                    </div>

                    <div class="grid gap-2">
                        <div class="flex items-center justify-between text-sm">
                            <Label for="watermark_rotation">Rotation</Label>
                            <span class="text-muted-foreground"
                                >{{ form.watermark_rotation }}°</span
                            >
                        </div>
                        <input
                            id="watermark_rotation"
                            v-model="form.watermark_rotation"
                            type="range"
                            min="-90"
                            max="90"
                            class="brand-range"
                        />
                        <InputError :message="form.errors.watermark_rotation" />
                    </div>

                    <div class="grid gap-2 md:col-span-2">
                        <div class="flex items-center justify-between text-sm">
                            <Label for="watermark_font_size">Font size</Label>
                            <span class="text-muted-foreground"
                                >{{ form.watermark_font_size }}px</span
                            >
                        </div>
                        <input
                            id="watermark_font_size"
                            v-model="form.watermark_font_size"
                            type="range"
                            min="12"
                            max="160"
                            class="brand-range"
                        />
                        <InputError
                            :message="form.errors.watermark_font_size"
                        />
                    </div>
                </div>

                <div class="grid gap-4 md:grid-cols-2">
                    <label
                        class="flex items-center justify-between gap-4 rounded-2xl border border-sidebar-border px-4 py-4 text-sm"
                    >
                        <div>
                            <div class="font-medium text-foreground">
                                Show in editor
                            </div>
                            <div class="text-xs text-muted-foreground">
                                Preview watermarks while editing.
                            </div>
                        </div>
                        <div>
                            <input
                                v-model="form.watermark_include_in_editor"
                                type="checkbox"
                                class="peer sr-only"
                            />
                            <span class="brand-switch"></span>
                        </div>
                    </label>
                    <label
                        class="flex items-center justify-between gap-4 rounded-2xl border border-sidebar-border px-4 py-4 text-sm"
                    >
                        <div>
                            <div class="font-medium text-foreground">
                                Show in exports
                            </div>
                            <div class="text-xs text-muted-foreground">
                                Include watermarks in exported files.
                            </div>
                        </div>
                        <div>
                            <input
                                v-model="form.watermark_include_in_exports"
                                type="checkbox"
                                class="peer sr-only"
                            />
                            <span class="brand-switch"></span>
                        </div>
                    </label>
                </div>
            </div>

            <div v-else class="brand-surface space-y-6 p-6">
                <div class="space-y-2">
                    <h3 class="text-lg font-semibold text-foreground">
                        Finish and optional extras pricing
                    </h3>
                    <p class="text-sm text-muted-foreground">
                        Light Oak stays included in the base price. Paid finish
                        upgrades and other optional extras are managed here for
                        the editor, quotation flow, stored totals, and exported
                        PDFs.
                    </p>
                </div>

                <div class="space-y-3">
                    <div class="flex items-center justify-between gap-3">
                        <div>
                            <div class="text-sm font-semibold text-foreground">
                                Included finish
                            </div>
                            <div class="text-xs text-muted-foreground">
                                {{
                                    props.exportSetting.included_finish_label ??
                                    'Light Oak'
                                }}
                                is included in the base price.
                            </div>
                        </div>
                        <div
                            class="rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-medium text-primary"
                        >
                            Included
                        </div>
                    </div>

                    <div class="grid gap-4 md:grid-cols-3">
                        <div class="brand-subtle rounded-2xl p-4">
                            <div class="text-sm font-semibold text-foreground">
                                Mid Oak finish
                            </div>
                            <div class="mt-4 grid gap-2">
                                <Label for="mid_oak_finish_price">Price</Label>
                                <Input
                                    id="mid_oak_finish_price"
                                    :model-value="
                                        String(form.mid_oak_finish_price)
                                    "
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    @update:model-value="
                                        updateOptionalExtraValue(
                                            'mid_oak_finish_price',
                                            $event,
                                        )
                                    "
                                />
                                <InputError
                                    :message="
                                        getFieldError('mid_oak_finish_price')
                                    "
                                />
                            </div>
                        </div>

                        <div class="brand-subtle rounded-2xl p-4">
                            <div class="text-sm font-semibold text-foreground">
                                Dark Oak finish
                            </div>
                            <div class="mt-4 grid gap-2">
                                <Label for="dark_oak_finish_price">Price</Label>
                                <Input
                                    id="dark_oak_finish_price"
                                    :model-value="
                                        String(form.dark_oak_finish_price)
                                    "
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    @update:model-value="
                                        updateOptionalExtraValue(
                                            'dark_oak_finish_price',
                                            $event,
                                        )
                                    "
                                />
                                <InputError
                                    :message="
                                        getFieldError('dark_oak_finish_price')
                                    "
                                />
                            </div>
                        </div>
                    </div>
                </div>

                <div class="grid gap-4 md:grid-cols-2">
                    <div
                        v-for="extra in standardExtras"
                        :key="extra.field"
                        class="brand-subtle rounded-2xl p-4"
                    >
                        <div class="space-y-1">
                            <div class="text-sm font-semibold text-foreground">
                                {{ extra.label }}
                            </div>
                            <div class="text-xs text-muted-foreground">
                                {{
                                    extra.type === 'quantity'
                                        ? `Charged per ${extra.unit_label ?? 'unit'}.`
                                        : 'Flat optional extra price.'
                                }}
                            </div>
                        </div>
                        <div class="mt-4 grid gap-2">
                            <Label :for="extra.field">Price</Label>
                            <Input
                                :id="extra.field"
                                :model-value="
                                    String(getOptionalExtraValue(extra.field))
                                "
                                type="number"
                                min="0"
                                step="0.01"
                                @update:model-value="
                                    updateOptionalExtraValue(
                                        extra.field,
                                        $event,
                                    )
                                "
                            />
                            <InputError :message="getFieldError(extra.field)" />
                            <div class="text-xs text-muted-foreground">
                                Used by keys: {{ extra.editor_keys.join(', ') }}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="flex items-center gap-3">
                <Button type="submit" :disabled="form.processing"
                    >Save settings</Button
                >
            </div>
        </div>

        <div class="space-y-6">
            <div class="brand-surface space-y-4 p-6">
                <div class="flex items-center justify-between gap-3">
                    <h3 class="text-lg font-semibold text-foreground">
                        Client-facing preview
                    </h3>
                    <div
                        class="rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-medium text-primary dark:border-sidebar-border dark:bg-background/40 dark:text-foreground"
                    >
                        {{
                            activeTab === 'quote'
                                ? 'Export & PDF'
                                : 'Optional extras'
                        }}
                    </div>
                </div>

                <div
                    class="overflow-hidden rounded-[var(--radius)] border border-sidebar-border bg-[var(--brand-gradient)] p-6"
                >
                    <div class="mb-5 flex justify-center">
                        <img
                            v-if="previewLogoUrl"
                            :src="previewLogoUrl"
                            alt="Quote logo preview"
                            class="max-h-24 w-auto object-contain"
                        />
                        <div
                            v-else
                            class="flex h-20 w-48 items-center justify-center rounded-2xl border border-dashed border-sidebar-border text-sm text-muted-foreground"
                        >
                            No quote logo
                        </div>
                    </div>

                    <div
                        class="relative overflow-hidden rounded-[20px] border border-sidebar-border bg-white p-6"
                    >
                        <div class="relative z-10 space-y-4">
                            <div>
                                <h4
                                    class="text-2xl font-semibold text-slate-900"
                                >
                                    {{ form.pdf_title }}
                                </h4>
                                <p class="text-sm text-slate-500">
                                    {{ form.pdf_subtitle }}
                                </p>
                            </div>

                            <div
                                class="rounded-2xl border border-slate-200 bg-slate-50 p-4"
                            >
                                <div
                                    class="relative mb-3 h-48 overflow-hidden rounded-2xl border border-dashed border-slate-300 bg-[linear-gradient(180deg,#fef8ef_0%,#f8edd7_100%)]"
                                >
                                    <div
                                        class="absolute inset-0 flex items-center justify-center"
                                    >
                                        <div
                                            class="absolute overflow-hidden rounded-[18px] border border-[rgba(0,0,0,0.12)] bg-[linear-gradient(180deg,#f4dfbd_0%,#e8c995_100%)] shadow-sm"
                                            :style="previewBoardStyle"
                                        >
                                            <div
                                                v-if="
                                                    form.watermark_enabled &&
                                                    ((form.watermark_logo_enabled &&
                                                        previewLogoUrl) ||
                                                        form.watermark_text_enabled)
                                                "
                                                class="pointer-events-none absolute inset-0 z-20 grid gap-3 p-3"
                                                :style="
                                                    previewWatermarkGridStyle
                                                "
                                            >
                                                <div
                                                    v-for="(
                                                        _, index
                                                    ) in watermarkCells"
                                                    :key="index"
                                                    class="flex min-h-0 min-w-0 flex-col items-center justify-center gap-2 overflow-hidden text-center"
                                                    :style="{
                                                        opacity:
                                                            Number(
                                                                form.watermark_opacity,
                                                            ) / 100,
                                                        transform: `rotate(${form.watermark_rotation}deg)`,
                                                    }"
                                                >
                                                    <img
                                                        v-if="
                                                            form.watermark_logo_enabled &&
                                                            previewLogoUrl
                                                        "
                                                        :src="previewLogoUrl"
                                                        alt=""
                                                        class="w-auto object-contain"
                                                        :style="
                                                            previewLogoSizeStyle
                                                        "
                                                    />
                                                    <span
                                                        v-if="
                                                            form.watermark_text_enabled
                                                        "
                                                        class="max-w-full overflow-hidden font-semibold text-slate-500"
                                                        :style="{
                                                            fontSize: `${form.watermark_font_size}px`,
                                                        }"
                                                    >
                                                        {{
                                                            form.watermark_text
                                                        }}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div
                                    class="grid grid-cols-2 gap-3 text-sm xl:grid-cols-4"
                                >
                                    <div
                                        class="rounded-2xl border border-slate-200 bg-white px-3 py-2"
                                    >
                                        <div
                                            class="text-xs tracking-wide text-slate-400 uppercase"
                                        >
                                            Base
                                        </div>
                                        <div
                                            class="font-semibold text-slate-900"
                                        >
                                            {{
                                                formatCurrency(previewBaseTotal)
                                            }}
                                        </div>
                                    </div>
                                    <div
                                        class="rounded-2xl border border-slate-200 bg-white px-3 py-2"
                                    >
                                        <div
                                            class="text-xs tracking-wide text-slate-400 uppercase"
                                        >
                                            Extras
                                        </div>
                                        <div
                                            class="font-semibold text-slate-900"
                                        >
                                            {{
                                                formatCurrency(
                                                    previewExtrasTotal,
                                                )
                                            }}
                                        </div>
                                    </div>
                                    <div
                                        class="rounded-2xl border border-slate-200 bg-white px-3 py-2"
                                    >
                                        <div
                                            class="text-xs tracking-wide text-slate-400 uppercase"
                                        >
                                            Delivery
                                        </div>
                                        <div
                                            class="font-semibold text-slate-900"
                                        >
                                            {{
                                                formatCurrency(
                                                    previewDeliveryTotal,
                                                )
                                            }}
                                        </div>
                                    </div>
                                    <div
                                        class="rounded-2xl border border-primary/30 bg-primary/10 px-3 py-2"
                                    >
                                        <div
                                            class="text-xs tracking-wide text-primary uppercase"
                                        >
                                            Total
                                        </div>
                                        <div
                                            class="font-semibold text-foreground"
                                        >
                                            {{
                                                formatCurrency(
                                                    previewGrandTotal,
                                                )
                                            }}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <p class="text-xs leading-5 text-slate-500">
                                {{ form.quote_footer }}
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            <div class="brand-surface space-y-4 p-6">
                <h3 class="text-lg font-semibold text-foreground">
                    Optional extras snapshot
                </h3>
                <div class="space-y-3">
                    <div
                        v-for="extra in optionalExtraPreviewRows"
                        :key="extra.field"
                        class="brand-subtle flex items-center justify-between gap-4 rounded-2xl px-4 py-3"
                    >
                        <div>
                            <div class="text-sm font-medium text-foreground">
                                {{ extra.label }}
                            </div>
                            <div class="text-xs text-muted-foreground">
                                {{
                                    extra.type === 'quantity'
                                        ? `Per ${extra.unit_label ?? 'unit'}`
                                        : 'Flat rate'
                                }}
                            </div>
                        </div>
                        <div class="text-sm font-semibold text-foreground">
                            {{ formatCurrency(extra.price) }}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </form>
</template>
