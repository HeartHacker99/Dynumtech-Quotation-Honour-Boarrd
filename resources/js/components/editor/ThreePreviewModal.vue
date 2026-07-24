<script setup lang="ts">
import {
    Camera,
    Maximize2,
    Minimize2,
    Pause,
    Play,
    RefreshCw,
    RotateCcw,
    Sparkles,
    X,
} from 'lucide-vue-next';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { Button } from '@/components/ui/button';

type BoardShapePayload =
    | {
    type: 'rect';
    width: number;
    height: number;
    rx?: number;
    ry?: number;
}
    | {
    type: 'ellipse' | 'circle';
    width: number;
    height: number;
    rx?: number;
    ry?: number;
}
    | {
    type: 'polygon';
    width: number;
    height: number;
    points: Array<{ x: number; y: number }>;
}
    | {
    type: 'path';
    width: number;
    height: number;
    path: Array<Array<string | number>>;
    };

type MaterialPalette = {
    sideBase: string;
    sideLight: string;
    backBase: string;
    edgeLine: string;
    sheen: string;
    roughness: number;
    metalness: number;
    bumpScale: number;
};

type PreviewLayerPayload = {
    name: string;
    type: string;
    role: string;
    geometryMode?: string;
    surfaceTarget?: string | null;
    material: string;
    finish?: string;
    depth: number;
    layer: number;
    left: number;
    top: number;
    width: number;
    height: number;
    rx?: number;
    ry?: number;
    angle?: number;
    fill?: string;
    stroke?: string;
    strokeWidth?: number;
    opacity?: number;
    scaleX?: number;
    scaleY?: number;
    originX?: string;
    originY?: string;
    transformedLeft?: number;
    transformedTop?: number;
    transformedWidth?: number;
    transformedHeight?: number;
    normalizedX?: number;
    normalizedY?: number;
    normalizedWidth?: number;
    normalizedHeight?: number;
    localWidth?: number;
    localHeight?: number;
    localSceneWidth?: number;
    localSceneHeight?: number;
    sceneX?: number;
    sceneY?: number;
    sceneZ?: number;
    sceneWidth?: number;
    sceneHeight?: number;
    sceneScale?: number;
    fabricIndex?: number;
    textureWidth?: number;
    textureHeight?: number;
    skippedReason?: string | null;
    render?: boolean;
    rendered?: boolean;
    fallbackUsed?: boolean;
    textureDataUrl?: string | null;
    shape: BoardShapePayload;
    preview3d?: Record<string, unknown>;
};

type BoardPreviewPayload = {
    mode?: 'board';
    textureDataUrl: string;
    shape: BoardShapePayload;
    palette: MaterialPalette;
    title?: string | null;
};

type ObjectDrivenPreviewPayload = {
    mode: 'object-driven';
    title?: string | null;
    sourceCanvasWidth: number;
    sourceCanvasHeight: number;
    sceneWidth?: number;
    sceneHeight?: number;
    sceneScale?: number;
    canvasAspectRatio?: number;
    layerGap?: number;
    productBounds?: {
        left: number;
        top: number;
        width: number;
        height: number;
    } | null;
    physicalObjectCount?: number;
    presentationObjectCount?: number;
    skippedObjectCount?: number;
    renderedMeshCount?: number;
    decalCount?: number;
    fullCanvasTextureUsed?: boolean;
    fullArtboardMeshUsed?: boolean;
    backgroundColor?: string | null;
    objects: PreviewLayerPayload[];
};

type PreviewPayload = BoardPreviewPayload | ObjectDrivenPreviewPayload;

declare global {
    interface Window {
        __creativeHonourEditor3DBridge?: {
            getPreviewPayload: () => PreviewPayload | Promise<PreviewPayload | null> | null;
        };
        __nonHonour3DDebug?: Record<string, unknown> & {
            cameraBounds?: Record<string, number> | null;
        };
    }
}

const AUTO_ROTATE_SWING = Math.PI * 0.34;
const AUTO_ROTATE_STEP = 0.0038;
const DEFAULT_TARGET = new THREE.Vector3(0, 0.15, 0);
const PAN_LIMIT_X = 0.85;
const PAN_LIMIT_Y = 0.9;
const PAN_LIMIT_Z = 0.45;

const open = defineModel<boolean>('open', { default: false });

const panelRef = ref<HTMLElement | null>(null);
const viewportRef = ref<HTMLElement | null>(null);
const loading = ref(false);
const loadingMessage = ref('');
const errorMessage = ref('');
const previewTitle = ref('3D Board Preview');
const autoRotate = ref(true);
const isFullscreen = ref(false);
const activeView = ref<'front' | 'angle' | 'side'>('front');

const state = {
    renderer: null as THREE.WebGLRenderer | null,
    scene: null as THREE.Scene | null,
    camera: null as THREE.PerspectiveCamera | THREE.OrthographicCamera | null,
    cameraMode: 'perspective' as 'perspective' | 'orthographic',
    controls: null as OrbitControls | null,
    frameId: 0 as number,
    resizeObserver: null as ResizeObserver | null,
    boardGroup: null as THREE.Group | null,
    texture: null as THREE.Texture | null,
    woodTexture: null as THREE.Texture | null,
    shadowPlane: null as THREE.Mesh | null,
    fullscreenHandler: null as (() => void) | null,
    autoRotateDirection: 1 as 1 | -1,
    autoRotateCenterAzimuth: 0.42,
    objectDrivenSceneWidth: 0,
    objectDrivenSceneHeight: 0,
};

const canCapture = computed(() => !loading.value && !errorMessage.value && !!state.renderer);

function updateNonHonourCameraDebug() {
    const debug = window.__nonHonour3DDebug;

    if (!debug || !(state.camera instanceof THREE.OrthographicCamera)) {
        return;
    }

    window.__nonHonour3DDebug = {
        ...debug,
        cameraType: 'orthographic',
        cameraBounds: {
            left: state.camera.left,
            right: state.camera.right,
            top: state.camera.top,
            bottom: state.camera.bottom,
            near: state.camera.near,
            far: state.camera.far,
        },
    };
}

function setLoading(next: boolean, message = '') {
    loading.value = next;
    loadingMessage.value = message;
}

