<script setup lang="ts">
import { useForm } from '@inertiajs/vue3';
import { computed, onMounted, watch } from 'vue';
import InputError from '@/components/InputError.vue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { index } from '@/routes/templates';

type BoardStyleOption = {
    key: string;
    label: string;
    default_finish_key: string;
};

type BoardTypeOption = {
    key: string;
    label: string;
    finishes: Array<{ key: string; label: string }>;
    styles: BoardStyleOption[];
};

type CategoryFieldDefinition = {
    key: string;
    label: string;
    input: 'text' | 'number' | 'readonly' | 'boolean';
    binding: string;
};

type CategoryDefinition = {
    slug: string;
    name: string;
    setup_label: string;
    description: string;
    fields: CategoryFieldDefinition[];
};

type PlaqueEditableZone = {
    key: string;
    label: string;
    type: 'text' | 'image' | 'logo';
    required: boolean;
    x?: number | null;
    y?: number | null;
    width?: number | null;
    height?: number | null;
};

type PlaqueTemplateSchema = {
    version: number;
    product: 'plaque';
    editorMode: 'flat_award_editor';
    surface: {
        width: number;
        height: number;
        unit: 'px';
    };
    safeArea: {
        x: number;
        y: number;
        width: number;
        height: number;
    };
    engravingArea: {
        x: number;
        y: number;
        width: number;
        height: number;
    };
    vectorParts: Array<{
        key: string;
        type: string;
        label: string;
        locked: boolean;
    }>;
    editableZones: PlaqueEditableZone[];
    materialOptions: string[];
    colorOptions: string[];
};

type TemplateRecord = {
    id: number;
    name: string;
    description: string | null;
    category_id: number | null;
    category_name: string | null;
    category_slug: string | null;
    is_global: boolean;
    thumbnail_path: string | null;
    thumbnail_url: string | null;
    board_type_key?: string | null;
    board_style_key?: string | null;
    board_size_key?: string | null;
    default_finish_key?: string | null;
    category_data?: Record<string, unknown> | null;
    template_payload?: {
        objects?: Array<Record<string, unknown>>;
    } | null;
    template_type?: string | null;
    editor_mode?: string | null;
    visibility?: string | null;
    readiness_status?: string | null;
    is_active?: boolean;
    editable_zones?: PlaqueEditableZone[] | null;
    template_schema?: PlaqueTemplateSchema | null;
    product_options?: Record<string, unknown> | null;
    width_mm?: number | null;
    height_mm?: number | null;
    variant_size_key?: string | null;
    variant_size_label?: string | null;
    price?: number | null;
    price_on_application?: boolean;
};

type CategoryOption = {
    id: number;
    name: string;
    slug: string;
    icon: string | null;
};

const props = defineProps<{
    mode: 'create' | 'edit';
    isSuperAdmin: boolean;
    editorLaunchUrl: string;
    categories: CategoryOption[];
    templateCatalog: BoardTypeOption[];
    categorySchema: Record<string, CategoryDefinition>;
    templateRecord?: TemplateRecord;
    quickSaveUrl?: string;
}>();

const form = useForm<any>({
    name: props.templateRecord?.name ?? '',
    description: props.templateRecord?.description ?? '',
    category_id:
        props.templateRecord?.category_id ?? props.categories[0]?.id ?? null,
    board_type_key: props.templateRecord?.board_type_key ?? '',
    board_style_key: props.templateRecord?.board_style_key ?? '',
    board_size_key: props.templateRecord?.board_size_key ?? '',
    default_finish_key: props.templateRecord?.default_finish_key ?? '',
    template_type: props.templateRecord?.template_type ?? '',
    editor_mode: props.templateRecord?.editor_mode ?? '',
    visibility: props.templateRecord?.visibility ?? '',
    readiness_status: props.templateRecord?.readiness_status ?? '',
    is_active: props.templateRecord?.is_active ?? true,
    editable_zones:
        props.templateRecord?.editable_zones ??
        ([] as PlaqueEditableZone[]),
    template_schema:
        props.templateRecord?.template_schema ??
        null,
    product_options: props.templateRecord?.product_options ?? {},
    width_mm: props.templateRecord?.width_mm ?? null,
    height_mm: props.templateRecord?.height_mm ?? null,
    price: props.templateRecord?.price ?? null,
    price_on_application: props.templateRecord?.price_on_application ?? false,
    category_data: {
        ...(props.templateRecord?.category_data ?? {}),
    } as Record<string, unknown>,
});

