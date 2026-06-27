<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import QuotationForm from '@/components/quotations/QuotationForm.vue';
import { useAppUrl } from '@/composables/useAppUrl';
import AppLayout from '@/layouts/AppLayout.vue';
import { index } from '@/routes/quotations';

defineProps<{
    quotation: Record<string, unknown>;
    templates: Array<Record<string, unknown>>;
    deliveryOptions: Array<Record<string, unknown>>;
}>();

const { appUrl } = useAppUrl();
</script>

<template>
    <Head title="Edit Quotation" />

    <AppLayout :breadcrumbs="[{ title: 'Quotations', href: appUrl(index()) }, { title: 'Edit', href: '#' }]">
        <div class="p-4 md:p-6">
            <QuotationForm mode="edit" :quotation="quotation as never" :templates="templates as never" :delivery-options="deliveryOptions as never" />
        </div>
    </AppLayout>
</template>
