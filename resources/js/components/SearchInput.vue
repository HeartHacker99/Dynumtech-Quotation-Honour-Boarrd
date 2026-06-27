<script setup lang="ts">
defineOptions({
    inheritAttrs: false,
});

import { Search } from 'lucide-vue-next';
import { computed, useAttrs } from 'vue';
import { Input } from '@/components/ui/input';

type Props = {
    modelValue: string;
    placeholder?: string;
};

const props = withDefaults(defineProps<Props>(), {
    placeholder: 'Search',
});

const emit = defineEmits<{
    'update:modelValue': [value: string];
}>();

const attrs = useAttrs();

const forwardedAttrs = computed(() => {
    const { class: _class, ...rest } = attrs;

    return rest;
});

const inputClass = computed(() => ['pl-9', attrs.class]);
</script>

<template>
    <div class="relative">
        <Search
            class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        />

        <Input
            v-bind="forwardedAttrs"
            :model-value="props.modelValue"
            :placeholder="props.placeholder"
            :class="inputClass"
            @update:model-value="emit('update:modelValue', String($event ?? ''))"
        />
    </div>
</template>