const scopeLabel = computed(() => {
    if (props.mode === 'edit' && props.templateRecord) {
        return props.templateRecord.is_global
            ? 'Shared / Global template'
            : 'Private template';
    }

    return props.isSuperAdmin ? 'Shared / Global template' : 'Private template';
});

const boardTypeOptions = computed(() => props.templateCatalog ?? []);
const categoryDefinitions = computed(() => props.categorySchema ?? {});
const selectedCategory = computed(
    () =>
        props.categories.find(
            (category) => category.id === Number(form.category_id),
        ) ?? null,
);
const selectedCategorySlug = computed(
    () => selectedCategory.value?.slug ?? props.templateRecord?.category_slug ?? null,
);
const selectedCategoryDefinition = computed(
    () =>
        (selectedCategorySlug.value
            ? categoryDefinitions.value[selectedCategorySlug.value]
            : null) ?? categoryDefinitions.value['honour-boards'] ?? null,
);
const isHonourBoardsCategory = computed(
    () => selectedCategoryDefinition.value?.slug === 'honour-boards',
);
const isPlaqueCategory = computed(
    () => selectedCategoryDefinition.value?.slug === 'plaque',
);

const createDefaultPlaqueEditableZones = (): PlaqueEditableZone[] => [
    {
        key: 'title',
        label: 'Award Title',
        type: 'text',
        required: true,
        x: 90,
        y: 90,
        width: 620,
        height: 72,
    },
    {
        key: 'recipient',
        label: 'Recipient Name',
        type: 'text',
        required: true,
        x: 90,
        y: 172,
        width: 620,
        height: 72,
    },
    {
        key: 'message',
        label: 'Message',
        type: 'text',
        required: false,
        x: 90,
        y: 254,
        width: 620,
        height: 96,
    },
    {
        key: 'date',
        label: 'Date / Year',
        type: 'text',
        required: false,
        x: 90,
        y: 360,
        width: 320,
        height: 54,
    },
    {
        key: 'logo',
        label: 'Logo',
        type: 'logo',
        required: false,
        x: 510,
        y: 360,
        width: 200,
        height: 120,
    },
];

const createDefaultPlaqueTemplateSchema = (): PlaqueTemplateSchema => ({
    version: 1,
    product: 'plaque',
    editorMode: 'flat_award_editor',
    surface: {
        width: 800,
        height: 520,
        unit: 'px',
    },
    safeArea: {
        x: 60,
        y: 50,
        width: 680,
        height: 420,
    },
    engravingArea: {
        x: 90,
        y: 90,
        width: 620,
        height: 340,
    },
    vectorParts: [
        {
            key: 'base',
            type: 'rect',
            label: 'Plaque base',
            locked: true,
        },
        {
            key: 'inner_plate',
            type: 'rect',
            label: 'Engraving plate',
            locked: true,
        },
    ],
    editableZones: createDefaultPlaqueEditableZones(),
    materialOptions: [
        'wood',
        'black_wood',
        'walnut',
        'gold_plate',
        'silver_plate',
    ],
    colorOptions: [],
});
const selectedBoardType = computed(
    () =>
        boardTypeOptions.value.find(
            (option) => option.key === form.board_type_key,
        ) ?? null,
);
const plaqueTemplateSchema = computed<PlaqueTemplateSchema>(() => {
    if (form.template_schema && form.template_schema.product === 'plaque') {
        return form.template_schema;
    }

    return createDefaultPlaqueTemplateSchema();
});
const plaqueEditableZones = computed<PlaqueEditableZone[]>(() => {
    if (Array.isArray(form.editable_zones) && form.editable_zones.length > 0) {
        return form.editable_zones;
    }

    return plaqueTemplateSchema.value.editableZones;
});
const plaqueErrors = computed<Record<string, string | undefined>>(
    () => form.errors as Record<string, string | undefined>,
);
const styleOptions = computed(() => selectedBoardType.value?.styles ?? []);
const finishOptions = computed(() => selectedBoardType.value?.finishes ?? []);

