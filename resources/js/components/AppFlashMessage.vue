<script setup lang="ts">
import { usePage } from '@inertiajs/vue3';
import { CheckCircle2, TriangleAlert } from 'lucide-vue-next';
import { computed } from 'vue';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

type FlashPayload = {
    status?: string | null;
    error?: string | null;
    message?: string | null;
};

const page = usePage<{ flash?: FlashPayload }>();

const flash = computed(() => page.props.flash ?? {});

const message = computed(
    () => flash.value.error || flash.value.status || flash.value.message || '',
);
const isError = computed(() => Boolean(flash.value.error));
const title = computed(() =>
    isError.value ? 'Something went wrong' : 'Success',
);
</script>

<template>
    <Alert
        v-if="message"
        :variant="isError ? 'destructive' : 'default'"
        class="mb-5"
    >
        <TriangleAlert v-if="isError" class="size-4" />
        <CheckCircle2 v-else class="size-4 text-primary" />
        <AlertTitle>{{ title }}</AlertTitle>
        <AlertDescription>
            {{ message }}
        </AlertDescription>
    </Alert>
</template>
