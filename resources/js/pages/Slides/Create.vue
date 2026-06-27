<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import SlideForm from '@/components/slides/SlideForm.vue';
import AppLayout from '@/layouts/AppLayout.vue';
import { create, index } from '@/routes/slides';
import type { BreadcrumbItem } from '@/types';

defineProps<{
    isSuperAdmin: boolean;
    users: Array<{ id: number; name: string }>;
    templates: Array<{ id: number; name: string; user_id: number | null; is_global: boolean }>;
}>();

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Slides',
        href: index(),
    },
    {
        title: 'Create',
        href: create(),
    },
];
</script>

<template>
    <Head title="Create Slide" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="mx-auto flex w-full max-w-5xl flex-col gap-6 p-4 md:p-6">
            <SlideForm
                mode="create"
                :is-super-admin="isSuperAdmin"
                :users="users"
                :templates="templates"
            />
        </div>
    </AppLayout>
</template>