function resizeRenderer() {
    if (!viewportRef.value || !state.renderer || !state.camera) {
        return;
    }

    const width = Math.max(320, Math.floor(viewportRef.value.clientWidth || 0));
    const height = Math.max(320, Math.floor(viewportRef.value.clientHeight || 0));

    state.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    state.renderer.setSize(width, height, false);

    if (state.camera instanceof THREE.PerspectiveCamera) {
        state.camera.aspect = width / Math.max(1, height);
        state.camera.updateProjectionMatrix();
    } else if (state.camera instanceof THREE.OrthographicCamera) {
        const designWidth = Math.max(1, state.objectDrivenSceneWidth || 0);
        const designHeight = Math.max(1, state.objectDrivenSceneHeight || 0);
        const viewportAspect = width / Math.max(1, height);
        const designAspect = designWidth / designHeight;
        const visibleWidth = viewportAspect > designAspect
            ? designHeight * viewportAspect
            : designWidth;
        const visibleHeight = viewportAspect > designAspect
            ? designHeight
            : designWidth / Math.max(0.001, viewportAspect);

        state.camera.left = -visibleWidth / 2;
        state.camera.right = visibleWidth / 2;
        state.camera.top = visibleHeight / 2;
        state.camera.bottom = -visibleHeight / 2;
        state.camera.updateProjectionMatrix();
        updateNonHonourCameraDebug();
    }
}

function createControls(camera: THREE.Camera, domElement: HTMLElement) {
    const controls = new OrbitControls(camera, domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = true;
    controls.panSpeed = 0.85;
    controls.screenSpacePanning = true;
    controls.minDistance = 2.4;
    controls.maxDistance = 9.5;
    controls.maxPolarAngle = Math.PI * 0.88;
    controls.target.copy(DEFAULT_TARGET);
    controls.autoRotate = false;
    controls.mouseButtons = {
        LEFT: THREE.MOUSE.ROTATE,
        MIDDLE: THREE.MOUSE.DOLLY,
        RIGHT: THREE.MOUSE.PAN,
    };

    return controls;
}

function setCameraMode(
    mode: 'perspective' | 'orthographic',
    designWidth = 0,
    designHeight = 0,
) {
    if (!state.renderer || !viewportRef.value) {
        return;
    }

    const cameraMatchesMode = mode === 'orthographic'
        ? state.camera instanceof THREE.OrthographicCamera
        : state.camera instanceof THREE.PerspectiveCamera;

    if (state.cameraMode === mode && state.camera && cameraMatchesMode) {
        if (mode === 'orthographic') {
            state.objectDrivenSceneWidth = Math.max(1, designWidth || state.objectDrivenSceneWidth || 1);
            state.objectDrivenSceneHeight = Math.max(1, designHeight || state.objectDrivenSceneHeight || 1);
        }
        resizeRenderer();
        return;
    }

    state.controls?.dispose();
    state.controls = null;

    if (mode === 'orthographic') {
        state.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -100, 100);
        state.camera.position.set(0, 0, 10);
        state.camera.lookAt(0, 0, 0);
        state.objectDrivenSceneWidth = Math.max(1, designWidth || state.objectDrivenSceneWidth || 1);
        state.objectDrivenSceneHeight = Math.max(1, designHeight || state.objectDrivenSceneHeight || 1);
    } else {
        state.camera = new THREE.PerspectiveCamera(24, 1, 0.1, 100);
        state.camera.position.set(2.2, 0.95, 4.6);
        state.objectDrivenSceneWidth = 0;
        state.objectDrivenSceneHeight = 0;
    }

    state.cameraMode = mode;
    state.controls = createControls(state.camera, state.renderer.domElement);
    resizeRenderer();
}

function disposeTexture(texture: THREE.Texture | null) {
    texture?.dispose();
}

function disposeObject(object: THREE.Object3D | null) {
    if (!object) {
return;
}

    object.traverse((child: any) => {
        const mesh = child as THREE.Mesh;

        if (mesh.geometry) {
            mesh.geometry.dispose();
        }

        const material = mesh.material;

        if (Array.isArray(material)) {
            material.forEach((mat) => mat?.dispose?.());
        } else {
            material?.dispose?.();
        }
    });
}

function clearBoardGroup() {
    if (state.boardGroup && state.scene) {
        state.scene.remove(state.boardGroup);
        disposeObject(state.boardGroup);
        state.boardGroup = null;
    }

    disposeTexture(state.texture);
    disposeTexture(state.woodTexture);
    state.texture = null;
    state.woodTexture = null;

}

function disposeAll() {
    if (state.frameId) {
        cancelAnimationFrame(state.frameId);
        state.frameId = 0;
    }

    if (state.resizeObserver) {
        state.resizeObserver.disconnect();
        state.resizeObserver = null;
    }

    clearBoardGroup();

    if (state.shadowPlane && state.scene) {
        state.scene.remove(state.shadowPlane);
        disposeObject(state.shadowPlane);
        state.shadowPlane = null;
    }

    state.controls?.dispose();
    state.controls = null;

    if (state.renderer) {
        state.renderer.dispose();
        state.renderer.forceContextLoss?.();
        state.renderer.domElement.remove();
        state.renderer = null;
    }

    state.scene = null;
    state.camera = null;
    state.cameraMode = 'perspective';
    state.objectDrivenSceneWidth = 0;
    state.objectDrivenSceneHeight = 0;
}

function buildShape(payload: BoardShapePayload, width: number, height: number) {
    const shape = new THREE.Shape();

    const normalizePoint = (x: number, y: number) => ({
        x: ((x / Math.max(1, payload.width)) - 0.5) * width,
        y: (0.5 - y / Math.max(1, payload.height)) * height,
    });

    if (payload.type === 'polygon' && payload.points.length) {
        payload.points.forEach((point, index) => {
            const normalized = normalizePoint(point.x, point.y);

            if (index === 0) {
shape.moveTo(normalized.x, normalized.y);
} else {
shape.lineTo(normalized.x, normalized.y);
}
        });
        shape.closePath();

        return shape;
    }

    if (payload.type === 'path' && payload.path.length) {
        let started = false;

        payload.path.forEach((segment) => {
            const command = String(segment[0] || '').toUpperCase();

            if (command === 'M' || command === 'L') {
                const point = normalizePoint(Number(segment[1] || 0), Number(segment[2] || 0));

                if (!started || command === 'M') {
                    shape.moveTo(point.x, point.y);
                    started = true;
                } else {
                    shape.lineTo(point.x, point.y);
                }
            } else if (command === 'Q') {
                const cp = normalizePoint(Number(segment[1] || 0), Number(segment[2] || 0));
                const end = normalizePoint(Number(segment[3] || 0), Number(segment[4] || 0));
                shape.quadraticCurveTo(cp.x, cp.y, end.x, end.y);
                started = true;
            } else if (command === 'C') {
                const cp1 = normalizePoint(Number(segment[1] || 0), Number(segment[2] || 0));
                const cp2 = normalizePoint(Number(segment[3] || 0), Number(segment[4] || 0));
                const end = normalizePoint(Number(segment[5] || 0), Number(segment[6] || 0));
                shape.bezierCurveTo(cp1.x, cp1.y, cp2.x, cp2.y, end.x, end.y);
                started = true;
            } else if (command === 'Z') {
                shape.closePath();
            }
        });

        if (started) {
            shape.closePath();

            return shape;
        }
    }

    if (payload.type === 'ellipse' || payload.type === 'circle') {
        shape.absellipse(0, 0, width / 2, height / 2, 0, Math.PI * 2, false, 0);
        return shape;
    }

    const r = Math.max(
        0,
        Math.min(
            ((payload.type === 'rect' ? Number(payload.rx || payload.ry || 0) : 0) / Math.max(1, payload.width)) * width,
            width / 2,
            height / 2,
        ),
    );

    const left = -width / 2;
    const right = width / 2;
    const top = height / 2;
    const bottom = -height / 2;

    if (r > 0) {
        shape.moveTo(left + r, bottom);
        shape.lineTo(right - r, bottom);
        shape.quadraticCurveTo(right, bottom, right, bottom + r);
        shape.lineTo(right, top - r);
        shape.quadraticCurveTo(right, top, right - r, top);
        shape.lineTo(left + r, top);
        shape.quadraticCurveTo(left, top, left, top - r);
        shape.lineTo(left, bottom + r);
        shape.quadraticCurveTo(left, bottom, left + r, bottom);
        shape.closePath();
    } else {
        shape.moveTo(left, bottom);
        shape.lineTo(right, bottom);
        shape.lineTo(right, top);
        shape.lineTo(left, top);
        shape.closePath();
    }

    return shape;
}

