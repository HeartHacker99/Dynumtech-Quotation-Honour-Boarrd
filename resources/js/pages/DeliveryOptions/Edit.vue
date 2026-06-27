<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import DeliveryOptionForm from '@/components/delivery-options/DeliveryOptionForm.vue';
import { useAppUrl } from '@/composables/useAppUrl';
import AppLayout from '@/layouts/AppLayout.vue';
import { index } from '@/routes/delivery-options';

defineProps<{
    deliveryOption: {
        id: number;
        name: string;
        distance_label: string | null;
        description: string | null;
        price: number;
        is_active: boolean;
    };
}>();

const { appUrl } = useAppUrl();
</script>

<template>
    <Head title="Edit Delivery Option" />

    <AppLayout :breadcrumbs="[{ title: 'Delivery Options', href: appUrl(index()) }, { title: 'Edit', href: '#' }]">
        <div class="mx-auto max-w-4xl p-4 md:p-6">
            <DeliveryOptionForm mode="edit" :delivery-option="deliveryOption" />
        </div>
    </AppLayout>
</template>