type FieldOption = {
    value: string;
    label: string;
};

const fieldOptionSets: Record<string, FieldOption[]> = {
    plaque_type: [
        { value: 'classic-engraved', label: 'Classic engraved' },
        { value: 'modern-presentation', label: 'Modern presentation' },
        { value: 'premium-wood', label: 'Premium wood' },
    ],
    style: [
        { value: 'classic', label: 'Classic' },
        { value: 'modern', label: 'Modern' },
        { value: 'premium', label: 'Premium' },
    ],
    material: [
        { value: 'wood', label: 'Wood' },
        { value: 'black_wood', label: 'Black wood' },
        { value: 'walnut', label: 'Walnut' },
        { value: 'gold_plate', label: 'Gold plate' },
        { value: 'silver_plate', label: 'Silver plate' },
    ],
    finish: [
        { value: 'gold', label: 'Gold' },
        { value: 'silver', label: 'Silver' },
        { value: 'bronze', label: 'Bronze' },
        { value: 'black', label: 'Black' },
        { value: 'custom', label: 'Custom' },
    ],
    base_finish: [
        { value: 'wood', label: 'Wood' },
        { value: 'dark-wood', label: 'Dark wood' },
        { value: 'black', label: 'Black' },
        { value: 'metal', label: 'Metal' },
    ],
    engraving_option: [
        { value: 'standard', label: 'Standard engraving' },
        { value: 'logo-text', label: 'Logo + text' },
        { value: 'photo-text', label: 'Photo + text' },
        { value: 'custom', label: 'Custom' },
    ],
    medal_type: [
        { value: 'round', label: 'Round' },
        { value: 'shield', label: 'Shield' },
        { value: 'star', label: 'Star' },
        { value: 'custom', label: 'Custom' },
    ],
    shape: [
        { value: 'round', label: 'Round' },
        { value: 'shield', label: 'Shield' },
        { value: 'star', label: 'Star' },
        { value: 'custom', label: 'Custom' },
    ],
    ribbon_option: [
        { value: 'classic', label: 'Classic ribbon' },
        { value: 'premium', label: 'Premium ribbon' },
        { value: 'none', label: 'No ribbon' },
    ],
    trophy_type: [
        { value: 'classic-cup', label: 'Classic cup' },
        { value: 'shield-champion', label: 'Shield champion' },
        { value: 'star-tower', label: 'Star tower' },
        { value: 'football-hero', label: 'Football hero' },
    ],
    base_option: [
        { value: 'standard', label: 'Standard base' },
        { value: 'premium', label: 'Premium base' },
        { value: 'marble', label: 'Marble base' },
    ],
    topper_option: [
        { value: 'cup', label: 'Cup' },
        { value: 'figure', label: 'Figure' },
        { value: 'star', label: 'Star' },
        { value: 'shield', label: 'Shield' },
    ],
    engraving_plate_option: [
        { value: 'standard', label: 'Standard plate' },
        { value: 'premium', label: 'Premium plate' },
        { value: 'custom', label: 'Custom' },
    ],
    award_type: [
        { value: 'crystal-prism', label: 'Crystal prism' },
        { value: 'prestige-star', label: 'Prestige star' },
        { value: 'glass-arch', label: 'Glass arch' },
        { value: 'custom', label: 'Custom' },
    ],
};

const hiddenCategoryFieldKeys = new Set([
    'width_mm',
    'height_mm',
    'diameter_mm',
    'generated_size_key',
    'generated_size_label',
]);

const visibleCategoryFields = computed(() =>
    (selectedCategoryDefinition.value?.fields ?? []).filter(
        (field) => !hiddenCategoryFieldKeys.has(field.key),
    ),
);

const fieldOptionsFor = (fieldKey: string): FieldOption[] =>
    fieldOptionSets[fieldKey] ?? [];

