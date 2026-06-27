<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { Check, Palette } from 'lucide-vue-next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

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
        return /^#[0-9a-f]{3,8}$/i.test(value);
    }

    const probe = document.createElement('option');
    probe.style.color = value;

    return probe.style.color !== '';
}

function toHex(value: string): string {
    if (typeof document === 'undefined') {
        return /^#[0-9a-f]{6}$/i.test(value) ? value : '#3b6ea8';
    }

    const probe = document.createElement('div');
    probe.style.color = value;
    document.body.appendChild(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();

    const match = color.match(/\d+/g);

    if (!match || match.length < 3) {
        return '#3b6ea8';
    }

    return `#${match
        .slice(0, 3)
        .map((channel) => Number(channel).toString(16).padStart(2, '0'))
        .join('')}`;
}

const swatchColor = computed(() =>
    isCssColorSupported(props.modelValue) ? props.modelValue : '#3b6ea8',
);

watch(
    () => props.modelValue,
    (value) => {
        draftValue.value = value;
    },
);

function applyDraft(): void {
    const value = draftValue.value.trim();

    if (!value || !isCssColorSupported(value)) {
        draftValue.value = props.modelValue;
        return;
    }

    emit('update:modelValue', value);
    open.value = false;
}

function updateFromNative(event: Event): void {
    const input = event.target as HTMLInputElement;
    draftValue.value = input.value;
    emit('update:modelValue', input.value);
}
</script>

<template>
    <div class="relative">
        <Button
            :id="id"
            type="button"
            variant="outline"
            class="h-11 w-full justify-start gap-3 rounded-[var(--radius)] bg-background px-3 text-left font-normal"
            @click="open = !open"
        >
            <span
                class="size-5 shrink-0 rounded-[calc(var(--radius)*0.55)] border border-border shadow-sm"
                :style="{ backgroundColor: swatchColor }"
            />
            <span class="min-w-0 flex-1 truncate text-sm">{{ label }}</span>
            <Palette class="size-4 text-muted-foreground" />
        </Button>

        <div
            v-if="open"
            class="absolute top-full left-0 z-50 mt-2 w-[22rem] max-w-[calc(100vw-2rem)] rounded-[var(--radius)] border border-border bg-popover p-4 text-popover-foreground shadow-xl"
        >
            <div class="space-y-4">
                <div class="space-y-1">
                    <p class="text-sm font-semibold">{{ label }}</p>
                    <p class="text-xs text-muted-foreground">
                        Use hex, rgb(), hsl(), or the native picker.
                    </p>
                </div>
                <div class="grid gap-3 sm:grid-cols-[minmax(0,1fr)_5rem]">
                    <Input
                        v-model="draftValue"
                        type="text"
                        class="h-11"
                        @keydown.enter.prevent="applyDraft"
                        @blur="applyDraft"
                    />
                    <Input
                        :value="toHex(modelValue)"
                        type="color"
                        class="h-11 w-full cursor-pointer p-1"
                        @input="updateFromNative"
                    />
                </div>
                <div class="flex justify-end">
                    <Button
                        type="button"
                        size="sm"
                        class="gap-2"
                        @click="applyDraft"
                    >
                        <Check class="size-4" />
                        Apply
                    </Button>
                </div>
            </div>
        </div>
    </div>
</template>
