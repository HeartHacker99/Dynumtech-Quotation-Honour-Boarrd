<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import { ensureFabricLoaded  } from '@/lib/fabric';
import type {FabricStaticCanvas} from '@/lib/fabric';

type SlidePayload = Record<string, unknown> | Array<unknown> | null;
type AnimationPreset =
    | 'fade-in'
    | 'slide-up'
    | 'slide-down'
    | 'slide-left'
    | 'slide-right'
    | 'zoom-in'
    | 'pop-in'
    | 'rotate-in'
    | 'bounce'
    | 'pulse'
    | 'wiggle'
    | 'float'
    | 'flip-in';
type AnimationConfig = {
    preset: AnimationPreset;
    easing: keyof typeof easingFns;
    duration: number;
    delay: number;
    stagger: number;
};
type FabricAnimObject = NonNullable<ReturnType<FabricStaticCanvas['getObjects']>[number]>;
type AnimationBase = {
    left: number;
    top: number;
    scaleX: number;
    scaleY: number;
    angle: number;
    opacity: number;
};
type PartialAnimationConfig = Partial<AnimationConfig> & Record<string, unknown>;

const props = defineProps<{
    payload: SlidePayload;
    backgroundImageUrl?: string | null;
    viewMode?: 'modern' | 'traditional';
    isFullscreen?: boolean;
}>();

const canvasElement = ref<HTMLCanvasElement | null>(null);
const frameElement = ref<HTMLElement | null>(null);
const isReady = ref(false);
const loadError = ref<string | null>(null);
const previousFrameDataUrl = ref<string | null>(null);
const slideSize = ref({ width: 1920, height: 1080 });

let canvas: FabricStaticCanvas | null = null;
let resizeObserver: ResizeObserver | null = null;
let renderIteration = 0;
let animationToken = 0;
const activeAnimationFrames = new Set<number>();