function applyPlanarUvs(geometry: THREE.BufferGeometry) {
    geometry.computeBoundingBox();
    const box = geometry.boundingBox;

    if (!box) {
return;
}

    const position = geometry.getAttribute('position');
    const uv = new Float32Array((position.count || 0) * 2);
    const width = Math.max(1e-6, box.max.x - box.min.x);
    const height = Math.max(1e-6, box.max.y - box.min.y);

    for (let i = 0; i < position.count; i += 1) {
        const x = position.getX(i);
        const y = position.getY(i);
        uv[i * 2] = (x - box.min.x) / width;
        uv[i * 2 + 1] = (y - box.min.y) / height;
    }

    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

function hexToRgb(hex: string) {
    const normalized = String(hex || '').trim().replace('#', '');
    const value = normalized.length === 3
        ? normalized.split('').map((ch) => ch + ch).join('')
        : normalized;

    if (!/^[0-9a-fA-F]{6}$/.test(value)) {
        return { r: 168, g: 110, b: 58 };
    }

    return {
        r: parseInt(value.slice(0, 2), 16),
        g: parseInt(value.slice(2, 4), 16),
        b: parseInt(value.slice(4, 6), 16),
    };
}

function rgbToHex(rgb: { r: number; g: number; b: number }) {
    const toHex = (value: number) =>
        Math.max(0, Math.min(255, Math.round(value)))
            .toString(16)
            .padStart(2, '0');

    return `#${toHex(rgb.r)}${toHex(rgb.g)}${toHex(rgb.b)}`;
}

function normalizeThreeColor(value: string, fallback = '#a86e3a') {
    const raw = String(value || '').trim();
    const rgbaMatch = raw.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);

    if (rgbaMatch) {
        return rgbToHex({
            r: Number(rgbaMatch[1]),
            g: Number(rgbaMatch[2]),
            b: Number(rgbaMatch[3]),
        });
    }

    return /^#[0-9a-f]{3,8}$/i.test(raw) ? raw.slice(0, 7) : fallback;
}

function mixRgb(
    a: { r: number; g: number; b: number },
    b: { r: number; g: number; b: number },
    amount: number,
) {
    const t = Math.max(0, Math.min(1, amount));

    return {
        r: a.r + (b.r - a.r) * t,
        g: a.g + (b.g - a.g) * t,
        b: a.b + (b.b - a.b) * t,
    };
}

function shadeHex(hex: string, amount: number) {
    const rgb = hexToRgb(hex);
    const target = amount >= 0 ? { r: 255, g: 255, b: 255 } : { r: 0, g: 0, b: 0 };

    return rgbToHex(mixRgb(rgb, target, Math.abs(amount)));
}

function deriveWoodPaletteFromTexture(
    texture: THREE.Texture,
    fallback: MaterialPalette,
): MaterialPalette {
    const image = texture.image as CanvasImageSource | undefined;

    if (!image) {
        return fallback;
    }

    try {
        const canvas = document.createElement('canvas');
        const width = Number((image as any).naturalWidth || (image as any).videoWidth || (image as any).width || 0);
        const height = Number((image as any).naturalHeight || (image as any).videoHeight || (image as any).height || 0);

        if (!width || !height) {
            return fallback;
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });

        if (!ctx) {
return fallback;
}

        ctx.drawImage(image, 0, 0, width, height);
        const { data } = ctx.getImageData(0, 0, width, height);

        let totalR = 0;
        let totalG = 0;
        let totalB = 0;
        let count = 0;

        const startX = Math.floor(width * 0.08);
        const endX = Math.ceil(width * 0.92);
        const startY = Math.floor(height * 0.08);
        const endY = Math.ceil(height * 0.92);

        for (let y = startY; y < endY; y += 3) {
            for (let x = startX; x < endX; x += 3) {
                const idx = (y * width + x) * 4;
                const a = data[idx + 3];
                const r = data[idx];
                const g = data[idx + 1];
                const b = data[idx + 2];
                const brightness = (r + g + b) / 3;

                if (a < 24) {
continue;
}

                if (brightness > 247) {
continue;
}

                if (brightness < 25) {
continue;
}

                totalR += r;
                totalG += g;
                totalB += b;
                count += 1;
            }
        }

        if (!count) {
            return fallback;
        }

        const base = rgbToHex({
            r: totalR / count,
            g: totalG / count,
            b: totalB / count,
        });

        return {
            ...fallback,
            sideBase: shadeHex(base, -0.18),
            sideLight: shadeHex(base, 0.08),
            backBase: shadeHex(base, -0.28),
            edgeLine: shadeHex(base, -0.55),
            sheen: shadeHex(base, 0.24),
        };
    } catch {
        return fallback;
    }
}

