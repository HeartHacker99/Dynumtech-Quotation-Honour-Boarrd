<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import EditorWorkspace from '@/components/editor/EditorWorkspace.vue';

defineProps<{
    slideId: number | null;
    editorConfig: import('@/components/editor/editorMarkup').EditorConfig;
}>();
</script>

<template>
    <Head title="Editor" />

    <EditorWorkspace :editor-config="editorConfig" />
</template>
