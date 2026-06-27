<script setup lang="ts">
import { Head, Link, router } from '@inertiajs/vue3';
import PageHeader from '@/components/PageHeader.vue';
import { Button } from '@/components/ui/button';
import { useAppUrl } from '@/composables/useAppUrl';
import AppLayout from '@/layouts/AppLayout.vue';
import { formatHumanDateTime } from '@/lib/dates';
import {
    create,
    destroy,
    downloadPdf,
    edit,
    index,
    show,
} from '@/routes/quotations';

defineProps<{
    quotations: {
        data: Array<{
            id: number;
            customer_name: string;
            customer_email: string | null;
            organization_name: string | null;
            delivery_address: string | null;
            status: string;
            board_type_key: string | null;
            board_style_key: string | null;
            finish_key: string | null;
            size_key: string | null;
            template_name: string | null;
            delivery_option_name: string | null;
            total: number;
            pdf_path: string | null;
            updated_at: string | null;
        }>;
        links: Array<{ url: string | null; label: string; active: boolean }>;
    };
}>();

const { appUrl, appPath } = useAppUrl();

const destroyQuotation = (quotationId: number) => {
    if (!window.confirm('Delete this quotation?')) {
        return;
    }

    router.delete(appPath(destroy({ quotation: quotationId }).url));
};
</script>

<template>
    <Head title="Quotations" />

    <AppLayout :breadcrumbs="[{ title: 'Quotations', href: appUrl(index()) }]">
        <div class="flex flex-col gap-6 p-4 md:p-6">
            <PageHeader title="Manage Quotations" description="Create and maintain board quotations from the same metadata the editor uses.">
                <template #actions>
                    <Button as-child>
                        <Link :href="appUrl(create())">New quotation</Link>
                    </Button>
                </template>
            </PageHeader>

            <div class="brand-surface overflow-x-auto p-5">
                <table class="min-w-full divide-y divide-sidebar-border/70">
                    <thead class="brand-table-head">
                    <tr class="text-left text-sm text-muted-foreground">
                        <th class="px-4 py-3 font-medium">Customer</th>
                        <th class="px-4 py-3 font-medium">Board</th>
                        <th class="px-4 py-3 font-medium">Delivery</th>
                        <th class="px-4 py-3 font-medium">Status</th>
                        <th class="px-4 py-3 font-medium">Total</th>
                        <th class="px-4 py-3 font-medium">Updated</th>
                        <th class="px-4 py-3 font-medium text-right">Actions</th>
                    </tr>
                    </thead>
                    <tbody class="divide-y divide-sidebar-border/70 text-sm">
                    <tr v-for="quotation in quotations.data" :key="quotation.id">
                        <td class="px-4 py-4">
                            <div class="space-y-1">
                                <p class="font-medium text-foreground">{{ quotation.customer_name }}</p>
                                <p class="text-muted-foreground">{{ quotation.organization_name || quotation.customer_email || 'No secondary info' }}</p>
                            </div>
                        </td>
                        <td class="px-4 py-4 text-muted-foreground">
                            {{ quotation.template_name || quotation.board_type_key || 'Unassigned' }}
                            <div class="text-xs">{{ quotation.board_style_key || quotation.finish_key || quotation.size_key || '' }}</div>
                        </td>
                        <td class="px-4 py-4 text-muted-foreground">{{ quotation.delivery_option_name || 'No delivery' }}</td>
                        <td class="px-4 py-4">
                            <span class="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">{{ quotation.status }}</span>
                        </td>
                        <td class="px-4 py-4 font-medium text-foreground">GBP {{ quotation.total.toFixed(2) }}</td>
                        <td class="px-4 py-4 text-muted-foreground">{{ formatHumanDateTime(quotation.updated_at) }}</td>
                        <td class="px-4 py-4">
                            <div class="flex justify-end gap-2">
                                <Button size="sm" variant="secondary" as-child>
                                    <Link :href="appUrl(show({ quotation: quotation.id }))">View</Link>
                                </Button>
                                <Button v-if="quotation.pdf_path" size="sm" variant="secondary" as-child>
                                    <a :href="appPath(downloadPdf({ quotation: quotation.id }).url)">PDF</a>
                                </Button>
                                <Button size="sm" variant="secondary" as-child>
                                    <Link :href="appUrl(edit({ quotation: quotation.id }))">Edit</Link>
                                </Button>
                                <Button size="sm" variant="outline" @click="destroyQuotation(quotation.id)">Delete</Button>
                            </div>
                        </td>
                    </tr>
                    </tbody>
                </table>
            </div>
        </div>
    </AppLayout>
</template>