function createWoodTexture(palette: MaterialPalette) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;

    const ctx = canvas.getContext('2d');

    if (!ctx) {
return null;
}

    const gradient = ctx.createLinearGradient(0, 0, canvas.width, 0);
    gradient.addColorStop(0, palette.sideBase);
    gradient.addColorStop(0.5, palette.sideLight);
    gradient.addColorStop(1, palette.backBase);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    for (let i = 0; i < 46; i += 1) {
        const x = (i / 46) * canvas.width;
        const grainBase = hexToRgb(palette.edgeLine);
        ctx.strokeStyle = `rgba(${grainBase.r}, ${grainBase.g}, ${grainBase.b}, ${0.05 + (i % 6) * 0.014})`;
        ctx.lineWidth = 1 + (i % 2);
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.bezierCurveTo(x + 8, 120, x - 6, 320, x + 4, canvas.height);
        ctx.stroke();
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(1.3, 1.2);
    texture.colorSpace = THREE.SRGBColorSpace;

    return texture;
}

function textureFromDataUrl(dataUrl: string) {
    return new Promise<THREE.Texture>((resolve, reject) => {
        const loader = new THREE.TextureLoader();
        loader.load(
            dataUrl,
            (texture: THREE.Texture) => {
                texture.colorSpace = THREE.SRGBColorSpace;
                texture.needsUpdate = true;
                resolve(texture);
            },
            undefined,
            (error: unknown) => reject(error),
        );
    });
}

function captureAutoRotateCenter() {
    if (!state.camera || !state.controls) {
return;
}

    const offset = state.camera.position.clone().sub(state.controls.target);
    const spherical = new THREE.Spherical().setFromVector3(offset);
    state.autoRotateCenterAzimuth = spherical.theta;
    state.autoRotateDirection = 1;
}

function applyLimitedAutoRotate() {
    if (!state.camera || !state.controls || !autoRotate.value) {
return;
}

    const offset = state.camera.position.clone().sub(state.controls.target);
    const spherical = new THREE.Spherical().setFromVector3(offset);
    const min = state.autoRotateCenterAzimuth - AUTO_ROTATE_SWING;
    const max = state.autoRotateCenterAzimuth + AUTO_ROTATE_SWING;

    let nextTheta = spherical.theta + AUTO_ROTATE_STEP * state.autoRotateDirection;

    if (nextTheta >= max) {
        nextTheta = max;
        state.autoRotateDirection = -1;
    } else if (nextTheta <= min) {
        nextTheta = min;
        state.autoRotateDirection = 1;
    }

    spherical.theta = nextTheta;
    offset.setFromSpherical(spherical);
    state.camera.position.copy(state.controls.target.clone().add(offset));
    state.camera.lookAt(state.controls.target);
}

function clampPan() {
    if (!state.camera || !state.controls) {
return;
}

    const currentTarget = state.controls.target.clone();
    const clampedTarget = currentTarget.clone();
    clampedTarget.x = THREE.MathUtils.clamp(clampedTarget.x, DEFAULT_TARGET.x - PAN_LIMIT_X, DEFAULT_TARGET.x + PAN_LIMIT_X);
    clampedTarget.y = THREE.MathUtils.clamp(clampedTarget.y, DEFAULT_TARGET.y - PAN_LIMIT_Y, DEFAULT_TARGET.y + PAN_LIMIT_Y);
    clampedTarget.z = THREE.MathUtils.clamp(clampedTarget.z, DEFAULT_TARGET.z - PAN_LIMIT_Z, DEFAULT_TARGET.z + PAN_LIMIT_Z);

    if (!clampedTarget.equals(currentTarget)) {
        const correction = clampedTarget.sub(currentTarget);
        state.controls.target.add(correction);
        state.camera.position.add(correction);
    }
}

