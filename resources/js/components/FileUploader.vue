<script setup lang="ts">
import { computed } from 'vue';
import InputError from '@/components/InputError.vue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type Props = {
    id: string;
    label: string;
    modelValue: File | null;
    previewUrl?: string | null;
    error?: string;
    helpText?: string;
};

const props = withDefaults(defineProps<Props>(), {
    previewUrl: null,
    error: undefined,
    helpText: '',
});

const emit = defineEmits<{
    'update:modelValue': [value: File | null];
    remove: [];
}>();

const fileName = computed(() => props.modelValue?.name ?? null);

const onChange = (event: Event) => {
    const target = event.target as HTMLInputElement;
    emit('update:modelValue', target.files?.[0] ?? null);
};
</script>

<template>
    <div class="grid gap-3">
        <div class="flex items-center justify-between gap-3">
            <Label :for="id">{{ label }}</Label>
            <Button
                v-if="previewUrl || modelValue"
                type="button"
                variant="ghost"
                size="sm"
                @click="$emit('remove')"
            >
                Remove
            </Button>
        </div>

        <div
            class="flex items-center gap-4 rounded-xl border border-dashed border-sidebar-border/80 bg-muted/20 p-4"
        >
            <div
                class="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-muted"
            >
                <img
                    v-if="previewUrl"
                    :src="previewUrl"
                    :alt="label"
                    class="size-full object-cover"
                />
                <span v-else class="text-xs font-medium text-muted-foreground">
                    No file
                </span>
            </div>

            <div class="min-w-0 flex-1 space-y-2">
                <Input
                    :id="id"
                    type="file"
                    accept="image/*"
                    @change="onChange"
                />
                <p v-if="fileName" class="truncate text-sm text-foreground">
                    {{ fileName }}
                </p>
                <p v-else-if="helpText" class="text-sm text-muted-foreground">
                    {{ helpText }}
                </p>
            </div>
        </div>

        <InputError :message="error" />
    </div>
</template>
