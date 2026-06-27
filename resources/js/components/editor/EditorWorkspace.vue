<script setup lang="ts">
import Swal from 'sweetalert2';
import { computed, nextTick, onMounted, onUnmounted, ref  } from 'vue';
import type {CSSProperties} from 'vue';
import 'sweetalert2/dist/sweetalert2.min.css';
import { buildEditorMarkup  } from '@/components/editor/editorMarkup';
import type {EditorConfig} from '@/components/editor/editorMarkup';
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

const EDITOR_ZOOM_STORAGE_KEY = 'creative-honour-editor-browser-zoom';
const EDITOR_ZOOM_UI_POSITION_STORAGE_KEY = 'creative-honour-editor-browser-zoom-ui-position';

const DEFAULT_ZOOM = 100;
const MIN_ZOOM = 60;
const MAX_ZOOM = 100;
const STEP = 10;
const EDGE_GAP = 12;

const managedNodes: HTMLElement[] = [];

const zoomPercent = ref(DEFAULT_ZOOM);
const zoomUiRef = ref<HTMLElement | null>(null);
const zoomUiPosition = ref({ x: 16, y: 16 });
const isReloading = ref(false);
const isThreePreviewOpen = ref(false);
const isEditorReady = ref(false);

const canUseCssZoom = computed(
    () => typeof document !== 'undefined' && 'zoom' in document.documentElement.style,
);

const appendManagedNode = (node: HTMLElement, parent: HTMLElement) => {
    managedNodes.push(node);
    parent.appendChild(node);
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const clampZoom = (value: number) => {
    const rounded = Math.round(value / STEP) * STEP;

    return clamp(rounded, MIN_ZOOM, MAX_ZOOM);
};

const zoomScale = computed(() => zoomPercent.value / 100);

const pageZoomStyle = computed<CSSProperties>(() => {
    const scale = zoomScale.value;
    const compensate = scale < 1 ? 1 / scale : 1;

    if (canUseCssZoom.value) {
        return {
            width: '100%',
            minWidth: '100%',
            maxWidth: '100%',
            minHeight: `${compensate * 100}vh`,
            '--editor-page-width': '100%',
            '--editor-page-height': `${compensate * 100}vh`,
            zoom: `${zoomPercent.value}%`,
        } as CSSProperties;
    }

    return {
        width: `${compensate * 100}%`,
        minHeight: `${compensate * 100}vh`,
        '--editor-page-width': `${compensate * 100}%`,
        '--editor-page-height': `${compensate * 100}vh`,
        transform: `scale(${scale})`,
        transformOrigin: 'top left',
        willChange: 'transform',
    } as CSSProperties;
});

const zoomUiStyle = computed<CSSProperties>(() => ({
    left: `${zoomUiPosition.value.x}px`,
    top: `${zoomUiPosition.value.y}px`,
}));

const persistZoom = () => {
    window.localStorage.setItem(EDITOR_ZOOM_STORAGE_KEY, String(zoomPercent.value));
};

const persistZoomValue = (value: number) => {
    window.localStorage.setItem(EDITOR_ZOOM_STORAGE_KEY, String(clampZoom(value)));
};

const persistZoomUiPosition = () => {
    window.localStorage.setItem(
        EDITOR_ZOOM_UI_POSITION_STORAGE_KEY,
        JSON.stringify(zoomUiPosition.value),
    );
};

const applyPageZoom = (value: number) => {
    zoomPercent.value = clampZoom(value);
    persistZoom();
};

const confirmZoomReload = async (targetZoom: number) => {
    const normalizedTargetZoom = clampZoom(targetZoom);

    if (normalizedTargetZoom === zoomPercent.value) {
        return;
    }

    const result = await Swal.fire({
        title: 'Reload page to change zoom?',
        text: 'Changing the screen zoom will reload the page. Any unsaved work on this page may be lost.',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Yes, Continue',
        cancelButtonText: 'Cancel',
        reverseButtons: true,
        focusCancel: true,
        allowOutsideClick: false,
        allowEscapeKey: true,
        heightAuto: false,
    });

    if (!result.isConfirmed) {
        return;
    }

    isReloading.value = true;
    persistZoomValue(normalizedTargetZoom);
    window.location.reload();
};

const stepZoom = async (direction: 1 | -1) => {
    const targetZoom = zoomPercent.value + direction * STEP;
    await confirmZoomReload(targetZoom);
};

const resetZoom = async () => {
    if (zoomPercent.value === DEFAULT_ZOOM) {
        return;
    }

    await confirmZoomReload(DEFAULT_ZOOM);
};

const clampZoomUiPositionWithinViewport = () => {
    const el = zoomUiRef.value;

    if (!el) {
return;
}

    const width = el.offsetWidth || 0;
    const height = el.offsetHeight || 0;

    zoomUiPosition.value = {
        x: clamp(
            zoomUiPosition.value.x,
            EDGE_GAP,
            Math.max(EDGE_GAP, window.innerWidth - width - EDGE_GAP),
        ),
        y: clamp(
            zoomUiPosition.value.y,
            EDGE_GAP,
            Math.max(EDGE_GAP, window.innerHeight - height - EDGE_GAP),
        ),
    };
};

const dragState = {
    active: false,
    pointerId: -1,
    offsetX: 0,
    offsetY: 0,
};

const updateZoomUiPosition = (clientX: number, clientY: number) => {
    const el = zoomUiRef.value;

    if (!el) {
return;
}

    const width = el.offsetWidth || 0;
    const height = el.offsetHeight || 0;

    zoomUiPosition.value = {
        x: clamp(
            Math.round(clientX - dragState.offsetX),
            EDGE_GAP,
            Math.max(EDGE_GAP, window.innerWidth - width - EDGE_GAP),
        ),
        y: clamp(
            Math.round(clientY - dragState.offsetY),
            EDGE_GAP,
            Math.max(EDGE_GAP, window.innerHeight - height - EDGE_GAP),
        ),
    };
};

const startDrag = (event: PointerEvent) => {
    const target = event.target as HTMLElement | null;
    const handle = target?.closest('[data-zoom-drag-handle]');

    if (!handle || !zoomUiRef.value) {
return;
}

    event.preventDefault();

    const rect = zoomUiRef.value.getBoundingClientRect();
    dragState.active = true;
    dragState.pointerId = event.pointerId;
    dragState.offsetX = event.clientX - rect.left;
    dragState.offsetY = event.clientY - rect.top;

    try {
        zoomUiRef.value.setPointerCapture(event.pointerId);
    } catch {
        // ignore
    }
};

const onPointerMove = (event: PointerEvent) => {
    if (!dragState.active || event.pointerId !== dragState.pointerId) {
return;
}

    updateZoomUiPosition(event.clientX, event.clientY);
};

const stopDrag = (event?: PointerEvent) => {
    if (!dragState.active) {
return;
}

    if (event && event.pointerId !== dragState.pointerId) {
return;
}

    const pointerId = dragState.pointerId;
    dragState.active = false;
    dragState.pointerId = -1;

    if (zoomUiRef.value) {
        try {
            zoomUiRef.value.releasePointerCapture(pointerId);
        } catch {
            // ignore
        }
    }

    persistZoomUiPosition();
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

        const [fabricModule, jsPdfModule] = await Promise.all([
            import('fabric'),
            import('jspdf'),
        ]);

        window.__editorBootstrapState = 'mounted:imports-loaded';

        window.fabric = fabricModule.fabric ?? fabricModule.default ?? fabricModule;
        window.jspdf = {
            jsPDF:
                jsPdfModule.jsPDF ??
                jsPdfModule.default?.jsPDF ??
                jsPdfModule.default ??
                jsPdfModule,
        };

        ensureStyles();
        window.__editorBootstrapState = 'mounted:styles-ready';

        const storedZoom = Number(window.localStorage.getItem(EDITOR_ZOOM_STORAGE_KEY) || DEFAULT_ZOOM);
        applyPageZoom(Number.isFinite(storedZoom) ? storedZoom : DEFAULT_ZOOM);

        try {
            const rawPosition = window.localStorage.getItem(EDITOR_ZOOM_UI_POSITION_STORAGE_KEY);

            if (rawPosition) {
                const parsed = JSON.parse(rawPosition);

                if (typeof parsed?.x === 'number' && typeof parsed?.y === 'number') {
                    zoomUiPosition.value = { x: parsed.x, y: parsed.y };
                }
            }
        } catch {
            // ignore bad localStorage value
        }

        document.addEventListener('click', handleDocumentClick);
        window.addEventListener('pointermove', onPointerMove);
        window.addEventListener('pointerup', stopDrag);
        window.addEventListener('pointercancel', stopDrag);
        window.addEventListener('resize', clampZoomUiPositionWithinViewport);

        await nextTick();
        clampZoomUiPositionWithinViewport();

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
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', stopDrag);
    window.removeEventListener('pointercancel', stopDrag);
    window.removeEventListener('resize', clampZoomUiPositionWithinViewport);
    cleanup();
});
</script>

