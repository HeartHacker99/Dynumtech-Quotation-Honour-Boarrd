<script setup lang="ts">
import { useForm } from '@inertiajs/vue3';
import { computed, watch } from 'vue';
import InputError from '@/components/InputError.vue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAppUrl } from '@/composables/useAppUrl';
import { index, store, update } from '@/routes/quotations';

type TemplateOption = {
    id: number;
    name: string;
    board_type_key: string | null;
    board_style_key: string | null;
    default_finish_key: string | null;
    pricing_data: Record<string, unknown> | null;
};

type DeliveryOption = { id: number; name: string; price: number };

type QuotationRecord = {
    id: number;
    template_id: number | null;
    delivery_option_id: number | null;
    customer_name: string;
    customer_email: string | null;
    customer_phone: string | null;
    organization_name: string | null;
    status: string;
    board_type_key: string | null;
    board_style_key: string | null;
    finish_key: string | null;
    size_key: string | null;
    extras: Record<string, unknown> | null;
    delivery_address?: string | null;
};

const props = defineProps<{
    mode: 'create' | 'edit';
    templates: TemplateOption[];
    deliveryOptions: DeliveryOption[];
    quotation?: QuotationRecord;
}>();

const { appPath, appUrl } = useAppUrl();

const form = useForm({
    template_id: props.quotation?.template_id?.toString() ?? '',
    delivery_option_id: props.quotation?.delivery_option_id?.toString() ?? '',
    customer_name: props.quotation?.customer_name ?? '',
    customer_email: props.quotation?.customer_email ?? '',
    customer_phone: props.quotation?.customer_phone ?? '',
    organization_name: props.quotation?.organization_name ?? '',
    status: props.quotation?.status ?? 'draft',
    board_type_key: props.quotation?.board_type_key ?? '',
    board_style_key: props.quotation?.board_style_key ?? '',
    finish_key: props.quotation?.finish_key ?? '',
    size_key: props.quotation?.size_key ?? '',
    delivery_address: props.quotation?.delivery_address ?? '',
    extras: (props.quotation?.extras ?? {}) as Record<string, unknown>,
});

const selectedTemplate = computed(() =>
    props.templates.find((template) => template.id.toString() === form.template_id) ?? null,
);

const pricingData = computed(() => {
    const pricing = selectedTemplate.value?.pricing_data;

    return pricing && typeof pricing === 'object' ? pricing as Record<string, unknown> : {};
});

const finishEntries = computed(() => {
    const finishes = pricingData.value.finishes;

    return finishes && typeof finishes === 'object'
        ? Object.entries(finishes as Record<string, { name?: string }>).map(([key, finish]) => ({
            key,
            label: finish?.name ?? key,
        }))
        : [];
});

const sizeEntries = computed(() => {
    const sizesByFinish = pricingData.value.sizes_by_finish as Record<string, Record<string, { label?: string; price?: number | string }>> | undefined;
    const sizes = pricingData.value.sizes as Record<string, { label?: string; price?: number | string }> | undefined;
    const resolvedSizes = sizesByFinish?.[form.finish_key] ?? (sizesByFinish ? Object.values(sizesByFinish)[0] : sizes);

    return Object.entries(resolvedSizes ?? {}).map(([key, size]) => ({
        key,
        label: size?.label ?? key,
        price: size?.price ?? 0,
    }));
});

const extraEntries = computed(() => {
    const extras = pricingData.value.extras;

    return Array.isArray(extras)
        ? extras.map((extra) => extra as { key: string; label: string; price: number; type?: string; unitLabel?: string })
        : [];
});

const selectedDeliveryOption = computed(() =>
    props.deliveryOptions.find((deliveryOption) => deliveryOption.id.toString() === form.delivery_option_id) ?? null,
);

