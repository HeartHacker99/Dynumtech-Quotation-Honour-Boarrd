<script setup lang="ts">
import { computed } from 'vue';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

type Props = {
    label: string;
    value: number | string;
    description: string;
    icon?: unknown;
};

const props = defineProps<Props>();

const displayValue = computed(() =>
    typeof props.value === 'number' ? props.value.toLocaleString() : props.value,
);
</script>

<template>
    <Card class="brand-surface border-0 shadow-none">
        <CardHeader class="flex flex-row items-start justify-between gap-4 space-y-0 px-6 pb-4 pt-6">
            <div class="space-y-1">
                <p class="text-[0.96rem] font-medium text-muted-foreground">{{ label }}</p>
                <CardTitle class="text-[2.1rem] font-semibold tracking-[-0.03em] md:text-[2.35rem]">
                    {{ displayValue }}
                </CardTitle>
            </div>
            <div
                v-if="icon"
                class="flex size-13 items-center justify-center rounded-[1.35rem] bg-primary/12 text-primary"
            >
                <component :is="icon" class="size-6" />
            </div>
        </CardHeader>
        <CardContent class="px-6 pb-6 pt-0">
            <p class="text-[0.96rem] leading-7 text-muted-foreground">{{ description }}</p>
        </CardContent>
    </Card>
</template>
