<script setup lang="ts">
import { Head, Link, router } from '@inertiajs/vue3';
import PageHeader from '@/components/PageHeader.vue';
import { Button } from '@/components/ui/button';
import { useAppUrl } from '@/composables/useAppUrl';
import AppLayout from '@/layouts/AppLayout.vue';
import { formatHumanDateTime } from '@/lib/dates';
import { create, destroy, edit, index } from '@/routes/delivery-options';

defineProps<{
    deliveryOptions: Array<{
        id: number;
        name: string;
        distance_label: string | null;
        description: string | null;
        price: number;
        is_active: boolean;
        updated_at: string | null;
    }>;
}>();

const { appUrl, appPath } = useAppUrl();

const destroyDeliveryOption = (deliveryOptionId: number) => {
    if (!window.confirm('Delete this delivery option?')) {
        return;
    }

    router.delete(appPath(destroy({ delivery_option: deliveryOptionId }).url));
};
</script>

<template>
    <Head title="Delivery Options" />

    <AppLayout :breadcrumbs="[{ title: 'Delivery Options', href: appUrl(index()) }]">
        <div class="flex flex-col gap-6 p-4 md:p-6">
            <PageHeader title="Delivery Options" description="Manage delivery pricing used by both quotations and the editor sidebar.">
                <template #actions>
                    <Button as-child>
                        <Link :href="appUrl(create())">Add delivery option</Link>
                    </Button>
                </template>
            </PageHeader>

            <div class="brand-surface overflow-x-auto p-5">
                <table class="min-w-full divide-y divide-sidebar-border/70">
                    <thead class="brand-table-head">
                    <tr class="text-left text-sm text-muted-foreground">
                        <th class="px-4 py-3 font-medium">Name</th>
                        <th class="px-4 py-3 font-medium">Distance label</th>
                        <th class="px-4 py-3 font-medium">Price</th>
                        <th class="px-4 py-3 font-medium">Active</th>
                        <th class="px-4 py-3 font-medium">Updated</th>
                        <th class="px-4 py-3 font-medium text-right">Actions</th>
                    </tr>
                    </thead>
                    <tbody class="divide-y divide-sidebar-border/70 text-sm">
                    <tr v-for="deliveryOption in deliveryOptions" :key="deliveryOption.id">
                        <td class="px-4 py-4 font-medium text-foreground">{{ deliveryOption.name }}</td>
                        <td class="px-4 py-4 text-muted-foreground">{{ deliveryOption.distance_label || '-' }}</td>
                        <td class="px-4 py-4 text-foreground">GBP {{ deliveryOption.price.toFixed(2) }}</td>
                        <td class="px-4 py-4 text-muted-foreground">{{ deliveryOption.is_active ? 'Yes' : 'No' }}</td>
                        <td class="px-4 py-4 text-muted-foreground">{{ formatHumanDateTime(deliveryOption.updated_at) }}</td>
                        <td class="px-4 py-4">
                            <div class="flex justify-end gap-2">
                                <Button size="sm" variant="secondary" as-child>
                                    <Link :href="appUrl(edit({ delivery_option: deliveryOption.id }))">Edit</Link>
                                </Button>
                                <Button size="sm" variant="outline" @click="destroyDeliveryOption(deliveryOption.id)">Delete</Button>
                            </div>
                        </td>
                    </tr>
                    </tbody>
                </table>
            </div>
        </div>
    </AppLayout>
</template>
