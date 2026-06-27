<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import { nextTick, onMounted, onUnmounted, ref } from 'vue';
import PresentationCanvas from '@/components/presentation/PresentationCanvas.vue';

type SlideItem = {
    id: number;
    name: string;
    order_column: number;
    duration: number;
    template_name: string | null;
    preview_image_url: string | null;
    slide_payload: Record<string, unknown> | null;
};

type ActiveSlide = SlideItem | null;
type PresentationStateResponse = {
    data: {
        active_slide_id: number | null;
        selected_view: 'modern' | 'traditional';
        revision: string;
        slides_revision: string;
        active_slide: SlideItem | null;
        slides: SlideItem[];
    };
};

const props = defineProps<{
    projectKey: string;
    presentationOwner: {
        name: string;
        slug: string;
    };
    viewerConfig: {
        stateUrl: string;
        updateUrl: string;
        controllerUrl: string;
        csrfToken: string;
        pollIntervalMs: number;
    };
    slides: SlideItem[];
    activeSlide: ActiveSlide;
    activeSlideId: number | null;
    selectedView: 'modern' | 'traditional';
    revision: string;
    slidesRevision: string;
}>();

const slides = ref<SlideItem[]>(props.slides);
const displayedSlide = ref<ActiveSlide>(props.activeSlide ?? props.slides[0] ?? null);
const liveSlideId = ref<number | null>(props.activeSlideId);
const selectedView = ref<'modern' | 'traditional'>(props.selectedView);
const revision = ref(props.revision);
const slidesRevision = ref(props.slidesRevision);
const presentationShell = ref<HTMLElement | null>(null);
const skipInitialLiveSync = ref(true);
const isSyncingLiveSlide = ref(false);

let pollTimer: number | null = null;
let autoAdvanceTimer: number | null = null;
let autoFullscreenBound = false;

const stopAutoAdvance = () => {
    if (autoAdvanceTimer) {
        window.clearTimeout(autoAdvanceTimer);
        autoAdvanceTimer = null;
    }
};

const findSlideById = (slideId: number | null, source: SlideItem[] = slides.value) =>
    slideId ? source.find((slide) => slide.id === slideId) ?? null : null;