<template>
    <div class="relative h-screen overflow-y-auto overflow-x-hidden bg-background">
        <div
            v-if="!isEditorReady"
            class="pointer-events-none fixed inset-0 z-[3900] flex items-center justify-center bg-background/95 backdrop-blur-sm"
        >
            <div class="flex flex-col items-center gap-4 rounded-3xl border border-border/60 bg-card px-6 py-5 shadow-2xl" style="padding: 2rem">
                <div class="h-10 w-10 animate-spin rounded-full border-2 border-primary border-t-transparent"></div>
                <div class="text-sm font-medium text-muted-foreground">
                    Loading editor workspace
                </div>
            </div>
        </div>
        <div
            ref="zoomUiRef"
            class="fixed z-[4000] flex items-center gap-2 rounded-full border border-border/60 bg-card/95 px-3 py-2 text-sm font-medium text-card-foreground shadow-2xl backdrop-blur-sm select-none"
            :style="zoomUiStyle"
            @pointerdown="startDrag"
        >
            <button
                type="button"
                data-zoom-drag-handle
                class="cursor-grab rounded-full px-2 py-1 text-muted-foreground transition hover:bg-accent hover:text-accent-foreground active:cursor-grabbing"
                title="Drag zoom controls"
            >
                ⠿
            </button>

            <span class="min-w-[52px] text-center">{{ zoomPercent }}%</span>

            <button
                type="button"
                class="rounded-full px-2 py-1 transition hover:bg-accent hover:text-accent-foreground disabled:cursor-not-allowed disabled:opacity-50"
                :disabled="isReloading"
                @click.stop="stepZoom(-1)"
            >
                -
            </button>

            <button
                type="button"
                class="rounded-full px-2 py-1 transition hover:bg-accent hover:text-accent-foreground disabled:cursor-not-allowed disabled:opacity-50"
                :disabled="isReloading"
                @click.stop="stepZoom(1)"
            >
                +
            </button>

            <button
                type="button"
                class="rounded-full border border-primary/50 px-3 py-1 text-primary transition hover:bg-primary/10 p-2 disabled:cursor-not-allowed disabled:opacity-50"
                :disabled="isReloading"
                @click.stop="resetZoom"
            >
                Reset
            </button>
        </div>

        <div :style="pageZoomStyle" :class="isEditorReady ? 'opacity-100 transition-opacity duration-200' : 'opacity-0'">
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