const quoteTotals = computed(() => {
    const size = sizeEntries.value.find((entry) => entry.key === form.size_key);
    const baseTotal = typeof size?.price === 'number' ? size.price : Number(size?.price ?? 0);

    const extrasTotal = extraEntries.value.reduce((total, extra) => {
        const rawValue = form.extras[extra.key];
        const quantity = extra.type === 'quantity'
            ? Math.max(0, Number(rawValue || 0))
            : (rawValue ? 1 : 0);

        return total + quantity * Number(extra.price || 0);
    }, 0);

    const deliveryTotal = selectedDeliveryOption.value?.price ?? 0;

    return { baseTotal, extrasTotal, deliveryTotal, total: baseTotal + extrasTotal + deliveryTotal };
});

watch(selectedTemplate, (template) => {
    if (!template) {
return;
}

    form.board_type_key = template.board_type_key ?? '';
    form.board_style_key = template.board_style_key ?? '';

    if (!form.finish_key) {
        form.finish_key = template.default_finish_key ?? '';
    }
}, { immediate: true });

watch(finishEntries, (entries) => {
    if (!entries.length) {
        form.finish_key = '';

        return;
    }

    if (!entries.find((entry) => entry.key === form.finish_key)) {
        form.finish_key = entries[0].key;
    }
}, { immediate: true });

watch(sizeEntries, (entries) => {
    if (!entries.length) {
        form.size_key = '';

        return;
    }

    if (!entries.find((entry) => entry.key === form.size_key)) {
        form.size_key = entries[0].key;
    }
}, { immediate: true });

const submit = () => {
    const payload = {
        ...form.data(),
        template_id: form.template_id ? Number(form.template_id) : null,
        delivery_option_id: form.delivery_option_id ? Number(form.delivery_option_id) : null,
    };

    if (props.mode === 'create') {
        form.transform(() => payload).post(appPath(store().url));

        return;
    }

    form.transform(() => payload).put(appPath(update({ quotation: props.quotation!.id }).url));
};

const formatCurrency = (value: number) =>
    new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' }).format(value);
</script>

