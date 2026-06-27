<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import ImageForm from '@/components/images/ImageForm.vue';
import AppLayout from '@/layouts/AppLayout.vue';
import { create, index } from '@/routes/images';
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Images',
        href: index(),
    },
    {
        title: 'Create',
        href: create(),
    },
];
</script>

<template>
    <Head title="Create Image" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="mx-auto flex w-full max-w-5xl flex-col gap-6 p-4 md:p-6">
            <ImageForm mode="create" />
        </div>
    </AppLayout>
</template>
