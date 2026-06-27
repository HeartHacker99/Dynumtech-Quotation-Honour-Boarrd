<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import { computed, onMounted, onUnmounted, ref } from 'vue';
import SearchInput from '@/components/SearchInput.vue';
import { Button } from '@/components/ui/button';

type SlideCard = {
    id: number;
    name: string;
    order_column: number;
    duration?: number;
    template_name: string | null;
    preview_image_url: string | null;
};

type PresentationStateResponse = {
    data: {
        active_slide_id: number | null;
        selected_view: 'modern' | 'traditional';
        slides: SlideCard[];
    };
};

type VirtualKeyboardApi = {
    overlaysContent: boolean;
    boundingRect?: DOMRectReadOnly;
    addEventListener: (
        type: 'geometrychange',
        listener: EventListenerOrEventListenerObject,
    ) => void;
    removeEventListener: (
        type: 'geometrychange',
        listener: EventListenerOrEventListenerObject,
    ) => void;
};

type NavigatorWithVirtualKeyboard = Navigator & {
    virtualKeyboard?: VirtualKeyboardApi;
};

const props = defineProps<{
    projectKey: string;
    isSuperAdmin: boolean;
    controllerConfig: {
        stateUrl: string;
        updateUrl: string;
        viewerUrl: string;
        projectKey: string;
        csrfToken: string;
        pollIntervalMs: number;
    };
    slides: SlideCard[];
    activeSlideId: number | null;
    selectedView: 'modern' | 'traditional';
}>();

const slides = ref<SlideCard[]>(props.slides);
const activeSlideId = ref<number | null>(props.activeSlideId);
const searchQuery = ref('');
const isUpdating = ref(false);
const controllerShell = ref<HTMLElement | null>(null);

let pollTimer: number | null = null;

const filteredSlides = computed(() => {
    const query = searchQuery.value.trim().toLowerCase();

    if (!query) {
        return slides.value;
    }

    return slides.value.filter((slide) =>
        slide.name.toLowerCase().includes(query),
    );
});

const updatePresentation = async (payload: Record<string, unknown>) => {
    isUpdating.value = true;

    try {
        const response = await fetch(props.controllerConfig.updateUrl, {
            method: 'PATCH',
            credentials: 'same-origin',
            headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json',
                'X-CSRF-TOKEN': props.controllerConfig.csrfToken,
                'X-Requested-With': 'XMLHttpRequest',
            },
            body: JSON.stringify({
                project_key: props.projectKey,
                ...payload,
            }),
        });

        if (!response.ok) {
            throw new Error('Presentation state could not be updated.');
        }

        const state = (await response.json()) as PresentationStateResponse;
        activeSlideId.value = state.data.active_slide_id ?? null;
        slides.value = Array.isArray(state.data.slides)
            ? state.data.slides
            : slides.value;
    } finally {
        isUpdating.value = false;
    }
};

const pollState = async () => {
    const response = await fetch(props.controllerConfig.stateUrl, {
        credentials: 'same-origin',
        headers: {
            Accept: 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
        },
    });

    if (!response.ok) {
        return;
    }

    const state = (await response.json()) as PresentationStateResponse;
    activeSlideId.value = state.data.active_slide_id ?? null;
    slides.value = Array.isArray(state.data.slides)
        ? state.data.slides
        : slides.value;
};

const resetFilter = () => {
    searchQuery.value = '';
};

const selectSlide = async (slideId: number) => {
    activeSlideId.value = slideId;
    await updatePresentation({ active_slide_id: slideId });
    searchQuery.value = '';
};

const isEditableElement = (target: EventTarget | null) => {
    const element = target as HTMLElement | null;

    if (!element) {
        return false;
    }

    return Boolean(
        element.closest(
            'input, textarea, select, [contenteditable="true"], [role="textbox"]',
        ),
    );
};

const setKeyboardInset = (value: number) => {
    const safeValue = Math.max(0, value);
    document.documentElement.style.setProperty('--vk-height', `${safeValue}px`);
};

const syncKeyboardInset = () => {
    const navigatorWithVK = navigator as NavigatorWithVirtualKeyboard;

    if (navigatorWithVK.virtualKeyboard?.boundingRect) {
        setKeyboardInset(
            navigatorWithVK.virtualKeyboard.boundingRect.height || 0,
        );

        return;
    }

    const visualViewport = window.visualViewport;

    if (!visualViewport) {
        setKeyboardInset(0);

        return;
    }

    const inset = Math.max(
        0,
        window.innerHeight - visualViewport.height - visualViewport.offsetTop,
    );

    setKeyboardInset(inset > 80 ? inset : 0);
};

