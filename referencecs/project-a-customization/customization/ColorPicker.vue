<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

const props = defineProps<{
    modelValue: string;
    label: string;
    id?: string;
}>();

const emit = defineEmits<{
    'update:modelValue': [string];
}>();

const open = ref(false);
const draftValue = ref(props.modelValue);

function isCssColorSupported(value: string): boolean {
    if (typeof document === 'undefined') {
        return false;
    }

    const probe = document.createElement('option');
    probe.style.color = '';
    probe.style.color = value;

    return probe.style.color !== '';
}

function normalizeColor(value: string): string {
    const trimmed = value.trim();

    return trimmed === '' ? props.modelValue : trimmed;
}

function toHex(value: string): string {
    if (typeof document === 'undefined') {
        return '#f15b25';
    }

    const probe = document.createElement('div');
    probe.style.color = '#000000';
    probe.style.color = value;
    probe.style.display = 'none';
    document.body.appendChild(probe);

    const computed = getComputedStyle(probe).color;
    probe.remove();
    const match = computed.match(/\d+/g);

    if (!match || match.length < 3) {
        return '#f15b25';
    }

    const [red, green, blue] = match.slice(0, 3).map((component) => Number.parseInt(component, 10));
    const toHexChannel = (channel: number): string => channel.toString(16).padStart(2, '0');

    return `#${toHexChannel(red)}${toHexChannel(green)}${toHexChannel(blue)}`;
}

const swatchColor = computed(() => {
    if (isCssColorSupported(props.modelValue)) {
        return props.modelValue;
    }

    return '#f15b25';
});

watch(
    () => props.modelValue,
    (value) => {
        draftValue.value = value;
    },
);

function applyDraft(): void {
    const nextValue = normalizeColor(draftValue.value);
    draftValue.value = nextValue;
    emit('update:modelValue', nextValue);
}

function updateFromColorPicker(value: string): void {
    draftValue.value = value;
    emit('update:modelValue', value);
}

function handleColorInput(event: Event): void {
    const input = event.target as HTMLInputElement | null;

    if (!input) {
        return;
    }

    updateFromColorPicker(input.value);
}
</script>

<template>
    <Popover v-model:open="open">
        <PopoverTrigger as-child>
            <Button
                :id="id"
                type="button"
                variant="outline"
                class="h-11 w-full justify-start gap-3 rounded-xl border-border/70 bg-background px-3 text-left font-normal shadow-sm"
            >
                <span
                    class="size-5 shrink-0 rounded-md border border-border/70 shadow-sm"
                    :style="{ backgroundColor: swatchColor }"
                />
                <span class="min-w-0 flex-1 truncate text-sm text-foreground">
                    {{ label }}
                </span>
                <span class="shrink-0 text-xs uppercase tracking-wide text-muted-foreground">
                    {{ modelValue }}
                </span>
            </Button>
        </PopoverTrigger>

        <PopoverContent class="w-[22rem] max-w-[calc(100vw-1rem)] p-4">
            <div class="space-y-4">
                <div class="space-y-1">
                    <p class="text-sm font-semibold text-foreground">{{ label }}</p>
                    <p class="text-xs text-muted-foreground">Pick a swatch or paste a hex, rgb, or hsl value.</p>
                </div>

                <div class="grid gap-3 sm:grid-cols-[minmax(0,1fr)_5rem]">
                    <Input
                        v-model="draftValue"
                        type="text"
                        class="h-11"
                        @blur="applyDraft"
                        @keydown.enter.prevent="applyDraft"
                    />
                    <Input
                        :value="toHex(modelValue)"
                        type="color"
                        class="h-11 w-full cursor-pointer rounded-lg p-1"
                        @input="handleColorInput"
                    />
                </div>
            </div>
        </PopoverContent>
    </Popover>
</template>