const generatedVariantSizeKey = computed<string>(() => {
    if (isHonourBoardsCategory.value) {
        if (!form.width_mm || !form.height_mm) {
            return '';
        }

        return `${form.width_mm}x${form.height_mm}`;
    }

    const width = Number(form.width_mm || form.category_data.width_mm || 0);
    const height = Number(form.height_mm || form.category_data.height_mm || 0);

    if (width > 0 && height > 0) {
        return `${width}x${height}`;
    }

    const diameter = Number(form.category_data.diameter_mm || 0);

    return diameter > 0 ? `diameter-${diameter}mm` : '';
});

const generatedVariantSizeLabel = computed<string>(() => {
    if (isHonourBoardsCategory.value) {
        if (!form.width_mm || !form.height_mm) {
            return '';
        }

        return `${form.width_mm}mm × ${form.height_mm}mm`;
    }

    const width = Number(form.width_mm || form.category_data.width_mm || 0);
    const height = Number(form.height_mm || form.category_data.height_mm || 0);

    if (width > 0 && height > 0) {
        return `${width}mm × ${height}mm`;
    }

    const diameter = Number(form.category_data.diameter_mm || 0);

    return diameter > 0 ? `${diameter}mm diameter` : '';
});

const syncBoardSelectionDefaults = (boardType: BoardTypeOption | null) => {
    if (!boardType) {
        form.board_style_key = '';
        form.default_finish_key = '';
        return;
    }

    const hasSelectedStyle = boardType.styles.some(
        (style) => style.key === form.board_style_key,
    );

    if (!hasSelectedStyle) {
        form.board_style_key = boardType.styles[0]?.key ?? '';
    }

    const hasSelectedFinish = boardType.finishes.some(
        (finish) => finish.key === form.default_finish_key,
    );

    if (!hasSelectedFinish) {
        form.default_finish_key = boardType.finishes[0]?.key ?? '';
    }
};

const syncCategoryDataDefaults = () => {
    if (isHonourBoardsCategory.value) {
        return;
    }

    form.board_type_key = '';
    form.board_style_key = '';
    form.default_finish_key = '';
    form.board_size_key = '';
};

const syncPlaqueMetadataDefaults = () => {
    if (!isPlaqueCategory.value) {
        return;
    }

    form.template_type = 'plaque';
    form.editor_mode = 'flat_award_editor';
    form.visibility = 'admin_only';
    form.readiness_status = 'prototype';
    form.is_active = true;

    const existingSchema = form.template_schema;

    if (!existingSchema || existingSchema.product !== 'plaque') {
        form.template_schema = createDefaultPlaqueTemplateSchema();
        form.editable_zones = createDefaultPlaqueEditableZones();
        return;
    }

    const editableZones =
        Array.isArray(existingSchema.editableZones) && existingSchema.editableZones.length > 0
            ? existingSchema.editableZones
            : (form.editable_zones?.length ? form.editable_zones : createDefaultPlaqueEditableZones());

    form.template_schema = {
        ...existingSchema,
        editableZones,
        materialOptions:
            Array.isArray(existingSchema.materialOptions) && existingSchema.materialOptions.length > 0
                ? existingSchema.materialOptions
                : createDefaultPlaqueTemplateSchema().materialOptions,
        colorOptions: Array.isArray(existingSchema.colorOptions)
            ? existingSchema.colorOptions
            : [],
    };
    form.editable_zones = editableZones;
};

const syncPlaqueZones = (zones: PlaqueEditableZone[]) => {
    const schema = form.template_schema ?? createDefaultPlaqueTemplateSchema();

    form.editable_zones = zones;
    form.template_schema = {
        ...schema,
        editableZones: zones,
    };
};

const setCategoryData = (key: string, value: unknown) => {
    form.category_data = {
        ...(form.category_data || {}),
        [key]: value,
    };
};

const resolveFieldValue = (binding: string): unknown => {
    if (binding.startsWith('category_data.')) {
        return form.category_data[binding.replace('category_data.', '')];
    }

    return (form as unknown as Record<string, unknown>)[binding];
};