const requestFullscreen = async () => {
    if (!controllerShell.value) {
        return;
    }

    if (document.fullscreenElement === controllerShell.value) {
        return;
    }

    if (document.fullscreenElement) {
        return;
    }

    try {
        await controllerShell.value.requestFullscreen();
    } catch {
        // ignore
    }
};

const handleFullscreenChange = () => {
    if (!document.fullscreenElement) {
        window.setTimeout(() => {
            requestFullscreen().catch(() => undefined);
        }, 30);
    }
};

const handlePointerDown = (event: PointerEvent) => {
    if (isEditableElement(event.target)) {
        return;
    }

    requestFullscreen().catch(() => undefined);
};

const handleFocusIn = (event: FocusEvent) => {
    const target = event.target as HTMLElement | null;

    if (!isEditableElement(target)) {
        return;
    }

    window.requestAnimationFrame(() => {
        syncKeyboardInset();
        target?.scrollIntoView({
            block: 'nearest',
            inline: 'nearest',
        });
    });
};

const handleFocusOut = () => {
    window.setTimeout(() => {
        syncKeyboardInset();
    }, 50);
};

const handleVirtualKeyboardGeometry = () => {
    syncKeyboardInset();
};

onMounted(() => {
    requestFullscreen().catch(() => undefined);

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    window.addEventListener('pointerdown', handlePointerDown, {
        passive: true,
    });
    window.addEventListener('focusin', handleFocusIn);
    window.addEventListener('focusout', handleFocusOut);

    const navigatorWithVK = navigator as NavigatorWithVirtualKeyboard;

    if (navigatorWithVK.virtualKeyboard) {
        navigatorWithVK.virtualKeyboard.overlaysContent = true;
        navigatorWithVK.virtualKeyboard.addEventListener(
            'geometrychange',
            handleVirtualKeyboardGeometry,
        );
    } else if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', syncKeyboardInset);
        window.visualViewport.addEventListener('scroll', syncKeyboardInset);
    }

    syncKeyboardInset();

    pollState().catch(() => undefined);

    pollTimer = window.setInterval(() => {
        pollState().catch(() => undefined);
    }, props.controllerConfig.pollIntervalMs);
});

onUnmounted(() => {
    document.removeEventListener('fullscreenchange', handleFullscreenChange);
    window.removeEventListener('pointerdown', handlePointerDown);
    window.removeEventListener('focusin', handleFocusIn);
    window.removeEventListener('focusout', handleFocusOut);

    const navigatorWithVK = navigator as NavigatorWithVirtualKeyboard;

    if (navigatorWithVK.virtualKeyboard) {
        navigatorWithVK.virtualKeyboard.removeEventListener(
            'geometrychange',
            handleVirtualKeyboardGeometry,
        );
    } else if (window.visualViewport) {
        window.visualViewport.removeEventListener('resize', syncKeyboardInset);
        window.visualViewport.removeEventListener('scroll', syncKeyboardInset);
    }

    document.documentElement.style.removeProperty('--vk-height');

    if (pollTimer) {
        window.clearInterval(pollTimer);
    }
});
</script>

