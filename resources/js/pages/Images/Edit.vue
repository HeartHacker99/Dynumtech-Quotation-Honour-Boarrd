<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import ImageForm from '@/components/images/ImageForm.vue';
import AppLayout from '@/layouts/AppLayout.vue';
import { edit, index } from '@/routes/images';
import type { BreadcrumbItem } from '@/types';

type ImageRecord = {
    id: number;
    title: string;
    alt_text: string | null;
    file_path: string;
    file_url: string;
};

const props = defineProps<{
    imageRecord: ImageRecord;
}>();

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Images',
        href: index(),
    },
    {
        title: props.imageRecord.title,
        href: edit({ image: props.imageRecord.id }),
    },
];
</script>

<template>
    <Head :title="`Edit ${imageRecord.title}`" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="mx-auto flex w-full max-w-5xl flex-col gap-6 p-4 md:p-6">
            <ImageForm mode="edit" :image-record="imageRecord" />
        </div>
    </AppLayout>
</template>
