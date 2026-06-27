import { usePage } from '@inertiajs/vue3';
import { computed, shallowRef, watchEffect, type ComputedRef } from 'vue';

type ThemeMode = 'light' | 'dark';
export type LayoutMode = 'sidebar' | 'header';
export type LayoutDensity = 'compact' | 'comfortable' | 'spacious';

export type ThemeTokens = Record<string, string>;
export type ThemeConfig = Record<ThemeMode, ThemeTokens>;

export type AppCustomization = {
    brandName: string;
    companyName: string | null;
    tradingName: string | null;
    logoUrl: string | null;
    logoLightUrl: string | null;
    logoDarkUrl: string | null;
    logoCollapsedUrl: string | null;
    faviconUrl: string | null;
    sidebarBrandDisplay: 'logo_only' | 'text_only' | 'logo_and_text';
    layoutMode: LayoutMode;
    layoutDensity: LayoutDensity;
    radius: number;
    themePreset: string;
    theme: ThemeConfig;
    themeCss: string;
    presets: Record<string, ThemePreset>;
    themeTokenKeys: string[];
    language?: {
        current?: string;
        default?: string;
        fallback?: string;
        isRtl?: boolean;
    };
};

export type ThemePreset = {
    key: string;
    label: string;
    description: string;
    radius: number;
    light: ThemeTokens;
    dark: ThemeTokens;
};

const draftCustomization = shallowRef<AppCustomization | null>(null);
const STYLE_ID = 'app-customization-theme';

function clampRadius(value: unknown): number {
    const numeric = Number(value);

    if (!Number.isFinite(numeric)) {
        return 12;
    }

    return Math.max(0, Math.min(32, Math.round(numeric)));
}

function cssTokenName(key: string): string {
    return key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}

function cssBlock(
    selector: string,
    tokens: ThemeTokens,
    radius: number,
): string {
    const lines = [
        `${selector} {`,
        `  --radius: ${clampRadius(radius) / 16}rem;`,
        '  --radius-sm: max(0rem, calc(var(--radius) - 0.25rem));',
        '  --radius-md: max(0rem, calc(var(--radius) - 0.125rem));',
        '  --radius-lg: var(--radius);',
    ];

    Object.entries(tokens).forEach(([key, value]) => {
        lines.push(`  --${cssTokenName(key)}: ${value};`);
    });

    lines.push('  --sidebar: var(--sidebar-background);');
    lines.push(
        '  --brand-gradient: linear-gradient(75deg, color-mix(in srgb, var(--secondary) 88%, white), var(--primary));',
    );
    lines.push(
        '  --brand-surface: linear-gradient(145deg, color-mix(in srgb, var(--secondary) 38%, transparent), color-mix(in srgb, var(--card) 96%, transparent) 42%, var(--card));',
    );
    lines.push(
        '  --brand-surface-strong: linear-gradient(135deg, color-mix(in srgb, var(--secondary) 64%, transparent), color-mix(in srgb, var(--primary) 22%, transparent) 52%, var(--card));',
    );
    lines.push(
        '  --brand-page: radial-gradient(circle at top left, color-mix(in srgb, var(--primary) 18%, transparent), transparent 34%), radial-gradient(circle at top right, color-mix(in srgb, var(--secondary) 28%, transparent), transparent 28%), linear-gradient(180deg, var(--background), color-mix(in srgb, var(--card) 76%, var(--background)));',
    );
    lines.push(
        '  --brand-bar-color: color-mix(in srgb, var(--primary) 30%, transparent);',
    );
    lines.push(
        '  --brand-bar-surface: linear-gradient(90deg, color-mix(in srgb, var(--secondary) 24%, transparent), color-mix(in srgb, var(--card) 78%, transparent) 34%, color-mix(in srgb, var(--primary) 14%, transparent));',
    );
    lines.push(
        '  --brand-sidebar-surface: linear-gradient(180deg, color-mix(in srgb, var(--sidebar-accent) 42%, transparent), color-mix(in srgb, var(--sidebar-background) 92%, transparent) 18%, color-mix(in srgb, var(--sidebar-primary) 12%, var(--sidebar-background)));',
    );
    lines.push('}');

    return lines.join('\n');
}

export function buildCustomizationThemeCss(
    customization: AppCustomization,
): string {
    return [
        cssBlock(':root', customization.theme.light, customization.radius),
        cssBlock('.dark', customization.theme.dark, customization.radius),
    ].join('\n');
}

function ensureStyleElement(): HTMLStyleElement | null {
    if (typeof document === 'undefined') {
        return null;
    }

    let style = document.getElementById(STYLE_ID) as HTMLStyleElement | null;

    if (!style) {
        style = document.createElement('style');
        style.id = STYLE_ID;
        document.head.appendChild(style);
    }

    return style;
}

function setFavicon(url: string | null): void {
    if (typeof document === 'undefined') {
        return;
    }

    const selectors = ['link[rel="icon"]', 'link[rel="shortcut icon"]'];
    let link = document.querySelector<HTMLLinkElement>(selectors.join(','));

    if (!url) {
        return;
    }

    if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
    }

    link.href = url;
}

export function applyCustomizationDocumentState(
    customization: AppCustomization | null,
): void {
    if (typeof document === 'undefined' || !customization) {
        return;
    }

    const style = ensureStyleElement();

    if (style) {
        style.textContent =
            customization.themeCss || buildCustomizationThemeCss(customization);
    }

    const root = document.documentElement;
    root.dataset.layoutMode = customization.layoutMode;
    root.dataset.layoutDensity = customization.layoutDensity;
    root.dataset.appName = customization.brandName;
    root.lang = customization.language?.current || root.lang || 'en';
    root.dir = customization.language?.isRtl ? 'rtl' : 'ltr';
    setFavicon(customization.faviconUrl);
}

export function setDraftCustomization(customization: AppCustomization): void {
    draftCustomization.value = {
        ...customization,
        radius: clampRadius(customization.radius),
        themeCss: buildCustomizationThemeCss(customization),
    };
    applyCustomizationDocumentState(draftCustomization.value);
}

export function clearDraftCustomization(
    savedCustomization?: AppCustomization | null,
): void {
    draftCustomization.value = null;
    applyCustomizationDocumentState(savedCustomization ?? null);
}

export function useAppCustomization(): {
    savedCustomization: ComputedRef<AppCustomization | null>;
    draftCustomization: typeof draftCustomization;
    customization: ComputedRef<AppCustomization | null>;
} {
    const page = usePage();

    const savedCustomization = computed(() => {
        return (
            (page.props.customization as AppCustomization | undefined) ?? null
        );
    });

    const customization = computed(
        () => draftCustomization.value ?? savedCustomization.value,
    );

    watchEffect(() => {
        applyCustomizationDocumentState(customization.value);
    });

    return {
        savedCustomization,
        draftCustomization,
        customization,
    };
}