const DEFAULT_WIDTH = 1920;
const DEFAULT_HEIGHT = 1080;
const DEFAULT_ANIMATION: AnimationConfig = {
    preset: 'slide-up',
    duration: 900,
    delay: 0,
    stagger: 120,
    easing: 'easeOutCubic',
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const extractDimension = (value: unknown, fallback: number) => {
    const numeric = typeof value === 'number' ? value : Number(value);

    return Number.isFinite(numeric) && numeric > 0 ? numeric : fallback;
};

const resolveSlideSize = (payload: SlidePayload) => {
    if (!payload || Array.isArray(payload)) {
        return { width: DEFAULT_WIDTH, height: DEFAULT_HEIGHT };
    }

    return {
        width: extractDimension(payload.width, DEFAULT_WIDTH),
        height: extractDimension(payload.height, DEFAULT_HEIGHT),
    };
};

const sanitizePresentationPayload = (payload: SlidePayload): SlidePayload => {
    if (!payload || Array.isArray(payload)) {
        return payload;
    }

    const clonedPayload = JSON.parse(JSON.stringify(payload)) as Record<string, unknown>;

    delete clonedPayload.background;
    delete clonedPayload.backgroundColor;
    delete clonedPayload.backgroundImage;
    delete clonedPayload.overlay;
    delete clonedPayload.overlayColor;
    delete clonedPayload.overlayImage;

    return clonedPayload;
};

const easingFns = {
    linear: (t: number) => t,
    easeOutCubic: (t: number) => 1 - Math.pow(1 - t, 3),
    easeInOutCubic: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    easeOutBack: (t: number) => {
        const c1 = 1.70158;
        const c3 = c1 + 1;

        return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    },
    easeOutElastic: (t: number) => {
        if (t === 0 || t === 1) {
            return t;
        }

        const c4 = (2 * Math.PI) / 3;

        return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1;
    },
    easeOutBounce: (t: number) => {
        const n1 = 7.5625;
        const d1 = 2.75;

        if (t < 1 / d1) {
return n1 * t * t;
}

        if (t < 2 / d1) {
return n1 * (t -= 1.5 / d1) * t + 0.75;
}

        if (t < 2.5 / d1) {
return n1 * (t -= 2.25 / d1) * t + 0.9375;
}

        return n1 * (t -= 2.625 / d1) * t + 0.984375;
    },
};

const frameClasses = computed(() => {
    if (props.isFullscreen) {
        return 'min-h-[100dvh] w-full overflow-auto bg-transparent p-0';
    }

    if (props.viewMode === 'traditional') {
        return 'rounded-[1rem] border border-[#8b6c3c]/45 bg-[#120d08] p-3 shadow-[0_20px_70px_rgba(0,0,0,0.45)] md:p-4';
    }

    return 'rounded-[2rem] border border-white/12 bg-[radial-gradient(circle_at_top,#1c4238_0%,#08110f_62%,#050807_100%)] p-4 shadow-[0_35px_120px_rgba(0,0,0,0.45)] md:p-6';
});

const usePreviewImage = computed(() => !props.payload && Boolean(props.backgroundImageUrl));

const stageClasses = computed(() => {
    if (props.isFullscreen) {
        return 'min-h-[100dvh] w-full rounded-none border-0 bg-transparent px-0 py-0';
    }

    if (props.viewMode === 'traditional') {
        return 'rounded-[0.85rem] border border-[#9c7a42]/40 bg-black/90';
    }

    return 'rounded-[1.5rem] bg-black/80';
});

const resizeCanvas = () => {
    if (usePreviewImage.value || !canvas || !frameElement.value || !canvasElement.value) {
        return;
    }

    const { width, height } = frameElement.value.getBoundingClientRect();

    if (!width || !height) {
        return;
    }

    const baseWidth = slideSize.value.width;
    const baseHeight = slideSize.value.height;
    const scale = Math.min(width / baseWidth, height / baseHeight);
    const renderWidth = Math.max(1, Math.floor(baseWidth * scale));
    const renderHeight = Math.max(1, Math.floor(baseHeight * scale));

    canvasElement.value.width = renderWidth;
    canvasElement.value.height = renderHeight;
    canvasElement.value.style.width = `${renderWidth}px`;
    canvasElement.value.style.height = `${renderHeight}px`;

    canvas.setWidth(renderWidth);
    canvas.setHeight(renderHeight);
    canvas.setZoom?.(scale);
    canvas.renderAll();
};

const captureCurrentFrame = () => {
    if (!canvasElement.value || !isReady.value) {
        return;
    }

    const { width, height } = canvasElement.value;

    if (!width || !height) {
        return;
    }

    previousFrameDataUrl.value = canvasElement.value.toDataURL('image/png');
};

const stopAnimationPlayback = () => {
    animationToken += 1;
    activeAnimationFrames.forEach((id) => cancelAnimationFrame(id));
    activeAnimationFrames.clear();
};

const queueAnimationFrame = (callback: FrameRequestCallback) => {
    const id = requestAnimationFrame((timestamp) => {
        activeAnimationFrames.delete(id);
        callback(timestamp);
    });

    activeAnimationFrames.add(id);
};

const applyAnimationFrame = (
    targetCanvas: FabricStaticCanvas,
    object: FabricAnimObject,
    base: AnimationBase,
    preset: AnimationPreset,
    rawT: number,
    easedT: number,
) => {
    const canvasWidth = canvasElement.value?.width || slideSize.value.width;
    const canvasHeight = canvasElement.value?.height || slideSize.value.height;
    const distance = Math.max(50, Math.min(canvasWidth, canvasHeight) * 0.08);

    object.set(base);

    switch (preset) {
        case 'fade-in':
            object.opacity = base.opacity * easedT;
            break;
        case 'slide-up':
            object.top = base.top + (1 - easedT) * distance;
            object.opacity = base.opacity * Math.min(1, rawT * 1.25);
            break;
        case 'slide-down':
            object.top = base.top - (1 - easedT) * distance;
            object.opacity = base.opacity * Math.min(1, rawT * 1.25);
            break;
        case 'slide-left':
            object.left = base.left + (1 - easedT) * distance;
            object.opacity = base.opacity * Math.min(1, rawT * 1.25);
            break;
        case 'slide-right':
            object.left = base.left - (1 - easedT) * distance;
            object.opacity = base.opacity * Math.min(1, rawT * 1.25);
            break;
        case 'zoom-in':
            object.scaleX = base.scaleX * (0.35 + 0.65 * easedT);
            object.scaleY = base.scaleY * (0.35 + 0.65 * easedT);
            object.opacity = base.opacity * Math.min(1, rawT * 1.2);
            break;
        case 'pop-in': {
            const overshoot = rawT < 0.7
                ? 0.35 + 0.85 * (rawT / 0.7)
                : 1.2 - 0.2 * ((rawT - 0.7) / 0.3);
            object.scaleX = base.scaleX * overshoot;
            object.scaleY = base.scaleY * overshoot;
            object.opacity = base.opacity * Math.min(1, rawT * 1.3);
            break;
        }
        case 'rotate-in':
            object.angle = base.angle - (1 - easedT) * 35;
            object.scaleX = base.scaleX * (0.9 + 0.1 * easedT);
            object.scaleY = base.scaleY * (0.9 + 0.1 * easedT);
            object.opacity = base.opacity * Math.min(1, rawT * 1.2);
            break;
        case 'bounce':
            object.top = base.top - Math.sin(rawT * Math.PI) * distance * 0.28 * (1 - rawT * 0.25);
            break;
        case 'pulse': {
            const pulse = 1 + Math.sin(rawT * Math.PI) * 0.08;
            object.scaleX = base.scaleX * pulse;
            object.scaleY = base.scaleY * pulse;
            break;
        }
        case 'wiggle':
            object.angle = base.angle + Math.sin(rawT * Math.PI * 4) * (1 - rawT * 0.2) * 10;
            break;
        case 'float':
            object.top = base.top - Math.sin(rawT * Math.PI * 2) * distance * 0.12;
            object.opacity = base.opacity * (0.92 + 0.08 * Math.sin(rawT * Math.PI));
            break;
        case 'flip-in':
            object.scaleX = base.scaleX * (0.08 + 0.92 * easedT);
            object.opacity = base.opacity * Math.min(1, rawT * 1.35);
            break;
        default:
            object.opacity = base.opacity * easedT;
            break;
    }

    object.setCoords();
    targetCanvas.requestRenderAll?.() || targetCanvas.renderAll();
};

const getAnimationObjects = (targetCanvas: FabricStaticCanvas) =>
    targetCanvas.getObjects().filter((object) =>
        object
        && object.visible !== false
        && object.excludeFromExport !== true
        && object.opacity !== 0
        && object.editorAnimation,
    );

const normalizeAnimationConfig = (value: unknown): AnimationConfig => ({
    ...DEFAULT_ANIMATION,
    ...((value && typeof value === 'object' ? value : {}) as PartialAnimationConfig),
});

const runPresentationAnimation = async (targetCanvas: FabricStaticCanvas) => {
    const objects = getAnimationObjects(targetCanvas);

    if (!objects.length) {
        return;
    }

    const token = ++animationToken;
    const sorted = [...objects].sort((a, b) => (a.top || 0) - (b.top || 0) || (a.left || 0) - (b.left || 0));
    let remaining = sorted.length;

    await new Promise<void>((resolve) => {
        sorted.forEach((object, index) => {
            const cfg = normalizeAnimationConfig(object.editorAnimation);
            const easing = easingFns[cfg.easing] || easingFns.easeOutCubic;
            const base: AnimationBase = {
                left: object.left || 0,
                top: object.top || 0,
                scaleX: object.scaleX || 1,
                scaleY: object.scaleY || 1,
                angle: object.angle || 0,
                opacity: typeof object.opacity === 'number' ? object.opacity : 1,
            };
            const delay = (cfg.delay || 0) + index * (cfg.stagger ?? DEFAULT_ANIMATION.stagger);
            const duration = cfg.duration || DEFAULT_ANIMATION.duration;
            const startTime = performance.now() + delay;

            applyAnimationFrame(targetCanvas, object, base, cfg.preset || DEFAULT_ANIMATION.preset, 0, 0);

            const step = (now: number) => {
                if (token !== animationToken) {
                    resolve();

                    return;
                }

                if (now < startTime) {
                    queueAnimationFrame(step);

                    return;
                }

                const rawT = clamp((now - startTime) / duration, 0, 1);
                const easedT = easing(rawT);

                applyAnimationFrame(targetCanvas, object, base, cfg.preset || DEFAULT_ANIMATION.preset, rawT, easedT);

                if (rawT < 1) {
                    queueAnimationFrame(step);

                    return;
                }

                object.set(base);
                object.setCoords();
                targetCanvas.requestRenderAll?.() || targetCanvas.renderAll();
                remaining -= 1;

                if (remaining === 0) {
                    resolve();
                }
            };

            queueAnimationFrame(step);
        });
    });
};

const renderPayload = async () => {
    if (usePreviewImage.value) {
        stopAnimationPlayback();
        previousFrameDataUrl.value = null;
        loadError.value = null;
        isReady.value = true;

        return;
    }

    if (!canvas) {
        return;
    }

    const currentRender = ++renderIteration;
    stopAnimationPlayback();
    loadError.value = null;
    captureCurrentFrame();
    isReady.value = false;

    if (!props.payload) {
        slideSize.value = resolveSlideSize(props.payload);
        previousFrameDataUrl.value = null;
        canvas.clear();
        resizeCanvas();
        canvas.renderAll();
        isReady.value = true;

        return;
    }

    try {
        slideSize.value = resolveSlideSize(props.payload);

        await new Promise<void>((resolve, reject) => {
            try {
                canvas?.loadFromJSON(sanitizePresentationPayload(props.payload), () => {
                    for (const object of canvas?.getObjects() || []) {
                        object.selectable = false;
                        object.evented = false;
                    }

                    resizeCanvas();
                    canvas?.renderAll();
                    resolve();
                });
            } catch (error) {
                reject(error);
            }
        });

        if (currentRender !== renderIteration) {
            return;
        }

        previousFrameDataUrl.value = null;
        isReady.value = true;
        await runPresentationAnimation(canvas);
    } catch (error) {
        if (currentRender !== renderIteration) {
            return;
        }

        loadError.value = error instanceof Error ? error.message : 'Presentation slide could not be rendered.';
    }
};

const initializeCanvas = async () => {
    if (usePreviewImage.value || !canvasElement.value) {
        return;
    }

    const fabric = await ensureFabricLoaded();

    if (!fabric) {
        loadError.value = 'Presentation renderer could not be loaded.';

        return;
    }

    canvas = new fabric.StaticCanvas(canvasElement.value, {
        width: slideSize.value.width,
        height: slideSize.value.height,
        renderOnAddRemove: false,
        selection: false,
        preserveObjectStacking: true,
    });

    resizeCanvas();
    await renderPayload();
};

onMounted(async () => {
    await nextTick();
    await initializeCanvas();

    if (frameElement.value) {
        resizeObserver = new ResizeObserver(() => resizeCanvas());
        resizeObserver.observe(frameElement.value);
    }
});

watch(
    () => [props.payload, props.backgroundImageUrl, props.isFullscreen],
    async () => {
        slideSize.value = resolveSlideSize(props.payload);

        if (!usePreviewImage.value && !canvas) {
            await nextTick();
            await initializeCanvas();

            return;
        }

        await renderPayload();
    },
    { deep: true },
);

onUnmounted(() => {
    stopAnimationPlayback();
    resizeObserver?.disconnect();
    canvas?.dispose();
    canvas = null;
});
</script>

<template>
    <div :class="frameClasses">
        <div ref="frameElement" :class="['relative flex h-full min-h-[320px] w-full items-center justify-center overflow-hidden', stageClasses]">
            <img
                v-if="usePreviewImage && backgroundImageUrl"
                :src="backgroundImageUrl"
                alt="Slide preview"
                class="absolute inset-0 z-10 m-auto max-h-full max-w-full object-contain"
            />

            <canvas
                v-show="!usePreviewImage"
                ref="canvasElement"
                :class="props.isFullscreen ? 'block max-h-full max-w-full rounded-none shadow-none' : 'block max-h-full max-w-full rounded-[1.25rem] shadow-2xl'"
            />

            <div
                v-if="previousFrameDataUrl"
                :class="props.isFullscreen ? 'absolute inset-0 z-10 flex items-center justify-center bg-transparent' : 'absolute inset-0 z-10 flex items-center justify-center bg-black'"
            >
                <img :src="previousFrameDataUrl" alt="Current slide frame" class="h-full w-full object-contain" />
            </div>

            <div
                v-if="!usePreviewImage && !payload && backgroundImageUrl"
                class="absolute inset-0 flex items-center justify-center"
            >
                <img :src="backgroundImageUrl" alt="Slide preview" class="m-auto max-h-full max-w-full object-contain opacity-90" />
            </div>

            <div :class="props.isFullscreen ? 'absolute inset-0 z-20 flex items-center justify-center bg-black/35 p-6 text-center text-sm text-white/85' : 'absolute inset-0 z-20 flex items-center justify-center bg-black/70 p-6 text-center text-sm text-white/85'" v-if="loadError">
                {{ loadError }}
            </div>

            <div
                v-if="!isReady && !loadError && !previousFrameDataUrl"
                :class="props.isFullscreen ? 'absolute inset-0 z-20 flex items-center justify-center bg-transparent text-sm font-medium text-white/85' : 'absolute inset-0 z-20 flex items-center justify-center bg-black/60 text-sm font-medium text-white/85'"
            >
                Loading presentation...
            </div>
        </div>
    </div>
</template>