function setupScene() {
    if (!viewportRef.value) {
return;
}

    if (state.renderer && state.scene && state.camera && state.controls) {
        if (state.renderer.domElement.parentElement !== viewportRef.value) {
            viewportRef.value.innerHTML = '';
            viewportRef.value.appendChild(state.renderer.domElement);
        }

        resizeRenderer();

        return;
    }

    const scene = new THREE.Scene();
    scene.background = null;

    const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 100);
    camera.position.set(2.2, 0.95, 4.6);

    const renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.domElement.className = 'h-full w-full';

    viewportRef.value.innerHTML = '';
    viewportRef.value.appendChild(renderer.domElement);

    const controls = createControls(camera, renderer.domElement);

    const ambient = new THREE.AmbientLight('#ffffff', 1.2);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight('#fff1d6', 1.85);
    keyLight.position.set(3.8, 5.8, 4.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#dcebff', 0.8);
    fillLight.position.set(-4.4, 2.2, 3.2);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight('#ffd5b7', 0.5);
    rimLight.position.set(-2.4, 3.4, -4.5);
    scene.add(rimLight);

    const shadowPlane = new THREE.Mesh(
        new THREE.CircleGeometry(6.2, 64),
        new THREE.ShadowMaterial({ color: '#000000', opacity: 0.18 }),
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -1.72;
    shadowPlane.scale.set(1.4, 1, 1.05);
    shadowPlane.receiveShadow = true;
    scene.add(shadowPlane);

    state.scene = scene;
    state.camera = camera;
    state.renderer = renderer;
    state.controls = controls;
    state.shadowPlane = shadowPlane;

    state.resizeObserver = new ResizeObserver(() => resizeRenderer());
    state.resizeObserver.observe(viewportRef.value);

    resizeRenderer();
    captureAutoRotateCenter();

    const renderLoop = () => {
        if (!state.renderer || !state.scene || !state.camera || !state.controls) {
return;
}

        state.controls.update();
        clampPan();
        applyLimitedAutoRotate();
        state.renderer.render(state.scene, state.camera);
        state.frameId = requestAnimationFrame(renderLoop);
    };

    renderLoop();
}

function setCameraPosition(x: number, y: number, z: number, view: 'front' | 'angle' | 'side') {
    if (!state.camera || !state.controls) {
return;
}

    activeView.value = view;
    state.camera.position.set(x, y, z);
    state.controls.target.copy(DEFAULT_TARGET);
    state.controls.update();
    captureAutoRotateCenter();
}

function setFrontView() {
    if (state.cameraMode === 'orthographic') {
        if (!state.camera || !state.controls) {
            return;
        }

        activeView.value = 'front';
        state.camera.position.set(0, 0, 10);
        state.controls.target.set(0, 0, 0);
        state.controls.update();
        captureAutoRotateCenter();
        return;
    }

    setCameraPosition(0, 0.18, 5.15, 'front');
}

function setAngleView() {
    setCameraPosition(2.2, 0.95, 4.6, 'angle');
}

function setSideView() {
    setCameraPosition(5.05, 0.3, 0.05, 'side');
}

function resetView() {
    if (state.cameraMode === 'orthographic') {
        setFrontView();
        autoRotate.value = false;
        return;
    }

    setAngleView();
    autoRotate.value = true;
    captureAutoRotateCenter();
}

function normalizeLayerShape(layer: PreviewLayerPayload, unitScale: number): BoardShapePayload {
    const shape = layer.shape || {
        type: layer.type === 'ellipse' ? 'ellipse' : 'rect',
        width: layer.width,
        height: layer.height,
        rx: layer.rx,
        ry: layer.ry,
    };

    const scaledShape: any = {
        ...shape,
        width: Math.max(1, Number(shape.width || layer.width) * unitScale),
        height: Math.max(1, Number(shape.height || layer.height) * unitScale),
    };

    if ('rx' in shape && typeof shape.rx === 'number') {
        scaledShape.rx = shape.rx * unitScale;
    }

    if ('ry' in shape && typeof shape.ry === 'number') {
        scaledShape.ry = shape.ry * unitScale;
    }

    if (Array.isArray((shape as any).points)) {
        scaledShape.points = (shape as any).points.map((point: { x: number; y: number }) => ({
            x: Number(point.x || 0) * unitScale,
            y: Number(point.y || 0) * unitScale,
        }));
    }

    if (Array.isArray((shape as any).path)) {
        scaledShape.path = (shape as any).path.map((segment: Array<string | number>) =>
            segment.map((entry, index) => (index === 0 ? entry : Number(entry) * unitScale)),
        );
    }

    return scaledShape;
}

function getLayerMaterialConfig(layer: PreviewLayerPayload) {
    const materialKey = String(layer.material || '').toLowerCase();
    const baseColor = normalizeThreeColor(String(layer.fill || layer.stroke || '#a86e3a'));

    switch (materialKey) {
        case 'gold':
            return {
                baseColor,
                sideColor: shadeHex(baseColor, -0.18),
                backColor: shadeHex(baseColor, -0.24),
                frontColor: baseColor,
                roughness: 0.35,
                metalness: 0.72,
                opacity: 1,
                transparent: false,
                bumpScale: 0.02,
            };
        case 'silver':
            return {
                baseColor,
                sideColor: shadeHex(baseColor, -0.15),
                backColor: shadeHex(baseColor, -0.2),
                frontColor: baseColor,
                roughness: 0.4,
                metalness: 0.68,
                opacity: 1,
                transparent: false,
                bumpScale: 0.018,
            };
        case 'bronze':
            return {
                baseColor,
                sideColor: shadeHex(baseColor, -0.16),
                backColor: shadeHex(baseColor, -0.22),
                frontColor: baseColor,
                roughness: 0.45,
                metalness: 0.55,
                opacity: 1,
                transparent: false,
                bumpScale: 0.018,
            };
        case 'wood':
            return {
                baseColor,
                sideColor: shadeHex(baseColor, -0.22),
                backColor: shadeHex(baseColor, -0.3),
                frontColor: baseColor,
                roughness: 0.82,
                metalness: 0.02,
                opacity: 1,
                transparent: false,
                bumpScale: 0.02,
            };
        case 'glass':
            return {
                baseColor,
                sideColor: shadeHex(baseColor, -0.08),
                backColor: shadeHex(baseColor, -0.1),
                frontColor: baseColor,
                roughness: 0.08,
                metalness: 0.02,
                opacity: 0.42,
                transparent: true,
                bumpScale: 0.005,
            };
        case 'acrylic':
            return {
                baseColor,
                sideColor: shadeHex(baseColor, -0.1),
                backColor: shadeHex(baseColor, -0.14),
                frontColor: baseColor,
                roughness: 0.12,
                metalness: 0.03,
                opacity: 0.78,
                transparent: true,
                bumpScale: 0.006,
            };
        case 'engraving':
            return {
                baseColor: shadeHex(baseColor, -0.14),
                sideColor: shadeHex(baseColor, -0.24),
                backColor: shadeHex(baseColor, -0.32),
                frontColor: shadeHex(baseColor, -0.06),
                roughness: 0.96,
                metalness: 0,
                opacity: 1,
                transparent: false,
                bumpScale: 0.01,
            };
        case 'decal':
            return {
                baseColor,
                sideColor: shadeHex(baseColor, -0.12),
                backColor: shadeHex(baseColor, -0.16),
                frontColor: baseColor,
                roughness: 0.72,
                metalness: 0.03,
                opacity: 0.96,
                transparent: true,
                bumpScale: 0.006,
            };
        default:
            return {
                baseColor,
                sideColor: shadeHex(baseColor, -0.18),
                backColor: shadeHex(baseColor, -0.24),
                frontColor: baseColor,
                roughness: 0.58,
                metalness: 0.12,
                opacity: 1,
                transparent: false,
                bumpScale: 0.01,
            };
    }
}

function buildObjectDrivenGeometry(
    layer: PreviewLayerPayload,
    shape: THREE.Shape,
    width: number,
    height: number,
    depth: number,
) {
    const geometryMode = String(layer.geometryMode || 'extrude').toLowerCase();

    if (geometryMode === 'lathe') {
        const profile = [
            new THREE.Vector2(0, -height / 2),
            new THREE.Vector2(Math.max(0.001, width * 0.34), -height / 2),
            new THREE.Vector2(Math.max(0.001, width * 0.5), 0),
            new THREE.Vector2(Math.max(0.001, width * 0.34), height / 2),
            new THREE.Vector2(0, height / 2),
        ];
        const geometry = new THREE.LatheGeometry(profile, 48);
        geometry.rotateZ(Math.PI / 2);
        geometry.center();
        return geometry;
    }

    if (geometryMode === 'tube') {
        const radius = Math.max(0.001, Math.min(width, height) * 0.12);
        const curve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(-width / 2, 0, 0),
            new THREE.Vector3(0, 0, depth),
            new THREE.Vector3(width / 2, 0, 0),
        ]);
        const geometry = new THREE.TubeGeometry(curve, 32, radius, 16, false);
        geometry.center();
        return geometry;
    }

    const geometry = new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: false,
        curveSegments: 48,
        steps: 1,
    });
    geometry.center();

    return geometry;
}