const updatePresentationState = async (payload: Record<string, unknown>) => {
    const response = await fetch(props.viewerConfig.updateUrl, {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'X-CSRF-TOKEN': props.viewerConfig.csrfToken,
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

    return await response.json() as PresentationStateResponse;
};

const syncLiveSlide = async (slide: SlideItem) => {
    liveSlideId.value = slide.id;
    revision.value = `${slide.id}:${Date.now()}`;
    isSyncingLiveSlide.value = true;

    try {
        const state = await updatePresentationState({ active_slide_id: slide.id });
        liveSlideId.value = state.data.active_slide_id ?? slide.id;
        selectedView.value = state.data.selected_view ?? selectedView.value;
        revision.value = state.data.revision ?? revision.value;
        slidesRevision.value = state.data.slides_revision ?? slidesRevision.value;
        slides.value = Array.isArray(state.data.slides) ? state.data.slides : slides.value;
    } finally {
        isSyncingLiveSlide.value = false;
    }
};

const setDisplayedSlide = (slide: ActiveSlide) => {
    displayedSlide.value = slide;
    scheduleAutoAdvance();
};

const scheduleAutoAdvance = () => {
    stopAutoAdvance();

    if (!displayedSlide.value || slides.value.length <= 1) {
        return;
    }

    const durationMs = Math.max(1, displayedSlide.value.duration || 10) * 1000;

    autoAdvanceTimer = window.setTimeout(() => {
        const currentIndex = slides.value.findIndex((slide) => slide.id === displayedSlide.value?.id);
        const safeIndex = currentIndex >= 0 ? currentIndex : 0;
        const nextSlide = slides.value[(safeIndex + 1) % slides.value.length] ?? slides.value[0] ?? null;

        if (!nextSlide) {
            return;
        }

        setDisplayedSlide(nextSlide);
        syncLiveSlide(nextSlide).catch(() => undefined);
    }, durationMs);
};

const requestFullscreen = async () => {
    if (!presentationShell.value || document.fullscreenElement) {
        return;
    }

    try {
        await presentationShell.value.requestFullscreen();
    } catch {
        // Browsers may reject fullscreen until a user gesture happens.
    }
};

const handleAutoFullscreenGesture = () => {
    requestFullscreen().catch(() => undefined);
};

const pollState = async () => {
    if (isSyncingLiveSlide.value) {
        return;
    }

    const response = await fetch(props.viewerConfig.stateUrl, {
        credentials: 'same-origin',
        headers: {
            Accept: 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
        },
    });

    if (!response.ok) {
        return;
    }

    const payload = await response.json() as PresentationStateResponse;
    const nextActiveSlideId = payload.data.active_slide_id ?? null;
    const nextSelectedView = payload.data.selected_view ?? 'modern';
    const nextRevision = payload.data.revision ?? '';
    const nextSlidesRevision = payload.data.slides_revision ?? '';
    const nextSlides = Array.isArray(payload.data.slides) ? payload.data.slides : slides.value;

    if (
        nextActiveSlideId === liveSlideId.value
        && nextSelectedView === selectedView.value
        && nextRevision === revision.value
        && nextSlidesRevision === slidesRevision.value
    ) {
        return;
    }

    const slidesChanged = nextSlidesRevision !== slidesRevision.value;
    const liveSlideChanged = nextActiveSlideId !== liveSlideId.value;
    const activeSlideChanged = nextRevision !== revision.value;

    if (slidesChanged) {
        slides.value = nextSlides;
        slidesRevision.value = nextSlidesRevision;

        const currentDisplayed = findSlideById(displayedSlide.value?.id ?? null, nextSlides);

        if (currentDisplayed) {
            displayedSlide.value = currentDisplayed;
        } else {
            setDisplayedSlide(nextSlides[0] ?? null);
        }
    }

    selectedView.value = nextSelectedView;
    liveSlideId.value = nextActiveSlideId;
    revision.value = nextRevision;

    if (skipInitialLiveSync.value) {
        skipInitialLiveSync.value = false;
        scheduleAutoAdvance();

        return;
    }

    if (liveSlideChanged && nextActiveSlideId) {
        setDisplayedSlide(payload.data.active_slide ?? findSlideById(nextActiveSlideId, slides.value));

        return;
    }

    if (activeSlideChanged && nextActiveSlideId && displayedSlide.value?.id === nextActiveSlideId) {
        setDisplayedSlide(payload.data.active_slide ?? findSlideById(nextActiveSlideId, slides.value));

        return;
    }

    if (!displayedSlide.value && slides.value.length > 0) {
        setDisplayedSlide(slides.value[0]);
    } else {
        scheduleAutoAdvance();
    }
};

onMounted(async () => {
    setDisplayedSlide(displayedSlide.value);
    await nextTick();
    requestFullscreen().catch(() => undefined);
    window.addEventListener('pointerdown', handleAutoFullscreenGesture, { passive: true });
    window.addEventListener('touchstart', handleAutoFullscreenGesture, { passive: true });
    window.addEventListener('keydown', handleAutoFullscreenGesture);
    autoFullscreenBound = true;

    pollState().catch(() => undefined);
    pollTimer = window.setInterval(() => {
        pollState().catch(() => undefined);
    }, props.viewerConfig.pollIntervalMs);
});

onUnmounted(() => {
    stopAutoAdvance();

    if (autoFullscreenBound) {
        window.removeEventListener('pointerdown', handleAutoFullscreenGesture);
        window.removeEventListener('touchstart', handleAutoFullscreenGesture);
        window.removeEventListener('keydown', handleAutoFullscreenGesture);
    }

    if (pollTimer) {
        window.clearInterval(pollTimer);
    }
});
</script>

<template>
    <Head :title="`${presentationOwner.name} Presentation`" />

    <div ref="presentationShell" class="presentation-shell relative min-h-[100dvh] w-full overflow-auto bg-[#050807]">
        <PresentationCanvas
            :payload="displayedSlide?.slide_payload ?? null"
            :background-image-url="displayedSlide?.preview_image_url ?? null"
            :view-mode="selectedView"
            :is-fullscreen="true"
        />
    </div>
</template>

<style scoped>
.presentation-shell:fullscreen {
    width: 100%;
    height: 100%;
    overflow: auto;
}
</style>
