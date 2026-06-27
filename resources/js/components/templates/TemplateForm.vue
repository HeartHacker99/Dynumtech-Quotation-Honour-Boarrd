<script setup lang="ts">
import { useForm } from '@inertiajs/vue3';
import { computed, onMounted, watch } from 'vue';
import InputError from '@/components/InputError.vue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { index } from '@/routes/templates';

type SizeRow = {
    key: string;
    label: string;
    price: number | null;
    is_poa: boolean;
};

type PricingSection = {
    finish_key: string;
    sizes: SizeRow[];
};

type PricingForm = {
    default_size: string;
    sections: PricingSection[];
};

type BoardStyleOption = {
    key: string;
    label: string;
    default_finish_key: string;
    pricing_form_defaults: PricingForm;
};

type BoardTypeOption = {
    key: string;
    label: string;
    finishes: Array<{ key: string; label: string }>;
    styles: BoardStyleOption[];
};

type TemplateRecord = {
    id: number;
    name: string;
    description: string | null;
    is_global: boolean;
    thumbnail_path: string | null;
    thumbnail_url: string | null;
    board_type_key?: string | null;
    board_style_key?: string | null;
    board_size_key?: string | null;
    default_finish_key?: string | null;
    pricing_data?: Record<string, unknown> | null;
    pricing_form?: PricingForm | null;
};

const props = defineProps<{
    mode: 'create' | 'edit';
    isSuperAdmin: boolean;
    editorLaunchUrl: string;
    templateCatalog: BoardTypeOption[];
    templateRecord?: TemplateRecord;
    quickSaveUrl?: string;
}>();

const clonePricingForm = (value?: PricingForm | null): PricingForm => {
    const fallback: PricingForm = {
        default_size: '',
        sections: [{ finish_key: '', sizes: [] }],
    };

    return JSON.parse(JSON.stringify(value ?? fallback)) as PricingForm;
};

const emptySizeRow = (): SizeRow => ({
    key: '',
    label: '',
    price: null,
    is_poa: false,
});