async function buildObjectDrivenLayerGroup(
    layer: PreviewLayerPayload,
    sceneWidth: number,
    sceneHeight: number,
) {
    const geometryMode = String(layer.geometryMode || '').toLowerCase();

    if (
        layer.render === false ||
        layer.rendered === false ||
        geometryMode === 'skip' ||
        (['text-decal', 'image-decal'].includes(geometryMode) && !layer.surfaceTarget)
    ) {
        return null;
    }

    const localWidth = Math.max(
        0.001,
        Number(layer.localSceneWidth || 0) || Number(layer.sceneWidth || 0),
    );
    const localHeight = Math.max(
        0.001,
        Number(layer.localSceneHeight || 0) || Number(layer.sceneHeight || 0),
    );
    const sourceShapeWidth = Math.max(1, Number(layer.shape?.width || layer.width || 1));
    const unitScale = Math.max(0.00001, localWidth / sourceShapeWidth);
    const shapePayload = normalizeLayerShape(layer, unitScale);
    shapePayload.width = localWidth;
    shapePayload.height = localHeight;
    const shape = buildShape(shapePayload, localWidth, localHeight);
    const depth = Math.max(0.001, Math.min(0.08, Number(layer.depth || 0.004)));
    const materialConfig = getLayerMaterialConfig(layer);
    const type = String(layer.type || '').toLowerCase();
    const isTextOrImage =
        ['text-decal', 'image-decal'].includes(geometryMode) ||
        type === 'textbox' ||
        type === 'i-text' ||
        type === 'text' ||
        type === 'image' ||
        String(layer.role || '').toLowerCase() === 'logo';
    const texture = isTextOrImage && layer.textureDataUrl
        ? await textureFromDataUrl(layer.textureDataUrl)
        : null;
    const renderOrder = (Number(layer.layer || 0) * 1000) + (Number(layer.fabricIndex || 0));

    if (texture && state.renderer?.capabilities?.getMaxAnisotropy) {
        texture.anisotropy = Math.min(8, state.renderer.capabilities.getMaxAnisotropy());
        texture.minFilter = THREE.LinearMipmapLinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.generateMipmaps = true;
        texture.needsUpdate = true;
    }

    const group = new THREE.Group();
    group.name = `non-honour-3d-${layer.name || layer.fabricIndex || 'object'}`;
    group.userData.nonHonour3D = {
        name: layer.name,
        role: layer.role,
        geometryMode,
        surfaceTarget: layer.surfaceTarget || null,
        fabricIndex: layer.fabricIndex,
        sceneX: layer.sceneX,
        sceneY: layer.sceneY,
        sceneZ: layer.sceneZ,
    };

    if (texture) {
        const image = texture.image as { width?: number; height?: number } | undefined;
        const textureWidth = Number(image?.width || layer.textureWidth || 0);
        const textureHeight = Number(image?.height || layer.textureHeight || 0);
        const textureAspect = textureWidth > 0 && textureHeight > 0
            ? textureWidth / textureHeight
            : localWidth / localHeight;
        const frameAspect = localWidth / localHeight;
        const planeWidth = textureAspect > frameAspect
            ? localWidth
            : localHeight * textureAspect;
        const planeHeight = textureAspect > frameAspect
            ? localWidth / textureAspect
            : localHeight;
        const planeGeometry = new THREE.PlaneGeometry(planeWidth, planeHeight);
        const planeMaterial = new THREE.MeshBasicMaterial({
            map: texture,
            color: '#ffffff',
            transparent: true,
            alphaTest: 0.01,
            opacity: Math.max(0, Math.min(1, Number(layer.opacity ?? 1))),
            depthWrite: false,
            side: THREE.DoubleSide,
        });
        const plane = new THREE.Mesh(planeGeometry, planeMaterial);
        plane.position.z = depth / 2 + 0.001;
        plane.renderOrder = renderOrder;
        group.add(plane);
    } else {
        const physicalGeometry = buildObjectDrivenGeometry(
            layer,
            shape,
            localWidth,
            localHeight,
            depth,
        );

        const frontMaterial = new THREE.MeshStandardMaterial({
            color: materialConfig.frontColor,
            transparent: materialConfig.transparent,
            opacity: materialConfig.opacity,
            roughness: materialConfig.roughness,
            metalness: materialConfig.metalness,
            side: THREE.DoubleSide,
        });
        const sideMaterial = new THREE.MeshStandardMaterial({
            color: materialConfig.sideColor,
            transparent: materialConfig.transparent,
            opacity: materialConfig.opacity,
            roughness: materialConfig.roughness,
            metalness: materialConfig.metalness,
        });
        const mesh = new THREE.Mesh(physicalGeometry, [frontMaterial, sideMaterial]);
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        mesh.renderOrder = renderOrder;
        group.add(mesh);
    }

    group.position.set(
        Number(layer.sceneX ?? 0),
        Number(layer.sceneY ?? 0),
        Number(layer.sceneZ ?? 0),
    );
    group.rotation.set(0, 0, -(Number(layer.angle || 0) * Math.PI) / 180);
    group.renderOrder = renderOrder;

    return group;
}