const updateFieldValue = (binding: string, value: unknown): void => {
    if (binding.startsWith('category_data.')) {
        setCategoryData(binding.replace('category_data.', ''), value);
        return;
    }

    (form as unknown as Record<string, unknown>)[binding] = value;
};

const editorUrl = computed(() => {
    const url = new URL(props.editorLaunchUrl, window.location.origin);

    if (form.name.trim()) {
        url.searchParams.set('name', form.name.trim());
    }

    if (form.description.trim()) {
        url.searchParams.set('description', form.description.trim());
    }

    if (form.category_id) {
        url.searchParams.set('category_id', String(form.category_id));
    }

    const draftVariantSizeKey = isHonourBoardsCategory.value
        ? generatedVariantSizeKey.value
        : '';
    const draftVariantSizeLabel = isHonourBoardsCategory.value
        ? generatedVariantSizeLabel.value
        : '';

    for (const field of [
        'board_type_key',
        'board_style_key',
        'board_size_key',
        'default_finish_key',
        'template_type',
        'editor_mode',
        'visibility',
        'readiness_status',
        'width_mm',
        'height_mm',
        'variant_size_key',
        'variant_size_label',
        'price',
        'price_on_application',
    ]) {
        const value =
            field === 'board_size_key'
                ? form[field] || draftVariantSizeKey
                : field === 'variant_size_key'
                    ? form[field] || draftVariantSizeKey
                    : field === 'variant_size_label'
                        ? form[field] || draftVariantSizeLabel
                        : form[field];

        if (value !== null && value !== undefined && value !== '') {
            url.searchParams.set(field, String(value));
        }
    }

    for (const [field, value] of [
        ['category_data', form.category_data],
        ['product_options', form.product_options],
        ['template_schema', form.template_schema],
        ['editable_zones', form.editable_zones],
    ] as const) {
        if (value && typeof value === 'object' && Object.keys(value).length) {
            url.searchParams.set(field, JSON.stringify(value));
        }
    }

    return `${url.pathname}${url.search}`;
});

onMounted(() => {
    if (props.mode === 'edit' && props.templateRecord?.category_id) {
        const initialCategoryId = props.templateRecord.category_id;
        form.category_id = null;
        form.category_id = initialCategoryId;
    } else if (props.mode === 'create' && !form.category_id) {
        form.category_id = props.categories[0]?.id ?? null;
    }

    syncCategoryDataDefaults();
    syncPlaqueMetadataDefaults();

    if (
        props.mode === 'create' &&
        isHonourBoardsCategory.value &&
        !form.board_type_key
    ) {
        form.board_type_key = boardTypeOptions.value[0]?.key ?? '';
    }

    syncBoardSelectionDefaults(selectedBoardType.value);
});

watch(selectedBoardType, (boardType) => {
    syncBoardSelectionDefaults(boardType);
});

watch(selectedCategoryDefinition, () => {
    syncCategoryDataDefaults();
    syncPlaqueMetadataDefaults();
});

const saveQuickDetails = () => {
    if (props.mode !== 'edit' || !props.quickSaveUrl) {
        return;
    }

    form.put(props.quickSaveUrl, {
        preserveScroll: true,
    });
};
</script>

