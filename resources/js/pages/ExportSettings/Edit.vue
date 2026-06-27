<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import { ref } from 'vue';
import ExportSettingForm from '@/components/export-settings/ExportSettingForm.vue';
import TemplateAiSettingsForm from '@/components/export-settings/TemplateAiSettingsForm.vue';
import { useAppUrl } from '@/composables/useAppUrl';
import AppLayout from '@/layouts/AppLayout.vue';
import { edit } from '@/routes/export-settings';

defineProps<{
    exportSetting: Record<string, unknown>;
    aiSettings: Record<string, unknown>;
}>();

const { appUrl } = useAppUrl();
const activeTab = ref<'export' | 'ai'>('export');
</script>

<template>
    <Head title="Settings" />

    <AppLayout :breadcrumbs="[{ title: 'Settings', href: appUrl(edit()) }]">
        <div class="p-4 md:p-6">
            <div class="mb-6 space-y-3">
                <div class="text-sm text-muted-foreground">
                    Choose which settings area you want to manage.
                </div>
                <div class="brand-tab-strip">
                    <button
                        type="button"
                        class="brand-tab"
                        :class="
                            activeTab === 'export'
                                ? 'brand-tab-active'
                                : 'brand-tab-inactive'
                        "
                        @click="activeTab = 'export'"
                    >
                        Export & Extras
                    </button>
                    <button
                        type="button"
                        class="brand-tab"
                        :class="
                            activeTab === 'ai'
                                ? 'brand-tab-active'
                                : 'brand-tab-inactive'
                        "
                        @click="activeTab = 'ai'"
                    >
                        AI Providers
                    </button>
                </div>
            </div>

            <ExportSettingForm
                v-if="activeTab === 'export'"
                :export-setting="exportSetting as never"
            />
            <TemplateAiSettingsForm v-else :ai-settings="aiSettings as never" />
        </div>
    </AppLayout>
</template>
