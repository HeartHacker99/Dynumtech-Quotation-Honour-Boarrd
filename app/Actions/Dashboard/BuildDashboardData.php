<?php

namespace App\Actions\Dashboard;

use App\Models\DeliveryOption;
use App\Models\ExportSetting;
use App\Models\Quotation;
use App\Models\Template;
use App\Models\User;

class BuildDashboardData
{
    /**
     * @return array<string, mixed>
     */
    public function handle(User $user): array
    {
        $isSuperAdmin = $user->is_super_admin;

        return [
            'hero' => [
                'eyebrow' => $isSuperAdmin ? 'Quotation command centre' : 'Workspace overview',
                'title' => $isSuperAdmin ? 'Quotations, templates, delivery, and exports in one place.' : 'Workspace overview',
                'description' => $isSuperAdmin
                    ? 'This dashboard now prioritizes the quotation workflow while keeping the editor runtime available behind the scenes.'
                    : 'The visible workflow has shifted toward quotation management and template configuration.',
                'roleLabel' => $isSuperAdmin ? 'Super Admin' : 'User',
                'name' => $user->name,
            ],
            'metrics' => [
                [
                    'label' => 'Quotations',
                    'value' => Quotation::query()->count(),
                    'description' => 'Saved quotation records',
                    'icon' => 'users',
                ],
                [
                    'label' => 'Templates',
                    'value' => Template::query()->count(),
                    'description' => 'Design and pricing definitions',
                    'icon' => 'templates',
                ],
                [
                    'label' => 'Delivery options',
                    'value' => DeliveryOption::query()->count(),
                    'description' => 'Admin-managed delivery pricing',
                    'icon' => 'library',
                ],
                [
                    'label' => 'Export presets',
                    'value' => ExportSetting::query()->count(),
                    'description' => 'Watermark and quote output settings',
                    'icon' => 'sparkles',
                ],
            ],
            'overview' => [
                'title' => 'Operational snapshot',
                'description' => 'A quick read on the upgraded quotation workflow and template readiness.',
                'items' => [
                    [
                        'label' => 'Templates with pricing metadata',
                        'value' => Template::query()->whereNotNull('pricing_data')->count(),
                        'total' => max(1, Template::query()->count()),
                        'percentage' => (int) round((Template::query()->whereNotNull('pricing_data')->count() / max(1, Template::query()->count())) * 100),
                        'detail' => 'Tracks how much of the library is editor-driven rather than hardcoded.',
                    ],
                    [
                        'label' => 'Draft quotations',
                        'value' => Quotation::query()->where('status', 'draft')->count(),
                        'total' => max(1, Quotation::query()->count()),
                        'percentage' => (int) round((Quotation::query()->where('status', 'draft')->count() / max(1, Quotation::query()->count())) * 100),
                        'detail' => 'Shows how many quotes still need review or send-out.',
                    ],
                    [
                        'label' => 'Active delivery options',
                        'value' => DeliveryOption::query()->where('is_active', true)->count(),
                        'total' => max(1, DeliveryOption::query()->count()),
                        'percentage' => (int) round((DeliveryOption::query()->where('is_active', true)->count() / max(1, DeliveryOption::query()->count())) * 100),
                        'detail' => 'Ensures the editor and quotation forms have live delivery pricing to read from.',
                    ],
                ],
            ],
            'quickActions' => [
                [
                    'title' => 'Create quotation',
                    'description' => 'Start a new quotation with managed pricing and delivery rules.',
                    'href' => route('quotations.create'),
                ],
                [
                    'title' => 'Upgrade template metadata',
                    'description' => 'Add size, finish, and extras metadata to a reusable board template.',
                    'href' => route('templates.create'),
                ],
                [
                    'title' => 'Adjust export settings',
                    'description' => 'Control watermark layout and quote output details.',
                    'href' => route('export-settings.edit'),
                ],
            ],
            'recentQuotations' => Quotation::query()
                ->latest('updated_at')
                ->take(5)
                ->get()
                ->map(fn (Quotation $quotation): array => [
                    'id' => $quotation->id,
                    'name' => $quotation->customer_name,
                    'organization' => $quotation->organization_name,
                    'status' => $quotation->status,
                    'total' => (float) $quotation->total,
                    'updated_at' => $quotation->updated_at?->toDateTimeString(),
                ])
                ->all(),
            'recentTemplates' => Template::query()
                ->latest('updated_at')
                ->take(5)
                ->get()
                ->map(fn (Template $template): array => [
                    'id' => $template->id,
                    'name' => $template->name,
                    'scope' => $template->is_global ? 'Shared' : 'Private',
                    'owner' => $template->is_global ? 'Super Admin' : $template->user?->name,
                    'updated_at' => $template->updated_at?->toDateTimeString(),
                ])
                ->all(),
            'focusPanel' => [
                'title' => 'Current priorities',
                'description' => 'The migration path keeps the old slide runtime intact while moving the visible product toward quotations.',
                'items' => [
                    [
                        'title' => 'Quotation CRUD',
                        'meta' => 'Store board selections and totals in admin-managed records.',
                        'value' => Quotation::query()->exists() ? 'Active' : 'Ready',
                        'complete' => Quotation::query()->exists(),
                    ],
                    [
                        'title' => 'Delivery pricing',
                        'meta' => 'Keep editor and admin totals aligned through one managed delivery source.',
                        'value' => DeliveryOption::query()->exists() ? 'Configured' : 'Pending',
                        'complete' => DeliveryOption::query()->exists(),
                    ],
                    [
                        'title' => 'Export watermark layout',
                        'meta' => 'Use admin settings instead of hardcoded watermark counts.',
                        'value' => ExportSetting::query()->exists() ? 'Configured' : 'Pending',
                        'complete' => ExportSetting::query()->exists(),
                    ],
                ],
                'empty' => 'No priority items yet.',
            ],
            'isSuperAdmin' => $isSuperAdmin,
        ];
    }
}