<template>
    <form class="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]" @submit.prevent="submit">
        <div class="brand-surface space-y-6 p-6">
            <div class="grid gap-4 md:grid-cols-2">
                <div class="grid gap-2">
                    <Label for="customer_name">Customer name</Label>
                    <Input id="customer_name" v-model="form.customer_name" />
                    <InputError :message="form.errors.customer_name" />
                </div>

                <div class="grid gap-2">
                    <Label for="organization_name">Organization name</Label>
                    <Input id="organization_name" v-model="form.organization_name" />
                    <InputError :message="form.errors.organization_name" />
                </div>

                <div class="grid gap-2">
                    <Label for="customer_email">Email</Label>
                    <Input id="customer_email" v-model="form.customer_email" type="email" />
                    <InputError :message="form.errors.customer_email" />
                </div>

                <div class="grid gap-2">
                    <Label for="customer_phone">Phone</Label>
                    <Input id="customer_phone" v-model="form.customer_phone" />
                    <InputError :message="form.errors.customer_phone" />
                </div>
            </div>

            <div class="grid gap-4 md:grid-cols-2">
                <div class="grid gap-2">
                    <Label for="template_id">Template</Label>
                    <select id="template_id" v-model="form.template_id" class="brand-select">
                        <option value="">Select template</option>
                        <option v-for="template in templates" :key="template.id" :value="template.id.toString()">
                            {{ template.name }}
                        </option>
                    </select>
                    <InputError :message="form.errors.template_id" />
                </div>

                <div class="grid gap-2">
                    <Label for="status">Status</Label>
                    <select id="status" v-model="form.status" class="brand-select">
                        <option value="draft">Draft</option>
                        <option value="sent">Sent</option>
                        <option value="approved">Approved</option>
                    </select>
                    <InputError :message="form.errors.status" />
                </div>
            </div>

            <div class="grid gap-4 md:grid-cols-2">
                <div class="grid gap-2">
                    <Label for="board_type_key">Board type</Label>
                    <Input id="board_type_key" v-model="form.board_type_key" />
                </div>

                <div class="grid gap-2">
                    <Label for="board_style_key">Board style</Label>
                    <Input id="board_style_key" v-model="form.board_style_key" />
                </div>
            </div>

            <div class="grid gap-4 md:grid-cols-3">
                <div v-if="finishEntries.length" class="grid gap-2">
                    <Label for="finish_key">Finish</Label>
                    <select id="finish_key" v-model="form.finish_key" class="brand-select">
                        <option v-for="finish in finishEntries" :key="finish.key" :value="finish.key">
                            {{ finish.label }}
                        </option>
                    </select>
                </div>

                <div class="grid gap-2">
                    <Label for="size_key">Size</Label>
                    <select id="size_key" v-model="form.size_key" class="brand-select">
                        <option v-for="size in sizeEntries" :key="size.key" :value="size.key">
                            {{ size.label }}
                        </option>
                    </select>
                </div>

                <div class="grid gap-2">
                    <Label for="delivery_option_id">Delivery</Label>
                    <select id="delivery_option_id" v-model="form.delivery_option_id" class="brand-select">
                        <option value="">No delivery</option>
                        <option v-for="deliveryOption in deliveryOptions" :key="deliveryOption.id" :value="deliveryOption.id.toString()">
                            {{ deliveryOption.name }}
                        </option>
                    </select>
                </div>
            </div>

            <div v-if="form.delivery_option_id" class="grid gap-2">
                <Label for="delivery_address">Delivery address</Label>
                <textarea id="delivery_address" v-model="form.delivery_address" rows="3" class="brand-textarea" />
                <InputError :message="form.errors.delivery_address" />
            </div>

            <div v-if="extraEntries.length" class="brand-subtle space-y-4 p-5">
                <h3 class="text-base font-semibold text-foreground">Optional extras</h3>

                <div v-for="extra in extraEntries" :key="extra.key" class="grid gap-2">
                    <label class="flex items-center justify-between gap-3 text-sm font-medium text-foreground">
                        <span>{{ extra.label }}</span>
                        <span>{{ formatCurrency(Number(extra.price || 0)) }}</span>
                    </label>

                    <div v-if="extra.type === 'quantity'" class="flex items-center gap-3">
                        <Input v-model="form.extras[extra.key]" type="number" min="0" class="max-w-28" />
                        <span class="text-sm text-muted-foreground">{{ extra.unitLabel ?? 'qty' }}</span>
                    </div>

                    <label v-else class="flex items-center gap-3 text-sm text-muted-foreground">
                        <input
                            v-model="form.extras[extra.key]"
                            type="checkbox"
                            class="size-4 rounded border-sidebar-border"
                            :true-value="true"
                            :false-value="false"
                        >
                        Include this extra
                    </label>
                </div>
            </div>

            <div class="flex items-center gap-3">
                <Button type="submit" :disabled="form.processing">
                    {{ mode === 'create' ? 'Create quotation' : 'Update quotation' }}
                </Button>
                <Button type="button" variant="secondary" as-child>
                    <a :href="appUrl(index())">Back to quotations</a>
                </Button>
            </div>
        </div>

        <div class="space-y-6">
            <div class="brand-surface space-y-4 p-6">
                <h3 class="text-lg font-semibold text-foreground">Live total</h3>
                <div class="space-y-3 text-sm">
                    <div class="flex items-center justify-between">
                        <span class="text-muted-foreground">Base</span>
                        <strong>{{ formatCurrency(quoteTotals.baseTotal) }}</strong>
                    </div>
                    <div class="flex items-center justify-between">
                        <span class="text-muted-foreground">Extras</span>
                        <strong>{{ formatCurrency(quoteTotals.extrasTotal) }}</strong>
                    </div>
                    <div class="flex items-center justify-between">
                        <span class="text-muted-foreground">Delivery</span>
                        <strong>{{ formatCurrency(quoteTotals.deliveryTotal) }}</strong>
                    </div>
                    <div class="flex items-center justify-between border-t border-sidebar-border/70 pt-3 text-base">
                        <span>Total</span>
                        <strong>{{ formatCurrency(quoteTotals.total) }}</strong>
                    </div>
                </div>
            </div>
        </div>
    </form>
</template>
