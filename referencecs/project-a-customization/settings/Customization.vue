<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import ExportSettingForm from '@/components/export-settings/ExportSettingForm.vue';
import Heading from '@/components/Heading.vue';
import AppLayout from '@/layouts/AppLayout.vue';
import SettingsLayout from '@/layouts/settings/Layout.vue';
import { useAppUrl } from '@/composables/useAppUrl';
import type { BreadcrumbItem } from '@/types';

defineProps<{
    customization: Record<string, unknown>;
}>();

const { appPath } = useAppUrl();

const breadcrumbItems: BreadcrumbItem[] = [
    {
        title: 'Customization settings',
        href: appPath('/settings/customization'),
    },
];
</script>

<template>
    <AppLayout :breadcrumbs="breadcrumbItems">
        <Head title="Customization settings" />

        <h1 class="sr-only">Customization settings</h1>

        <SettingsLayout>
            <div class="space-y-6">
                <Heading
                    variant="small"
                    title="Workspace branding"
                    description="Choose a theme preset, upload your brand files, and confirm the result in the live preview before saving."
                />

                <ExportSettingForm :export-setting="customization as never" />
            </div>
        </SettingsLayout>
    </AppLayout>
</template>