async function buildPreview() {
    const bridge = window.__creativeHonourEditor3DBridge;

    if (!bridge?.getPreviewPayload) {
        errorMessage.value = '3D preview bridge is not available.';

        return;
    }

    setLoading(true, 'Building 3D preview...');
    errorMessage.value = '';

    try {
        setupScene();

        const payload = await bridge.getPreviewPayload();

        if (!payload) {
            throw new Error('Unable to read the current 2D board for 3D preview.');
        }

        clearBoardGroup();

        if (payload.mode === 'object-driven') {
            const sceneHeight = Number(payload.sceneHeight || 0) || (
                Number(payload.sceneScale || 0) * Math.max(1, Number(payload.sourceCanvasHeight || 0))
            ) || 3;
            const sceneWidth = Number(payload.sceneWidth || 0) || (
                Number(payload.sceneScale || 0) * Math.max(1, Number(payload.sourceCanvasWidth || 0))
            ) || sceneHeight;
            const group = new THREE.Group();

            for (const layer of payload.objects) {
                const layerGroup = await buildObjectDrivenLayerGroup(
                    layer,
                    sceneWidth,
                    sceneHeight,
                );

                if (layerGroup) {
                    group.add(layerGroup);
                }
            }

            group.rotation.set(0, 0, 0);
            group.position.set(0, 0, 0);

            state.boardGroup = group;
            state.scene?.add(group);
            if (state.renderer) {
                state.renderer.shadowMap.enabled = false;
            }
            if (state.shadowPlane) {
                state.shadowPlane.visible = false;
            }
            state.scene.background = new THREE.Color(
                normalizeThreeColor(String(payload.backgroundColor || '#edf4f1'), '#edf4f1'),
            );
            const templateType = String(
                (window.__nonHonour3DDebug as { templateType?: string } | undefined)?.templateType ||
                    '',
            ).toLowerCase();
            const productLabel = templateType === 'corporate_award' || templateType === 'award'
                ? 'Award'
                : templateType === 'medal' || templateType === 'medals'
                    ? 'Medal'
                    : templateType === 'plaque'
                        ? 'Plaque'
                        : templateType === 'trophy' || templateType === 'trophies'
                            ? 'Trophy'
                            : 'Product';
            previewTitle.value = `3D ${productLabel} Preview`;
            setCameraMode('orthographic', sceneWidth, sceneHeight);
            setFrontView();
            autoRotate.value = false;
            activeView.value = 'front';
        } else {
            previewTitle.value = '3D Board Preview';
            setCameraMode('perspective');
            const texture = await textureFromDataUrl(payload.textureDataUrl);

            if (state.renderer?.capabilities?.getMaxAnisotropy) {
                texture.anisotropy = Math.min(16, state.renderer.capabilities.getMaxAnisotropy());
            }

            texture.minFilter = THREE.LinearMipmapLinearFilter;
            texture.magFilter = THREE.LinearFilter;
            texture.generateMipmaps = true;
            texture.needsUpdate = true;
            state.texture = texture;

            const palette = deriveWoodPaletteFromTexture(texture, payload.palette);

            const aspect = payload.shape.width / Math.max(1, payload.shape.height);
            const boardHeight = aspect >= 1 ? 2.55 : 3.0;
            const boardWidth = boardHeight * aspect;
            const boardDepth = Math.max(0.12, Math.min(boardWidth, boardHeight) * 0.1);
            const shape = buildShape(payload.shape, boardWidth, boardHeight);

            const woodTexture = createWoodTexture(palette);

            if (woodTexture && state.renderer?.capabilities?.getMaxAnisotropy) {
                woodTexture.anisotropy = Math.min(8, state.renderer.capabilities.getMaxAnisotropy());
                woodTexture.minFilter = THREE.LinearMipmapLinearFilter;
                woodTexture.magFilter = THREE.LinearFilter;
                woodTexture.generateMipmaps = true;
                woodTexture.needsUpdate = true;
            }

            state.woodTexture = woodTexture;

            const extrude = new THREE.ExtrudeGeometry(shape, {
                depth: boardDepth,
                bevelEnabled: true,
                bevelSegments: 4,
                bevelSize: 0.03,
                bevelThickness: 0.025,
                curveSegments: 48,
                steps: 1,
            });
            extrude.center();

            const sideMaterial = new THREE.MeshStandardMaterial({
                map: woodTexture ?? undefined,
                color: palette.sideBase,
                roughness: payload.palette.roughness,
                metalness: payload.palette.metalness,
                bumpMap: woodTexture ?? undefined,
                bumpScale: payload.palette.bumpScale,
            });

            const capMaterial = new THREE.MeshStandardMaterial({
                color: '#ffffff',
                transparent: true,
                opacity: 0,
                depthWrite: false,
            });

            const bodyMesh = new THREE.Mesh(extrude, [capMaterial, sideMaterial]);
            bodyMesh.castShadow = true;
            bodyMesh.receiveShadow = true;

            const frontGeometry = new THREE.ShapeGeometry(shape, 64);
            frontGeometry.center();
            applyPlanarUvs(frontGeometry);
            const frontMaterial = new THREE.MeshStandardMaterial({
                map: texture,
                transparent: true,
                alphaTest: 0.01,
                roughness: 0.84,
                metalness: 0.02,
                polygonOffset: true,
                polygonOffsetFactor: -1,
                polygonOffsetUnits: -1,
            });
            const frontMesh = new THREE.Mesh(frontGeometry, frontMaterial);
            frontMesh.position.z = boardDepth / 2 + 0.012;
            frontMesh.receiveShadow = true;

            const backGeometry = new THREE.ShapeGeometry(shape, 64);
            backGeometry.center();
            applyPlanarUvs(backGeometry);
            const backMaterial = new THREE.MeshStandardMaterial({
                map: woodTexture ?? undefined,
                color: palette.backBase,
                roughness: 0.82,
                metalness: 0.01,
                bumpMap: woodTexture ?? undefined,
                bumpScale: Math.max(0.008, payload.palette.bumpScale * 0.7),
            });
            const backMesh = new THREE.Mesh(backGeometry, backMaterial);
            backMesh.rotation.y = Math.PI;
            backMesh.position.z = -boardDepth / 2 - 0.012;

            const edges = new THREE.LineSegments(
                new THREE.EdgesGeometry(extrude, 18),
                new THREE.LineBasicMaterial({ color: palette.edgeLine, transparent: true, opacity: 0.28 }),
            );

            const group = new THREE.Group();
            group.add(bodyMesh);
            group.add(frontMesh);
            group.add(backMesh);
            group.add(edges);
            group.rotation.x = -0.12;
            group.rotation.y = 0.2;
            group.position.y = 0.05;

            state.boardGroup = group;
            state.scene?.add(group);
            state.scene.background = null;
            setAngleView();
            autoRotate.value = true;
        }

        await nextTick();
        resizeRenderer();
    } catch (error) {
        console.error('3D preview failed:', error);
        errorMessage.value =
            error instanceof Error ? error.message : 'Unable to build the 3D preview right now.';
    } finally {
        setLoading(false, '');
    }
}

async function refreshPreview() {
    await buildPreview();
}

function capturePreview() {
    if (!state.renderer) {
return;
}

    const url = state.renderer.domElement.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = url;
    link.download = 'honour-board-3d-preview.png';
    link.click();
}

async function toggleFullscreen() {
    const element = panelRef.value;

    if (!element) {
return;
}

    if (document.fullscreenElement === element) {
        await document.exitFullscreen();
    } else {
        await element.requestFullscreen();
    }

    await nextTick();
    resizeRenderer();
}

function handleFullscreenChange() {
    isFullscreen.value = document.fullscreenElement === panelRef.value;
    nextTick(() => resizeRenderer());
}

watch(autoRotate, (next) => {
    if (next) {
        captureAutoRotateCenter();
    }
});

watch(open, async (next) => {
    if (next) {
        autoRotate.value = true;
        activeView.value = 'angle';
        await nextTick();
        await buildPreview();
    } else {
        setLoading(false, '');
        errorMessage.value = '';
        isFullscreen.value = false;
        disposeAll();
    }
});

onMounted(() => {
    state.fullscreenHandler = handleFullscreenChange;
    document.addEventListener('fullscreenchange', handleFullscreenChange);
});

onBeforeUnmount(() => {
    if (state.fullscreenHandler) {
        document.removeEventListener('fullscreenchange', state.fullscreenHandler);
        state.fullscreenHandler = null;
    }

    disposeAll();
});
</script>

