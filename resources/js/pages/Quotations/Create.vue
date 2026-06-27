<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import QuotationForm from '@/components/quotations/QuotationForm.vue';
import { useAppUrl } from '@/composables/useAppUrl';
import AppLayout from '@/layouts/AppLayout.vue';
import { create, index } from '@/routes/quotations';

defineProps<{
    templates: Array<Record<string, unknown>>;
    deliveryOptions: Array<Record<string, unknown>>;
}>();

const { appUrl } = useAppUrl();
</script>

<template>
    <Head title="Create Quotation" />

    <AppLayout :breadcrumbs="[{ title: 'Quotations', href: appUrl(index()) }, { title: 'Create', href: appUrl(create()) }]">
        <div class="p-4 md:p-6">
            <QuotationForm mode="create" :templates="templates as never" :delivery-options="deliveryOptions as never" />
        </div>
    </AppLayout>
</template>
