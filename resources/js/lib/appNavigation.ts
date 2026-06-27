import {
    LayoutGrid,
    LayoutTemplate,
    PackageCheck,
    Settings2,
    Truck,
    WalletCards,
} from 'lucide-vue-next';
import { dashboard } from '@/routes';
import { index as quotationsIndex } from '@/routes/quotations';
import { edit as exportSettingsEdit } from '@/routes/export-settings';
import { index as deliveryOptionsIndex } from '@/routes/delivery-options';
import { index as quoteEditorIndex } from '@/routes/quote-editor';
import { index as templatesIndex } from '@/routes/templates';
import type { NavItem } from '@/types';

export function mainNavigationItems(): NavItem[] {
    return [
        {
            title: 'Dashboard',
            href: dashboard(),
            icon: LayoutGrid,
        },
        {
            title: 'Manage Quotations',
            href: quotationsIndex(),
            icon: WalletCards,
        },
        {
            title: 'Manage Templates',
            href: templatesIndex(),
            icon: LayoutTemplate,
        },
        {
            title: 'Delivery Options',
            href: deliveryOptionsIndex(),
            icon: Truck,
        },
        {
            title: 'Settings',
            href: exportSettingsEdit(),
            icon: Settings2,
        },
        {
            title: 'Editor Workspace',
            href: quoteEditorIndex(),
            icon: PackageCheck,
        },
    ];
}
