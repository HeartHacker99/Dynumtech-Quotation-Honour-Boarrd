import type { InertiaLinkProps } from '@inertiajs/vue3';
import { clsx } from 'clsx';
import type { ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { RouteDefinition } from '@/wayfinder';

export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

export function toUrl(href: NonNullable<InertiaLinkProps['href']>) {
    return typeof href === 'string' ? href : href?.url;
}

export function normalizeAppBasePath(basePath: string | null | undefined) {
    if (!basePath || basePath === '/') {
        return '';
    }

    return `/${basePath.replace(/^\/+|\/+$/g, '')}`;
}

export function withAppBasePath(path: string, basePath: string | null | undefined) {
    if (!path) {
        return path;
    }

    if (
        path.startsWith('#')
        || path.startsWith('mailto:')
        || path.startsWith('tel:')
        || /^[a-z][a-z0-9+.-]*:\/\//i.test(path)
    ) {
        return path;
    }

    if (!path.startsWith('/')) {
        return path;
    }

    const normalizedBasePath = normalizeAppBasePath(basePath);

    if (!normalizedBasePath) {
        return path;
    }

    if (path === normalizedBasePath || path.startsWith(`${normalizedBasePath}/`)) {
        return path;
    }

    return `${normalizedBasePath}${path}`;
}

export function appHref<T extends NonNullable<InertiaLinkProps['href']>>(
    href: T,
    basePath: string | null | undefined,
): T {
    const url = withAppBasePath(toUrl(href), basePath);

    if (typeof href === 'string') {
        return url as T;
    }

    return {
        ...(href as RouteDefinition),
        url,
    } as T;
}