<template>
    <Head title="Tablet View" />

    <div
        ref="controllerShell"
        class="controller-shell bg-background"
        style="background: var(--brand-page)"
    >
        <div
            class="controller-scroll mx-auto flex w-full max-w-[1680px] flex-col gap-4 px-4 py-4 md:px-6 md:py-6"
        >
            <div
                class="brand-surface flex flex-wrap items-center justify-between gap-3 p-5"
            >
                <div class="w-full">
                    <p
                        class="text-xs font-semibold tracking-[0.24em] text-muted-foreground uppercase"
                    >
                        Tablet View
                    </p>

                    <h1
                        class="mt-1 text-2xl font-semibold tracking-[-0.02em] text-foreground"
                    >
                        Presentation controller
                    </h1>

                    <div class="flex items-center gap-3">
                        <div class="mt-3 w-full">
                            <SearchInput
                                v-model="searchQuery"
                                placeholder="Find a slide by name"
                                class="w-full"
                                type="search"
                                inputmode="search"
                                name="slide-search"
                                autocomplete="off"
                                autocorrect="off"
                                autocapitalize="off"
                                spellcheck="false"
                                enterkeyhint="search"
                            />
                        </div>

                        <div>
                            <Button
                                type="button"
                                class="mt-4 w-full"
                                data-test="show-all-button"
                                @click="resetFilter"
                            >
                                Show All
                            </Button>
                        </div>
                    </div>
                </div>

                <div class="flex flex-wrap items-center gap-3">
                    <span
                        class="rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground"
                    >
                        {{ filteredSlides.length }} shown
                    </span>
                </div>
            </div>

            <section class="brand-surface flex-1 space-y-4 p-6">
                <div class="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h2 class="text-xl font-semibold text-foreground">
                            Slides
                        </h2>
                        <p class="mt-1 text-sm text-muted-foreground">
                            Tap a slide to push it live. The live badge now
                            follows automatic presentation playback too.
                        </p>
                    </div>

                    <span
                        class="rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground"
                    >
                        {{ slides.length }} total
                    </span>
                </div>

                <div
                    class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
                >
                    <button
                        v-for="slide in filteredSlides"
                        :key="slide.id"
                        type="button"
                        class="group overflow-hidden rounded-[1.35rem] border text-left transition-all duration-200"
                        :class="
                            slide.id === activeSlideId
                                ? 'border-primary bg-primary/8 shadow-sm ring-2 ring-primary/20'
                                : 'border-sidebar-border/70 bg-background/55 hover:border-primary/40'
                        "
                        @click="selectSlide(slide.id)"
                    >
                        <div
                            class="relative aspect-[16/9] overflow-hidden bg-[var(--brand-gradient)]"
                        >
                            <img
                                v-if="slide.preview_image_url"
                                :src="slide.preview_image_url"
                                :alt="slide.name"
                                class="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                            />

                            <div
                                v-else
                                class="flex h-full items-center justify-center p-6 text-center"
                            >
                                <span
                                    class="text-sm font-medium text-foreground/80"
                                >
                                    {{ slide.name || 'No Preview Available' }}
                                </span>
                            </div>

                            <div
                                class="absolute top-3 left-3 rounded-full bg-black/55 px-3 py-1 text-xs font-medium text-white"
                            >
                                #{{ slide.order_column }}
                            </div>
                        </div>

                        <div class="space-y-2 p-4">
                            <div class="flex items-start justify-between gap-3">
                                <div>
                                    <h3 class="font-semibold text-foreground">
                                        {{ slide.name }}
                                    </h3>

                                    <p
                                        v-if="isSuperAdmin"
                                        class="text-sm text-muted-foreground"
                                    >
                                        {{
                                            slide.template_name
                                                ? `Template: ${slide.template_name}`
                                                : 'No template linked'
                                        }}
                                    </p>

                                    <p
                                        v-if="slide.duration"
                                        class="mt-1 text-xs text-muted-foreground"
                                    >
                                        {{ slide.duration }}s duration
                                    </p>
                                </div>

                                <span
                                    class="rounded-full px-2.5 py-1 text-xs font-medium"
                                    :class="
                                        slide.id === activeSlideId
                                            ? 'bg-primary text-primary-foreground'
                                            : 'bg-muted text-muted-foreground'
                                    "
                                >
                                    {{
                                        slide.id === activeSlideId
                                            ? 'Live'
                                            : 'Ready'
                                    }}
                                </span>
                            </div>
                        </div>
                    </button>
                </div>

                <div
                    v-if="!filteredSlides.length"
                    class="flex min-h-40 items-center justify-center rounded-[1.35rem] border border-dashed border-sidebar-border/70 bg-background/40 px-6 text-center text-sm text-muted-foreground"
                >
                    No slides match this search yet.
                </div>

                <p v-if="isUpdating" class="text-sm text-muted-foreground">
                    Updating presentation state...
                </p>
            </section>
        </div>
    </div>
</template>
<style scoped>
.controller-shell {
    position: fixed;
    inset: 0;
    width: 100%;
    height: 100dvh;
    overflow: hidden;
}

.controller-shell:fullscreen {
    width: 100%;
    height: 100dvh;
}

.controller-scroll {
    height: 100%;
    overflow: auto;
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
    padding-bottom: env(safe-area-inset-bottom, 0px);
}
</style>
