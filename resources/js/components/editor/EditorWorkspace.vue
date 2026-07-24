<script setup lang="ts">
import 'sweetalert2/dist/sweetalert2.min.css';
import Swal from 'sweetalert2';
import * as fabricModule from 'fabric';
import * as jsPdfModule from 'jspdf';
import { nextTick, onMounted, onUnmounted, ref } from 'vue';
import { buildEditorMarkup } from '@/components/editor/editorMarkup';
import type { EditorConfig } from '@/components/editor/editorMarkup';
import TemplateAiPanel from '@/components/editor/TemplateAiPanel.vue';
import ThreePreviewModal from '@/components/editor/ThreePreviewModal.vue';

declare global {
    interface Window {
        EDITOR_APP_CONFIG?: EditorConfig;
        __creativeHonourEditorCleanup?: (() => void) | null;
        Swal?: typeof Swal;
        jspdf?: {
            jsPDF: any;
        };
        __editorBootstrapState?: string;
        __editorBootstrapError?: string;
    }
}

const props = defineProps<{
    editorConfig: EditorConfig;
}>();

const managedNodes: HTMLElement[] = [];

const isThreePreviewOpen = ref(false);
const isEditorReady = ref(false);

const appendManagedNode = (node: HTMLElement, parent: HTMLElement) => {
    managedNodes.push(node);
    parent.appendChild(node);
};

const ensureStyles = () => {
    const styles: Array<{ key: string; rel: string; href: string; crossorigin?: string }> = [
        { key: 'google-fonts-preconnect', rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        {
            key: 'google-fonts-static-preconnect',
            rel: 'preconnect',
            href: 'https://fonts.gstatic.com',
            crossorigin: 'anonymous',
        },
        {
            key: 'google-fonts-inter',
            rel: 'stylesheet',
            href: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap',
        },
        {
            key: 'font-awesome',
            rel: 'stylesheet',
            href: 'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css',
        },
        { key: 'editor-styles', rel: 'stylesheet', href: props.editorConfig.stylesUrl },
    ];

    for (const style of styles) {
        if (document.head.querySelector(`[data-editor-asset="${style.key}"]`)) {
            continue;
        }

        const link = document.createElement('link');
        link.dataset.editorAsset = style.key;
        link.rel = style.rel;
        link.href = style.href;

        if (style.crossorigin) {
            link.crossOrigin = style.crossorigin;
        }

        appendManagedNode(link, document.head);
    }
};

const loadScript = async (_key: string, src: string) => {
    await import(/* @vite-ignore */ src);
};

const handleDocumentClick = (event: MouseEvent) => {
    const target = event.target as HTMLElement | null;

    if (target?.closest('#btnThreePreview')) {
        event.preventDefault();
        isThreePreviewOpen.value = true;
    }
};

const cleanup = () => {
    if (typeof window.__creativeHonourEditorCleanup === 'function') {
        window.__creativeHonourEditorCleanup();
    }

    window.__creativeHonourEditorCleanup = null;
    delete window.Swal;
    delete window.EDITOR_APP_CONFIG;

    while (managedNodes.length > 0) {
        managedNodes.pop()?.remove();
    }
};

onMounted(async () => {
    try {
        window.__editorBootstrapState = 'mounted:start';
        window.EDITOR_APP_CONFIG = props.editorConfig;
        window.Swal = Swal;
        window.__editorBootstrapState = 'mounted:config-set';

        window.__editorBootstrapState = 'mounted:imports-loaded';

        window.fabric =
            (fabricModule as any).fabric ??
            (fabricModule as any).default ??
            fabricModule;
        window.jspdf = {
            jsPDF: (jsPdfModule as any).jsPDF ??
                (jsPdfModule as any).default?.jsPDF ??
                (jsPdfModule as any).default ??
                jsPdfModule,
        };

        ensureStyles();
        window.__editorBootstrapState = 'mounted:styles-ready';

        document.addEventListener('click', handleDocumentClick);

        await nextTick();

        window.__editorBootstrapState = 'mounted:preload-scripts';

        for (const [index, src] of props.editorConfig.prototypeScriptUrls.entries()) {
            window.__editorBootstrapState = `mounted:loading-prototype-${index}`;
            await loadScript(`editor-prototype-${index}`, src);
        }

        window.__editorBootstrapState = 'mounted:loading-runtime';
        await loadScript('editor-runtime', props.editorConfig.scriptUrl);
        window.__editorBootstrapState = 'mounted:runtime-loaded';
    } catch (error) {
        console.error('Editor shell bootstrap failed:', error);
    } finally {
        isEditorReady.value = true;
    }
});

onUnmounted(() => {
    document.removeEventListener('click', handleDocumentClick);
    cleanup();
});
</script>

<template>
    <div class="relative h-screen overflow-hidden bg-background">
        <div
            v-if="!isEditorReady"
            class="pointer-events-none fixed inset-0 z-[3900] flex items-center justify-center bg-background/95 backdrop-blur-sm"
        >
            <div
                class="flex flex-col items-center gap-4 rounded-3xl border border-border/60 bg-card px-6 py-5 shadow-2xl"
                style="padding: 2rem"
            >
                <div
                    class="h-10 w-10 animate-spin rounded-full border-2 border-primary border-t-transparent"
                ></div>
                <div class="text-sm font-medium text-muted-foreground">
                    Loading editor workspace
                </div>
            </div>
        </div>

        <div
            :class="
                isEditorReady
                    ? 'opacity-100 transition-opacity duration-200'
                    : 'opacity-0'
            "
        >
            <div v-html="buildEditorMarkup(editorConfig)" />
        </div>

        <TemplateAiPanel
            :enabled="!!editorConfig.aiPlanUrl"
            :plan-url="editorConfig.aiPlanUrl"
            :csrf-token="editorConfig.csrfToken"
        />

        <ThreePreviewModal v-model:open="isThreePreviewOpen" />
    </div>
</template>