<template>
    <div class="brand-surface space-y-6 p-6 md:p-8">
        <div class="space-y-1">
            <h2 class="text-2xl font-semibold tracking-[-0.02em]">
                {{ mode === 'create' ? 'Create template' : 'Edit template' }}
            </h2>
            <p class="text-[0.98rem] leading-7 text-muted-foreground">
                Build one exact template variant per category and keep the
                category-specific options clear for admin users.
            </p>
        </div>

        <div class="brand-subtle space-y-3 p-5">
            <p class="text-base font-semibold text-foreground">
                {{ scopeLabel }}
            </p>
            <p class="text-[0.96rem] leading-7 text-muted-foreground">
                {{
                    isSuperAdmin
                        ? 'Templates saved by a super admin become shared library templates visible to everyone.'
                        : 'Templates you save here stay private to your own account unless a super admin creates a shared version.'
                }}
            </p>
        </div>

        <div class="grid gap-6">
            <div class="space-y-6">
                <div class="grid gap-2">
                    <Label for="name">Template name</Label>
                    <Input
                        id="name"
                        v-model="form.name"
                        placeholder="e.g. Student spotlight board"
                    />
                    <InputError :message="form.errors.name" />
                </div>

                <div class="grid gap-2">
                    <Label for="description">Description</Label>
                    <textarea
                        id="description"
                        v-model="form.description"
                        rows="5"
                        class="brand-textarea"
                        placeholder="Optional notes about the layout, audience, or intended use"
                    />
                    <InputError :message="form.errors.description" />
                </div>

                <div class="grid gap-2">
                    <Label for="category_id">Category</Label>
                    <select
                        id="category_id"
                        v-model.number="form.category_id"
                        class="brand-select"
                    >
                        <option
                            v-for="category in categories"
                            :key="category.id"
                            :value="category.id"
                        >
                            {{ category.icon ? `${category.icon} ` : '' }}{{
                                category.name
                            }}
                        </option>
                    </select>
                    <InputError :message="form.errors.category_id" />
                </div>

                <div
                    v-if="isHonourBoardsCategory"
                    class="brand-subtle space-y-4 rounded-3xl p-5"
                >
                    <div class="space-y-1">
                        <h3 class="text-lg font-semibold text-foreground">
                            Board setup
                        </h3>
                        <p class="text-sm text-muted-foreground">
                            Each honour board template represents exactly one
                            variant: one family, one style, one finish, one
                            width, one height, and one price.
                        </p>
                    </div>

                    <div class="grid gap-4 md:grid-cols-3">
                        <div class="grid gap-2">
                            <Label for="board_type_key">Board family</Label>
                            <select
                                id="board_type_key"
                                v-model="form.board_type_key"
                                class="brand-select"
                            >
                                <option value="">Select board family</option>
                                <option
                                    v-for="option in boardTypeOptions"
                                    :key="option.key"
                                    :value="option.key"
                                >
                                    {{ option.label }}
                                </option>
                            </select>
                            <InputError :message="form.errors.board_type_key" />
                        </div>

                        <div class="grid gap-2">
                            <Label for="board_style_key">Board style</Label>
                            <select
                                id="board_style_key"
                                v-model="form.board_style_key"
                                class="brand-select"
                            >
                                <option value="">Select board style</option>
                                <option
                                    v-for="option in styleOptions"
                                    :key="option.key"
                                    :value="option.key"
                                >
                                    {{ option.label }}
                                </option>
                            </select>
                            <InputError
                                :message="form.errors.board_style_key"
                            />
                        </div>

                        <div class="grid gap-2">
                            <Label for="default_finish_key"
                                >Default finish</Label
                            >
                            <select
                                id="default_finish_key"
                                v-model="form.default_finish_key"
                                class="brand-select"
                            >
                                <option value="">Select default finish</option>
                                <option
                                    v-for="option in finishOptions"
                                    :key="option.key"
                                    :value="option.key"
                                >
                                    {{ option.label }}
                                </option>
                            </select>
                            <InputError
                                :message="form.errors.default_finish_key"
                            />
                        </div>
                    </div>

                    <div class="grid gap-4 md:grid-cols-4">
                        <div class="grid gap-2">
                            <Label for="width_mm">Width (mm)</Label>
                            <Input
                                id="width_mm"
                                :model-value="form.width_mm ?? ''"
                                type="number"
                                min="1"
                                placeholder="600"
                                @update:model-value="
                                    (value) => {
                                        form.width_mm =
                                            value === ''
                                                ? null
                                                : Number(value);
                                    }
                                "
                            />
                            <InputError :message="form.errors.width_mm" />
                        </div>

                        <div class="grid gap-2">
                            <Label for="height_mm">Height (mm)</Label>
                            <Input
                                id="height_mm"
                                :model-value="form.height_mm ?? ''"
                                type="number"
                                min="1"
                                placeholder="1200"
                                @update:model-value="
                                    (value) => {
                                        form.height_mm =
                                            value === ''
                                                ? null
                                                : Number(value);
                                    }
                                "
                            />
                            <InputError :message="form.errors.height_mm" />
                        </div>

                        <div class="grid gap-2">
                            <Label for="variant_size_key">Generated key</Label>
                            <Input
                                id="variant_size_key"
                                :model-value="generatedVariantSizeKey"
                                readonly
                                placeholder="600x1200"
                            />
                        </div>

                        <div class="grid gap-2">
                            <Label for="variant_size_label"
                                >Generated label</Label
                            >
                            <Input
                                id="variant_size_label"
                                :model-value="generatedVariantSizeLabel"
                                readonly
                                placeholder="600mm × 1200mm"
                            />
                        </div>
                    </div>

                    <div class="grid gap-4 md:grid-cols-4">
                        <div class="grid gap-2">
                            <Label for="price">Price</Label>
                            <Input
                                id="price"
                                :model-value="form.price ?? ''"
                                :disabled="form.price_on_application"
                                type="number"
                                min="0"
                                step="0.01"
                                placeholder="774.49"
                                @update:model-value="
                                    (value) => {
                                        form.price =
                                            value === ''
                                                ? null
                                                : Number(value);
                                    }
                                "
                            />
                            <InputError :message="form.errors.price" />
                        </div>

                        <div class="flex items-end">
                            <label
                                class="flex items-center gap-2 text-sm text-muted-foreground"
                            >
                                <input
                                    v-model="form.price_on_application"
                                    type="checkbox"
                                    class="size-4 rounded border-sidebar-border"
                                />
                                Price on application
                            </label>
                        </div>
                    </div>

                </div>

                <div
                    v-else-if="selectedCategoryDefinition"
                    class="brand-subtle space-y-4 rounded-3xl p-5"
                >
                    <div class="space-y-1">
                        <h3 class="text-lg font-semibold text-foreground">
                            {{ selectedCategoryDefinition.setup_label }}
                        </h3>
                        <p class="text-sm text-muted-foreground">
                            {{ selectedCategoryDefinition.description }}
                        </p>
                    </div>

                    <p class="rounded-2xl border border-dashed border-border/70 bg-background/60 px-4 py-3 text-sm leading-6 text-muted-foreground">
                        This category uses a template-only flow. Choose the template variant here, then make artwork changes directly in the canvas editor.
                    </p>
                </div>

                <div class="grid gap-2">
                    <div class="flex flex-wrap items-center gap-3">
                        <Button
                            v-if="mode === 'edit' && quickSaveUrl"
                            type="button"
                            style="cursor: pointer"
                            :disabled="form.processing"
                            @click="saveQuickDetails"
                        >
                            Save template settings
                        </Button>
                        <Button as-child>
                            <a :href="editorUrl">
                                {{
                                    mode === 'create'
                                        ? 'Continue in editor'
                                        : 'Open template editor'
                                }}
                            </a>
                        </Button>
                        <Button variant="secondary" as-child>
                            <a :href="index().url">Back to templates</a>
                        </Button>
                    </div>
                </div>
            </div>

            <div class="brand-subtle flex flex-col justify-between gap-5 p-5">
                <div class="space-y-3">
                    <div
                        class="flex aspect-[16/9] items-center justify-center overflow-hidden rounded-[var(--radius)] bg-[var(--brand-gradient)]"
                    >
                        <img
                            v-if="templateRecord?.thumbnail_url"
                            :src="templateRecord.thumbnail_url"
                            :alt="templateRecord.name"
                            class="size-full object-cover"
                        />
                        <div v-else class="px-5 text-center">
                            <p class="text-sm font-semibold text-foreground">
                                Thumbnail preview
                            </p>
                            <p class="mt-1 text-xs text-muted-foreground">
                                It will be generated automatically from the
                                editor canvas.
                            </p>
                        </div>
                    </div>

                    <div class="space-y-2 text-sm text-muted-foreground">
                        <p>
                            Open the visual editor, design the template, then
                            save it from there.
                        </p>
                        <p v-if="selectedCategory">
                            Current category:
                            <span class="font-medium text-foreground">
                                {{ selectedCategory.name }}
                            </span>
                        </p>
                        <p v-if="mode === 'edit'">
                            This template record now stores one exact board
                            variant and one exact price.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>
