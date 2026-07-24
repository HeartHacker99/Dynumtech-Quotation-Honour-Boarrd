<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import TemplateForm from '@/components/templates/TemplateForm.vue';
import AppLayout from '@/layouts/AppLayout.vue';
import { create, index } from '@/routes/templates';
import type { BreadcrumbItem } from '@/types';

defineProps<{
    isSuperAdmin: boolean;
    editorLaunchUrl: string;
    categories: Array<Record<string, unknown>>;
    templateCatalog: Array<Record<string, unknown>>;
    categorySchema: Record<string, unknown>;
}>();

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Templates',
        href: index(),
    },
    {
        title: 'Create',
        href: create(),
    },
];
</script>

<template>
    <Head title="Create Template" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="mx-auto flex w-full max-w-5xl flex-col gap-6 p-4 md:p-6">
            <TemplateForm
                mode="create"
                :is-super-admin="isSuperAdmin"
                :editor-launch-url="editorLaunchUrl"
                :categories="categories as never"
                :template-catalog="templateCatalog as never"
                :category-schema="categorySchema as never"
            />
        </div>
    </AppLayout>
</template>
