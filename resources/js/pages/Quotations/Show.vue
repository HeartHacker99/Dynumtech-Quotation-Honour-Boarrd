<script setup lang="ts">
import { Head, Link } from '@inertiajs/vue3';
import PageHeader from '@/components/PageHeader.vue';
import { Button } from '@/components/ui/button';
import { useAppUrl } from '@/composables/useAppUrl';
import AppLayout from '@/layouts/AppLayout.vue';
import { formatHumanDateTime } from '@/lib/dates';
import { edit, index } from '@/routes/quotations';

defineProps<{
    quotation: {
        id: number;
        customer_name: string;
        customer_email: string | null;
        customer_phone: string | null;
        organization_name: string | null;
        delivery_address: string | null;
        status: string;
        board_type_key: string | null;
        board_style_key: string | null;
        finish_key: string | null;
        size_key: string | null;
        extras: Record<string, unknown> | null;
        base_total: number;
        extras_total: number;
        delivery_total: number;
        total: number;
        template_name: string | null;
        delivery_option_name: string | null;
        quote_payload: Record<string, unknown> | null;
        preview_image_url: string | null;
        pdf_download_url: string | null;
        updated_at: string | null;
    };
}>();

const { appUrl } = useAppUrl();

const formatCurrency = (value: number) =>
    new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' }).format(value);
</script>

<template>
    <Head title="Quotation Detail" />

    <AppLayout :breadcrumbs="[{ title: 'Quotations', href: appUrl(index()) }, { title: `Quotation #${quotation.id}`, href: '#' }]">
        <div class="flex flex-col gap-6 p-4 md:p-6">
            <PageHeader :title="`Quotation #${quotation.id}`" description="Stored quotation details and the generated PDF for admin review.">
                <template #actions>
                    <Button variant="secondary" as-child>
                        <Link :href="appUrl(edit({ quotation: quotation.id }))">Edit</Link>
                    </Button>
                    <Button v-if="quotation.pdf_download_url" as-child>
                        <a :href="quotation.pdf_download_url">Download PDF</a>
                    </Button>
                </template>
            </PageHeader>

            <div class="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
                <div class="brand-surface space-y-5 p-6">
                    <div class="grid gap-4 md:grid-cols-2">
                        <div>
                            <p class="text-sm text-muted-foreground">Customer</p>
                            <p class="font-semibold text-foreground">{{ quotation.customer_name }}</p>
                        </div>
                        <div>
                            <p class="text-sm text-muted-foreground">Organization</p>
                            <p class="font-semibold text-foreground">{{ quotation.organization_name || 'Not provided' }}</p>
                        </div>
                        <div>
                            <p class="text-sm text-muted-foreground">Email</p>
                            <p class="font-semibold text-foreground">{{ quotation.customer_email || 'Not provided' }}</p>
                        </div>
                        <div>
                            <p class="text-sm text-muted-foreground">Phone</p>
                            <p class="font-semibold text-foreground">{{ quotation.customer_phone || 'Not provided' }}</p>
                        </div>
                    </div>

                    <div class="grid gap-4 md:grid-cols-2">
                        <div>
                            <p class="text-sm text-muted-foreground">Board</p>
                            <p class="font-semibold text-foreground">{{ quotation.template_name || quotation.board_type_key || 'Unassigned' }}</p>
                            <p class="text-sm text-muted-foreground">{{ quotation.board_style_key || 'No style' }}</p>
                        </div>
                        <div>
                            <p class="text-sm text-muted-foreground">Finish / Size</p>
                            <p class="font-semibold text-foreground">{{ quotation.finish_key || 'No finish' }}</p>
                            <p class="text-sm text-muted-foreground">{{ quotation.size_key || 'No size' }}</p>
                        </div>
                        <div>
                            <p class="text-sm text-muted-foreground">Delivery</p>
                            <p class="font-semibold text-foreground">{{ quotation.delivery_option_name || 'No delivery' }}</p>
                        </div>
                        <div>
                            <p class="text-sm text-muted-foreground">Status</p>
                            <p class="font-semibold capitalize text-foreground">{{ quotation.status }}</p>
                        </div>
                    </div>

                    <div>
                        <p class="text-sm text-muted-foreground">Delivery address</p>
                        <p class="whitespace-pre-line font-medium text-foreground">{{ quotation.delivery_address || 'Not provided' }}</p>
                    </div>

                    <div>
                        <p class="text-sm text-muted-foreground">Updated</p>
                        <p class="font-medium text-foreground">{{ formatHumanDateTime(quotation.updated_at) }}</p>
                    </div>
                </div>

                <div class="space-y-6">
                    <div class="brand-surface space-y-4 p-6">
                        <h3 class="text-lg font-semibold text-foreground">Stored preview</h3>
                        <img
                            v-if="quotation.preview_image_url"
                            :src="quotation.preview_image_url"
                            alt="Quotation preview"
                            class="w-full rounded-2xl border border-sidebar-border/70 bg-white object-contain p-4"
                        >
                        <p v-else class="text-sm text-muted-foreground">No preview image stored for this quotation.</p>
                    </div>

                    <div class="brand-surface space-y-3 p-6">
                        <h3 class="text-lg font-semibold text-foreground">Pricing</h3>
                        <div class="flex items-center justify-between text-sm"><span class="text-muted-foreground">Base</span><strong>{{ formatCurrency(quotation.base_total) }}</strong></div>
                        <div class="flex items-center justify-between text-sm"><span class="text-muted-foreground">Extras</span><strong>{{ formatCurrency(quotation.extras_total) }}</strong></div>
                        <div class="flex items-center justify-between text-sm"><span class="text-muted-foreground">Delivery</span><strong>{{ formatCurrency(quotation.delivery_total) }}</strong></div>
                        <div class="flex items-center justify-between border-t border-sidebar-border/70 pt-3 text-base"><span>Total</span><strong>{{ formatCurrency(quotation.total) }}</strong></div>
                    </div>
                </div>
            </div>
        </div>
    </AppLayout>
</template>
