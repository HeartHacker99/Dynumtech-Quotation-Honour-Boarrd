<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import SlideForm from '@/components/slides/SlideForm.vue';
import { Button } from '@/components/ui/button';
import AppLayout from '@/layouts/AppLayout.vue';
import { index as editorIndex } from '@/routes/editor';
import { edit, index } from '@/routes/slides';
import type { BreadcrumbItem } from '@/types';

type SlideRecord = {
    id: number;
    user_id: number;
    template_id: number | null;
    name: string;
    duration: number;
    preview_image_path: string | null;
    preview_image_url: string | null;
};

const props = defineProps<{
    isSuperAdmin: boolean;
    users: Array<{ id: number; name: string }>;
    templates: Array<{ id: number; name: string; user_id: number | null; is_global: boolean }>;
    slideRecord: SlideRecord;
}>();

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Slides',
        href: index(),
    },
    {
        title: props.slideRecord.name,
        href: edit({ slide: props.slideRecord.id }),
    },
];
</script>

<template>
    <Head :title="`Edit ${slideRecord.name}`" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="mx-auto flex w-full max-w-5xl flex-col gap-6 p-4 md:p-6">
            <div class="brand-surface flex flex-wrap items-center justify-between gap-3 p-5">
                <div>
                    <h2 class="text-lg font-semibold text-foreground">Slide editing options</h2>
                    <p class="text-sm text-muted-foreground">
                        Use the editor for canvas design changes and this form for metadata updates.
                    </p>
                </div>

                <Button as-child>
                    <a :href="editorIndex({ query: { slide: slideRecord.id } }).url">Open in editor</a>
                </Button>
            </div>

            <SlideForm
                mode="edit"
                :is-super-admin="isSuperAdmin"
                :users="users"
                :templates="templates"
                :slide-record="slideRecord"
            />
        </div>
    </AppLayout>
</template>
