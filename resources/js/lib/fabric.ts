const fabricSources = [
    'https://cdnjs.cloudflare.com/ajax/libs/fabric.js/5.3.1/fabric.min.js',
    'https://cdn.jsdelivr.net/npm/fabric@5.3.1/dist/fabric.min.js',
    'https://unpkg.com/fabric@5.3.1/dist/fabric.min.js',
];

declare global {
    interface Window {
        fabric?: {
            StaticCanvas: new (element: HTMLCanvasElement, options?: Record<string, unknown>) => FabricStaticCanvas;
        };
    }
}

export interface FabricStaticCanvas {
    setWidth(width: number): void;
    setHeight(height: number): void;
    clear(): void;
    renderAll(): void;
    requestRenderAll?(): void;
    dispose(): void;
    loadFromJSON(json: unknown, callback?: () => void): void;
    getObjects(): Array<{
        visible?: boolean;
        excludeFromExport?: boolean;
        opacity?: number;
        left?: number;
        top?: number;
        scaleX?: number;
        scaleY?: number;
        angle?: number;
        editorAnimation?: {
            preset?: string;
            easing?: string;
            duration?: number;
            delay?: number;
            stagger?: number;
        };
        selectable?: boolean;
        evented?: boolean;
        set(values: Record<string, unknown>): void;
        setCoords(): void;
    }>;
    setZoom?(zoom: number): void;
}

let loadingPromise: Promise<typeof window.fabric> | null = null;

const loadLocalFabric = async () => {
    const module = await import('fabric');
    const resolvedFabric = module.fabric ?? module.default ?? module;

    window.fabric = resolvedFabric as typeof window.fabric;

    return window.fabric;
};

const loadScript = (src: string) =>
    new Promise<void>((resolve, reject) => {
        const existing = document.querySelector(`script[data-fabric-src="${src}"]`) as HTMLScriptElement | null;

        if (existing) {
            existing.addEventListener('load', () => resolve(), { once: true });
            existing.addEventListener('error', () => reject(new Error(`Failed to load ${src}`)), { once: true });

            if (window.fabric?.StaticCanvas) {
                resolve();
            }

            return;
        }

        const script = document.createElement('script');
        script.src = src;
        script.async = true;
        script.dataset.fabricSrc = src;
        script.onload = () => resolve();
        script.onerror = () => reject(new Error(`Failed to load ${src}`));
        document.body.appendChild(script);
    });

export const ensureFabricLoaded = async () => {
    if (window.fabric?.StaticCanvas) {
        return window.fabric;
    }

    if (!loadingPromise) {
        loadingPromise = (async () => {
            try {
                await loadLocalFabric();

                if (window.fabric?.StaticCanvas) {
                    return window.fabric;
                }
            } catch {
                // Fall back to the legacy CDN sources below.
            }

            let lastError: Error | null = null;

            for (const source of fabricSources) {
                try {
                    await loadScript(source);

                    if (window.fabric?.StaticCanvas) {
                        return window.fabric;
                    }
                } catch (error) {
                    lastError = error instanceof Error ? error : new Error('Fabric failed to load.');
                }
            }

            throw lastError || new Error('Fabric failed to load.');
        })();
    }

    return loadingPromise;
};
