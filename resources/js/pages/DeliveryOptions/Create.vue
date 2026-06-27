<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import DeliveryOptionForm from '@/components/delivery-options/DeliveryOptionForm.vue';
import { useAppUrl } from '@/composables/useAppUrl';
import AppLayout from '@/layouts/AppLayout.vue';
import { create, index } from '@/routes/delivery-options';

const { appUrl } = useAppUrl();
</script>

<template>
    <Head title="Create Delivery Option" />

    <AppLayout :breadcrumbs="[{ title: 'Delivery Options', href: appUrl(index()) }, { title: 'Create', href: appUrl(create()) }]">
        <div class="mx-auto max-w-4xl p-4 md:p-6">
            <DeliveryOptionForm mode="create" />
        </div>
    </AppLayout>
</template>