<template>
    <Teleport to="body">
        <div
            v-if="open"
            class="fixed inset-0 z-[5000] bg-black/70 backdrop-blur-md"
            @click.self="open = false"
        >
            <div class="h-screen w-screen p-2 sm:p-3 lg:p-4">
                <div
                    ref="panelRef"
                    class="relative grid h-full w-full overflow-hidden rounded-[28px] border shadow-2xl"
                    style="
                        background: hsl(var(--background) / 0.96);
                        border-color: hsl(var(--border) / 0.65);
                        box-shadow: 0 30px 80px rgb(0 0 0 / 0.42);
                    "
                >
                    <div
                        class="absolute inset-0"
                        style="
                            background:
                                radial-gradient(circle at top left, hsl(var(--primary) / 0.12), transparent 28%),
                                radial-gradient(circle at bottom right, hsl(var(--primary) / 0.10), transparent 30%),
                                linear-gradient(180deg, hsl(var(--background)), hsl(var(--background) / 0.98));
                        "
                    />

                    <div class="relative grid h-full min-h-0 w-full grid-rows-[1fr] overflow-hidden">
                        <div class="relative min-h-0">
                            <div ref="viewportRef" class="absolute inset-0 h-full w-full" />

                            <div class="pointer-events-none absolute inset-0">
                                <div class="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/20 to-transparent" />
                                <div class="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/25 to-transparent" />
                            </div>

                            <div class="absolute left-3 top-3 z-20 flex max-w-[calc(100%-1.5rem)] flex-wrap items-start gap-3 sm:left-4 sm:top-4">
                                <div
                                    class="min-w-[240px] rounded-2xl border px-4 py-3 backdrop-blur-xl"
                                    style="background: hsl(var(--card) / 0.82); border-color: hsl(var(--border) / 0.6);"
                                >
                                    <div class="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.22em] text-muted-foreground">
                                        <Sparkles class="size-4 text-primary" />
                                        Live Preview
                                    </div>
                                    <h2 class="mt-1 text-lg font-semibold text-foreground sm:text-xl">{{ previewTitle }}</h2>
                                    <p class="mt-1 text-sm text-muted-foreground">
                                        Front-focused auto rotate. Right-click and drag to pan up/down.
                                    </p>
                                </div>
                            </div>

                            <div class="absolute right-3 top-3 z-20 flex items-center gap-2 sm:right-4 sm:top-4">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    class="preview-btn rounded-xl border-border/60 bg-background/80 backdrop-blur-xl hover:bg-background"
                                    @click="toggleFullscreen"
                                >
                                    <component :is="isFullscreen ? Minimize2 : Maximize2" class="mr-2 size-4 shrink-0" />
                                    {{ isFullscreen ? 'Exit fullscreen' : 'Fullscreen' }}
                                </Button>

                                <Button
                                    variant="outline"
                                    size="icon"
                                    data-test="three-preview-close"
                                    class="preview-icon-btn rounded-xl border-border/60 bg-background/80 backdrop-blur-xl hover:bg-background"
                                    @click="open = false"
                                >
                                    <X class="size-4" />
                                </Button>
                            </div>

                            <div
                                v-if="loading"
                                class="absolute left-1/2 top-20 z-20 -translate-x-1/2 rounded-full border px-4 py-2 text-sm font-medium shadow-xl backdrop-blur-xl"
                                style="background: hsl(var(--card) / 0.9); border-color: hsl(var(--primary) / 0.35); color: hsl(var(--foreground));"
                            >
                                {{ loadingMessage || 'Building 3D preview...' }}
                            </div>

                            <div
                                v-if="errorMessage"
                                class="absolute left-3 right-3 top-24 z-20 max-w-xl rounded-2xl border px-4 py-3 text-sm shadow-xl sm:left-4 sm:right-auto"
                                style="background: hsl(var(--destructive) / 0.12); border-color: hsl(var(--destructive) / 0.35); color: hsl(var(--foreground));"
                            >
                                {{ errorMessage }}
                            </div>

                            <div class="absolute bottom-3 left-3 z-20 flex flex-wrap items-center gap-2 sm:bottom-4 sm:left-4">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    class="preview-btn rounded-xl border-border/60 bg-background/82 backdrop-blur-xl hover:bg-background"
                                    :class="activeView === 'front' ? 'border-primary/60 bg-primary/12 text-primary' : ''"
                                    @click="setFrontView"
                                >
                                    Front
                                </Button>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    class="preview-btn rounded-xl border-border/60 bg-background/82 backdrop-blur-xl hover:bg-background"
                                    :class="activeView === 'angle' ? 'border-primary/60 bg-primary/12 text-primary' : ''"
                                    @click="setAngleView"
                                >
                                    Angle
                                </Button>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    class="preview-btn rounded-xl border-border/60 bg-background/82 backdrop-blur-xl hover:bg-background"
                                    :class="activeView === 'side' ? 'border-primary/60 bg-primary/12 text-primary' : ''"
                                    @click="setSideView"
                                >
                                    Side
                                </Button>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    class="preview-btn rounded-xl border-border/60 bg-background/82 backdrop-blur-xl hover:bg-background"
                                    @click="resetView"
                                >
                                    <RotateCcw class="mr-2 size-4 shrink-0" />
                                    Reset
                                </Button>
                            </div>

                            <div class="absolute bottom-3 right-3 z-20 flex flex-wrap items-center justify-end gap-2 sm:bottom-4 sm:right-4">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    class="preview-btn rounded-xl border-border/60 bg-background/82 backdrop-blur-xl hover:bg-background"
                                    @click="autoRotate = !autoRotate"
                                >
                                    <component :is="autoRotate ? Pause : Play" class="mr-2 size-4 shrink-0" />
                                    {{ autoRotate ? 'Stop rotate' : 'Auto rotate' }}
                                </Button>

                                <Button
                                    variant="outline"
                                    size="sm"
                                    class="preview-btn rounded-xl border-border/60 bg-background/82 backdrop-blur-xl hover:bg-background"
                                    :disabled="!canCapture"
                                    @click="capturePreview"
                                >
                                    <Camera class="mr-2 size-4 shrink-0" />
                                    Capture
                                </Button>

                                <Button
                                    size="sm"
                                    class="preview-btn rounded-xl shadow-lg"
                                    style="background: hsl(var(--primary)); color: hsl(var(--primary-foreground));"
                                    @click="refreshPreview"
                                >
                                    <RefreshCw class="mr-2 size-4 shrink-0" />
                                    Refresh
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </Teleport>
</template>

<style scoped>
.preview-btn {
    min-height: 42px !important;
    padding: 0.65rem 1rem !important;
    display: inline-flex !important;
    align-items: center !important;
    justify-content: center !important;
    gap: 0.15rem;
    line-height: 1 !important;
}

.preview-icon-btn {
    width: 42px !important;
    height: 42px !important;
    min-width: 42px !important;
    min-height: 42px !important;
    padding: 0.7rem !important;
    display: inline-flex !important;
    align-items: center !important;
    justify-content: center !important;
}
</style>
