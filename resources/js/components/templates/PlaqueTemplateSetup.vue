<script setup lang="ts">
import { computed } from 'vue';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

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
    presentation?: {
        styleKey: string;
        finishKey: string;
        materialKey: string;
        sizeKey: string;
        orientation: 'portrait' | 'landscape';
        engravingKey: string;
    };
};

type SelectionOption = {
    value: string;
    label: string;
};

type SizePreset = {
    value: string;
    label: string;
    width: number;
    height: number;
};

const props = defineProps<{
    schema: PlaqueTemplateSchema;
    editableZones: PlaqueEditableZone[];
    errors?: Record<string, string | undefined>;
}>();

const emit = defineEmits<{
    'update:schema': [value: PlaqueTemplateSchema];
    'update:editableZones': [value: PlaqueEditableZone[]];
}>();

const styles: SelectionOption[] = [
    { value: 'classic-engraved', label: 'Classic engraved' },
    { value: 'modern-presentation', label: 'Modern presentation' },
    { value: 'premium-heritage', label: 'Premium heritage' },
];

const finishes: SelectionOption[] = [
    { value: 'gold', label: 'Gold' },
    { value: 'silver', label: 'Silver' },
    { value: 'bronze', label: 'Bronze' },
    { value: 'black', label: 'Black' },
    { value: 'custom', label: 'Custom' },
];

const materials: SelectionOption[] = [
    { value: 'wood', label: 'Wood' },
    { value: 'black_wood', label: 'Black wood' },
    { value: 'walnut', label: 'Walnut' },
    { value: 'gold_plate', label: 'Gold plate' },
    { value: 'silver_plate', label: 'Silver plate' },
];

const engravingOptions: SelectionOption[] = [
    { value: 'standard', label: 'Standard engraving' },
    { value: 'logo-text', label: 'Logo + text' },
    { value: 'photo-text', label: 'Photo + text' },
    { value: 'custom', label: 'Custom' },
];

const sizePresets: SizePreset[] = [
    { value: 'compact', label: 'Compact', width: 720, height: 460 },
    { value: 'standard', label: 'Standard', width: 800, height: 520 },
    { value: 'statement', label: 'Statement', width: 960, height: 620 },
];

