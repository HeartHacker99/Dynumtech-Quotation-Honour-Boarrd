<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import TemplateForm from '@/components/templates/TemplateForm.vue';
import AppLayout from '@/layouts/AppLayout.vue';
import { edit, index, update } from '@/routes/templates';
import type { BreadcrumbItem } from '@/types';

type SizeRow = {
    key: string;
    label: string;
    price: number | null;
    is_poa: boolean;
};

type PricingSection = {
    finish_key: string;
    sizes: SizeRow[];
};

type PricingForm = {
    default_size: string;
    sections: PricingSection[];
};

type TemplateRecord = {
    id: number;
    name: string;
    description: string | null;
    is_global: boolean;
    thumbnail_path: string | null;
    thumbnail_url: string | null;
    board_type_key?: string | null;
    board_style_key?: string | null;
    board_size_key?: string | null;
    default_finish_key?: string | null;
    pricing_data?: Record<string, unknown> | null;
    pricing_form?: PricingForm | null;
};

const props = defineProps<{
    isSuperAdmin: boolean;
    editorLaunchUrl: string;
    templateCatalog: Array<Record<string, unknown>>;
    templateRecord: TemplateRecord;
}>();

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Templates',
        href: index(),
    },
    {
        title: props.templateRecord.name,
        href: edit({ template: props.templateRecord.id }),
    },
];
</script>

<template>
    <Head :title="`Edit ${templateRecord.name}`" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="mx-auto flex w-full max-w-5xl flex-col gap-6 p-4 md:p-6">
            <TemplateForm
                mode="edit"
                :is-super-admin="isSuperAdmin"
                :editor-launch-url="editorLaunchUrl"
                :template-catalog="templateCatalog as never"
                :template-record="templateRecord"
                :quick-save-url="update({ template: templateRecord.id }).url"
            />
        </div>
    </AppLayout>
</template>