const form = useForm({
    name: props.templateRecord?.name ?? '',
    description: props.templateRecord?.description ?? '',
    board_type_key: props.templateRecord?.board_type_key ?? '',
    board_style_key: props.templateRecord?.board_style_key ?? '',
    board_size_key: props.templateRecord?.board_size_key ?? '',
    default_finish_key: props.templateRecord?.default_finish_key ?? '',
    pricing_form: clonePricingForm(props.templateRecord?.pricing_form ?? null),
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
const selectedBoardType = computed(
    () =>
        boardTypeOptions.value.find(
            (option) => option.key === form.board_type_key,
        ) ?? null,
);
const styleOptions = computed(() => selectedBoardType.value?.styles ?? []);
const selectedStyle = computed(
    () =>
        styleOptions.value.find(
            (option) => option.key === form.board_style_key,
        ) ?? null,
);
const finishOptions = computed(() => selectedBoardType.value?.finishes ?? []);

const sizeChoices = computed(() =>
    form.pricing_form.sections.flatMap((section) =>
        section.sizes
            .filter((size) => size.key.trim() !== '')
            .map((size) => ({
                key: size.key,
                label: size.label || size.key,
            })),
    ),
);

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

    if (
        !boardType.finishes.some(
            (finish) => finish.key === form.default_finish_key,
        )
    ) {
        form.default_finish_key = boardType.finishes[0]?.key ?? '';
    }
};

const syncStyleDefaults = (style: BoardStyleOption | null) => {
    if (!style) {
        return;
    }

    if (finishOptions.value.length > 0 && !form.default_finish_key) {
        form.default_finish_key =
            style.default_finish_key || finishOptions.value[0]?.key || '';
    }
};

const editorUrl = computed(() => {
    const url = new URL(props.editorLaunchUrl, window.location.origin);

    if (form.name.trim()) {
        url.searchParams.set('name', form.name.trim());
    }

    if (form.description.trim()) {
        url.searchParams.set('description', form.description.trim());
    }

    return `${url.pathname}${url.search}`;
});

onMounted(() => {
    if (props.mode === 'create' && !form.board_type_key) {
        form.board_type_key = boardTypeOptions.value[0]?.key ?? '';
    }

    syncBoardSelectionDefaults(selectedBoardType.value);
    syncStyleDefaults(selectedStyle.value);
});

watch(selectedBoardType, (boardType) => {
    syncBoardSelectionDefaults(boardType);
});

watch(selectedStyle, (style) => {
    if (!style) {
        return;
    }

    syncStyleDefaults(style);
});

const resetPricingToStyleDefaults = () => {
    if (!selectedStyle.value) {
        return;
    }

    form.pricing_form = clonePricingForm(
        selectedStyle.value.pricing_form_defaults,
    );

    if (!form.default_finish_key && selectedStyle.value.default_finish_key) {
        form.default_finish_key = selectedStyle.value.default_finish_key;
    }
};

const addSizeRow = (sectionIndex: number) => {
    form.pricing_form.sections[sectionIndex]?.sizes.push(emptySizeRow());
};

const removeSizeRow = (sectionIndex: number, sizeIndex: number) => {
    const removedKey =
        form.pricing_form.sections[sectionIndex]?.sizes[sizeIndex]?.key ?? '';
    form.pricing_form.sections[sectionIndex]?.sizes.splice(sizeIndex, 1);

    if (form.pricing_form.default_size === removedKey) {
        form.pricing_form.default_size = '';
    }
};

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
                Build templates visually in the editor and keep the board
                options understandable for admin users.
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

                <div class="brand-subtle space-y-4 rounded-3xl p-5">
                    <div class="space-y-1">
                        <h3 class="text-lg font-semibold text-foreground">
                            Board setup
                        </h3>
                        <p class="text-sm text-muted-foreground">
                            Choose the board family and style using friendly
                            labels rather than technical keys.
                        </p>
                    </div>

                    <div class="grid gap-4 md:grid-cols-4">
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
                                <option value="">No default finish</option>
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

                        <div class="grid gap-2">
                            <Label for="board_size_key">Variant size key</Label>
                            <Input
                                id="board_size_key"
                                v-model="form.board_size_key"
                                placeholder="1200x1200"
                            />
                            <InputError :message="form.errors.board_size_key" />
                        </div>
                    </div>
                </div>

                <div
                    v-if="mode === 'edit'"
                    class="brand-subtle space-y-5 rounded-3xl p-5"
                >
                    <div
                        class="flex flex-wrap items-center justify-between gap-3"
                    >
                        <div class="space-y-1">
                            <h3 class="text-lg font-semibold text-foreground">
                                Board size pricing
                            </h3>
                            <p class="text-sm text-muted-foreground">
                                Maintain the available sizes and prices for this
                                template without editing raw JSON.
                            </p>
                        </div>

                        <Button
                            type="button"
                            variant="secondary"
                            @click="resetPricingToStyleDefaults"
                        >
                            Load style defaults
                        </Button>
                    </div>

                    <div class="grid gap-2">
                        <Label for="default_size">Default size in editor</Label>
                        <select
                            id="default_size"
                            v-model="form.pricing_form.default_size"
                            class="brand-select"
                        >
                            <option value="">No default size</option>
                            <option
                                v-for="size in sizeChoices"
                                :key="size.key"
                                :value="size.key"
                            >
                                {{ size.label }}
                            </option>
                        </select>
                        <InputError
                            :message="form.errors['pricing_form.default_size']"
                        />
                    </div>

                    <div
                        v-for="(section, sectionIndex) in form.pricing_form
                            .sections"
                        :key="`${section.finish_key}-${sectionIndex}`"
                        class="rounded-3xl border border-sidebar-border/70 bg-background/70 p-4"
                    >
                        <div
                            class="mb-4 flex items-center justify-between gap-3"
                        >
                            <div>
                                <p
                                    class="text-sm font-semibold text-foreground"
                                >
                                    {{
                                        section.finish_key
                                            ? (finishOptions.find(
                                                  (option) =>
                                                      option.key ===
                                                      section.finish_key,
                                              )?.label ?? section.finish_key)
                                            : 'Standard sizes'
                                    }}
                                </p>
                                <p class="text-xs text-muted-foreground">
                                    {{
                                        section.finish_key
                                            ? 'Prices for this finish.'
                                            : 'Prices shared across the template.'
                                    }}
                                </p>
                            </div>
                        </div>

                        <div class="space-y-4">
                            <div
                                v-for="(size, sizeIndex) in section.sizes"
                                :key="`${sectionIndex}-${sizeIndex}`"
                                class="grid gap-3 rounded-2xl border border-sidebar-border/60 p-4 md:grid-cols-[0.9fr_1.4fr_0.8fr_auto]"
                            >
                                <div class="grid gap-2">
                                    <Label
                                        :for="`size-key-${sectionIndex}-${sizeIndex}`"
                                        >Size key</Label
                                    >
                                    <Input
                                        :id="`size-key-${sectionIndex}-${sizeIndex}`"
                                        v-model="size.key"
                                        placeholder="1200x1200"
                                    />
                                </div>

                                <div class="grid gap-2">
                                    <Label
                                        :for="`size-label-${sectionIndex}-${sizeIndex}`"
                                        >Visible label</Label
                                    >
                                    <Input
                                        :id="`size-label-${sectionIndex}-${sizeIndex}`"
                                        v-model="size.label"
                                        placeholder="1200mm × 1200mm"
                                    />
                                </div>

                                <div class="grid gap-2">
                                    <Label
                                        :for="`size-price-${sectionIndex}-${sizeIndex}`"
                                        >Price</Label
                                    >
                                    <Input
                                        :id="`size-price-${sectionIndex}-${sizeIndex}`"
                                        :model-value="size.price ?? ''"
                                        :disabled="size.is_poa"
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        placeholder="0"
                                        @update:model-value="
                                            (value) => {
                                                size.price =
                                                    value === ''
                                                        ? null
                                                        : Number(value);
                                            }
                                        "
                                    />
                                    <label
                                        class="flex items-center gap-2 text-xs text-muted-foreground"
                                    >
                                        <input
                                            v-model="size.is_poa"
                                            type="checkbox"
                                            class="size-4 rounded border-sidebar-border"
                                        />
                                        Price on application
                                    </label>
                                </div>

                                <div class="flex items-end">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        @click="
                                            removeSizeRow(
                                                sectionIndex,
                                                sizeIndex,
                                            )
                                        "
                                    >
                                        Remove
                                    </Button>
                                </div>
                            </div>

                            <Button
                                type="button"
                                variant="secondary"
                                @click="addSizeRow(sectionIndex)"
                            >
                                Add size
                            </Button>
                        </div>

                        <InputError
                            :message="
                                form.errors[
                                    `pricing_form.sections.${sectionIndex}.sizes`
                                ] as string | undefined
                            "
                        />
                    </div>
                </div>

                <div
                    v-else
                    class="rounded-3xl border border-dashed border-sidebar-border/70 p-5 text-sm text-muted-foreground"
                >
                    Save the template once in the editor, then return here to
                    fine-tune board sizes and prices with the structured admin
                    form.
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
                        <p v-if="mode === 'edit'">
                            The pricing panel here controls the board sizes and
                            prices the quotation flow will use.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>
