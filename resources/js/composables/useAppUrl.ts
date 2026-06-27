import type { InertiaLinkProps } from '@inertiajs/vue3';
import { usePage } from '@inertiajs/vue3';
import { computed } from 'vue';
import { appHref, normalizeAppBasePath, withAppBasePath } from '@/lib/utils';

export function useAppUrl() {
    const page = usePage();

    const basePath = computed(() =>
        normalizeAppBasePath(
            typeof page.props.app?.base_path === 'string' ? page.props.app.base_path : '',
        ),
    );

    const appUrl = <T extends NonNullable<InertiaLinkProps['href']>>(href: T): T =>
        appHref(href, basePath.value);

    const appPath = (path: string) => withAppBasePath(path, basePath.value);

    return {
        basePath,
        appUrl,
        appPath,
    };
}