const defaultZones = (): PlaqueEditableZone[] => [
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

const cloneSchema = (schema: PlaqueTemplateSchema): PlaqueTemplateSchema =>
    JSON.parse(JSON.stringify(schema)) as PlaqueTemplateSchema;

const updateSchema = (
    updater: (schema: PlaqueTemplateSchema) => PlaqueTemplateSchema,
): void => {
    emit('update:schema', updater(cloneSchema(props.schema)));
};

const ensurePresentation = () => ({
    styleKey: props.schema.presentation?.styleKey ?? styles[0].value,
    finishKey: props.schema.presentation?.finishKey ?? finishes[0].value,
    materialKey: props.schema.presentation?.materialKey ?? materials[2].value,
    sizeKey: props.schema.presentation?.sizeKey ?? sizePresets[1].value,
    orientation: props.schema.presentation?.orientation ?? 'portrait',
    engravingKey:
        props.schema.presentation?.engravingKey ?? engravingOptions[0].value,
});

const currentPresentation = computed(() => ensurePresentation());

const updatePresentation = (patch: Partial<PlaqueTemplateSchema['presentation']>) => {
    const next = { ...ensurePresentation(), ...patch };
    const selectedSize =
        sizePresets.find((sizePreset) => sizePreset.value === next.sizeKey) ??
        sizePresets[1];
    const orientation = next.orientation ?? 'portrait';
    const width = orientation === 'landscape' ? selectedSize.height : selectedSize.width;
    const height = orientation === 'landscape' ? selectedSize.width : selectedSize.height;
    const zones = defaultZones();

    updateSchema((schema) => {
        schema.presentation = next;
        schema.surface = {
            ...schema.surface,
            width,
            height,
            unit: 'px',
        };
        schema.safeArea = {
            x: Math.round(width * 0.075),
            y: Math.round(height * 0.075),
            width: Math.round(width * 0.85),
            height: Math.round(height * 0.76),
        };
        schema.engravingArea = {
            x: Math.round(width * 0.11),
            y: Math.round(height * 0.14),
            width: Math.round(width * 0.78),
            height: Math.round(height * 0.5),
        };
        schema.editableZones = zones;
        schema.materialOptions = [next.materialKey];
        return schema;
    });

    emit('update:editableZones', zones);
};

const zoneCountLabel = computed(() =>
    props.editableZones.length === 1
        ? '1 editable zone is configured behind the scenes for the editor canvas.'
        : `${props.editableZones.length} editable zones are configured behind the scenes for the editor canvas.`,
);
</script>

<template>
    <div class="brand-subtle space-y-5 rounded-3xl p-5">
        <div class="space-y-1">
            <h3 class="text-lg font-semibold text-foreground">
                Plaque Template Setup
            </h3>
            <p class="text-sm text-muted-foreground">
                Choose a readable plaque preset. The layout calibration stays
                hidden and is filled automatically.
            </p>
        </div>

        <div class="grid gap-4 md:grid-cols-2">
            <div class="grid gap-2">
                <Label for="plaque_style">Template style</Label>
                <select
                    id="plaque_style"
                    :value="currentPresentation.styleKey"
                    class="brand-select"
                    @change="
                        (event) =>
                            updatePresentation({
                                styleKey: (event.target as HTMLSelectElement).value,
                            })
                    "
                >
                    <option v-for="option in styles" :key="option.value" :value="option.value">
                        {{ option.label }}
                    </option>
                </select>
            </div>

            <div class="grid gap-2">
                <Label for="plaque_finish">Finish</Label>
                <select
                    id="plaque_finish"
                    :value="currentPresentation.finishKey"
                    class="brand-select"
                    @change="
                        (event) =>
                            updatePresentation({
                                finishKey: (event.target as HTMLSelectElement).value,
                            })
                    "
                >
                    <option v-for="option in finishes" :key="option.value" :value="option.value">
                        {{ option.label }}
                    </option>
                </select>
            </div>

            <div class="grid gap-2">
                <Label for="plaque_material">Material</Label>
                <select
                    id="plaque_material"
                    :value="currentPresentation.materialKey"
                    class="brand-select"
                    @change="
                        (event) =>
                            updatePresentation({
                                materialKey: (event.target as HTMLSelectElement).value,
                            })
                    "
                >
                    <option
                        v-for="option in materials"
                        :key="option.value"
                        :value="option.value"
                    >
                        {{ option.label }}
                    </option>
                </select>
            </div>

            <div class="grid gap-2">
                <Label for="plaque_size">Size preset</Label>
                <select
                    id="plaque_size"
                    :value="currentPresentation.sizeKey"
                    class="brand-select"
                    @change="
                        (event) =>
                            updatePresentation({
                                sizeKey: (event.target as HTMLSelectElement).value,
                            })
                    "
                >
                    <option
                        v-for="option in sizePresets"
                        :key="option.value"
                        :value="option.value"
                    >
                        {{ option.label }}
                    </option>
                </select>
            </div>

            <div class="grid gap-2">
                <Label for="plaque_orientation">Orientation</Label>
                <select
                    id="plaque_orientation"
                    :value="currentPresentation.orientation"
                    class="brand-select"
                    @change="
                        (event) =>
                            updatePresentation({
                                orientation: (event.target as HTMLSelectElement)
                                    .value as 'portrait' | 'landscape',
                            })
                    "
                >
                    <option value="portrait">Portrait</option>
                    <option value="landscape">Landscape</option>
                </select>
            </div>

            <div class="grid gap-2">
                <Label for="plaque_engraving">Engraving style</Label>
                <select
                    id="plaque_engraving"
                    :value="currentPresentation.engravingKey"
                    class="brand-select"
                    @change="
                        (event) =>
                            updatePresentation({
                                engravingKey: (event.target as HTMLSelectElement).value,
                            })
                    "
                >
                    <option
                        v-for="option in engravingOptions"
                        :key="option.value"
                        :value="option.value"
                    >
                        {{ option.label }}
                    </option>
                </select>
            </div>
        </div>

        <div class="rounded-2xl border border-border/70 bg-background/70 p-4 text-sm text-muted-foreground">
            Hidden calibration values are saved automatically for the editor
            canvas. The visible form stays focused on the customer-facing
            choices.
        </div>

        <div class="rounded-2xl border border-dashed border-border/70 bg-background/70 px-4 py-3 text-sm text-muted-foreground">
            {{ zoneCountLabel }}
        </div>
    </div>
</template>
