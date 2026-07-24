<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import TemplateForm from '@/components/templates/TemplateForm.vue';
import AppLayout from '@/layouts/AppLayout.vue';
import { edit, index, update } from '@/routes/templates';
import type { BreadcrumbItem } from '@/types';

type TemplateRecord = {
    id: number;
    name: string;
    description: string | null;
    category_id: number | null;
    category_name: string | null;
    category_slug: string | null;
    is_global: boolean;
    thumbnail_path: string | null;
    thumbnail_url: string | null;
    board_type_key?: string | null;
    board_style_key?: string | null;
    board_size_key?: string | null;
    width_mm?: number | null;
    height_mm?: number | null;
    variant_size_key?: string | null;
    variant_size_label?: string | null;
    default_finish_key?: string | null;
    category_data?: Record<string, unknown> | null;
    template_payload?: {
        objects?: Array<Record<string, unknown>>;
    } | null;
    price?: number | null;
    price_on_application?: boolean;
    pricing_data?: Record<string, unknown> | null;
};

const props = defineProps<{
    isSuperAdmin: boolean;
    editorLaunchUrl: string;
    categories: Array<Record<string, unknown>>;
    templateCatalog: Array<Record<string, unknown>>;
    categorySchema: Record<string, unknown>;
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
                :categories="categories as never"
                :template-catalog="templateCatalog as never"
                :category-schema="categorySchema as never"
                :template-record="templateRecord"
                :quick-save-url="update({ template: templateRecord.id }).url"
            />
        </div>
    </AppLayout>
</template>
