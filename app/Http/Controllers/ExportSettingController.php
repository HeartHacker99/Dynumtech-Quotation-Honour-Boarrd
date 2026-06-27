<?php

namespace App\Http\Controllers;

use App\Actions\ExportSettings\UpsertExportSetting;
use App\Http\Requests\UpdateExportSettingRequest;
use App\Models\ExportSetting;
use App\Services\AI\ProviderHealthStore;
use App\Services\AI\ProviderModelDiscoveryService;
use App\Services\AI\ProviderStatsStore;
use App\Services\AI\TemplateAiProviderRegistry;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class ExportSettingController extends Controller
{
    public function edit(
        TemplateAiProviderRegistry $templateAiProviderRegistry,
        ProviderHealthStore $providerHealthStore,
        ProviderModelDiscoveryService $providerModelDiscovery,
        ProviderStatsStore $providerStatsStore,
    ): Response {
        $exportSetting = ExportSetting::current();
        $this->authorize('update', $exportSetting);

        return Inertia::render('ExportSettings/Edit', [
            'exportSetting' => [
                'id' => $exportSetting->id,
                'quote_title' => $exportSetting->quote_title,
                'quote_subtitle' => $exportSetting->quote_subtitle,
                'pdf_title' => $exportSetting->pdf_title,
                'pdf_subtitle' => $exportSetting->pdf_subtitle,
                'quote_footer' => $exportSetting->quote_footer,
                'quote_logo_path' => $exportSetting->quote_logo_path,
                'quote_logo_url' => $exportSetting->logoUrl(),
                'watermark_enabled' => $exportSetting->watermark_enabled,
                'watermark_text_enabled' => $exportSetting->watermark_text_enabled,
                'watermark_logo_enabled' => $exportSetting->watermark_logo_enabled,
                'watermark_text' => $exportSetting->watermark_text,
                'watermark_rows' => $exportSetting->watermark_rows,
                'watermark_columns' => $exportSetting->watermark_columns,
                'watermark_opacity' => $exportSetting->watermark_opacity,
                'watermark_rotation' => $exportSetting->watermark_rotation,
                'watermark_font_size' => $exportSetting->watermark_font_size,
                'watermark_include_in_editor' => $exportSetting->watermark_include_in_editor,
                'watermark_include_in_exports' => $exportSetting->watermark_include_in_exports,
                'optional_extras' => collect(ExportSetting::optionalExtraDefinitions())
                    ->map(fn (array $definition): array => [
                        'field' => $definition['field'],
                        'label' => $definition['label'],
                        'type' => $definition['type'],
                        'unit_label' => $definition['unit_label'] ?? null,
                        'editor_keys' => $definition['editor_keys'],
                        'category' => $definition['category'] ?? 'extra',
                        'finish_key' => $definition['finish_key'] ?? null,
                        'price' => round((float) ($exportSetting->{$definition['field']} ?? 0), 2),
                    ])
                    ->all(),
                'included_finish_label' => 'Light Oak',
                'dark_oak_finish_price' => round((float) $exportSetting->dark_oak_finish_price, 2),
                'mid_oak_finish_price' => round((float) $exportSetting->mid_oak_finish_price, 2),
                'pinstripe_vinyl_border_price' => round((float) $exportSetting->pinstripe_vinyl_border_price, 2),
                'vinyl_dividing_line_price' => round((float) $exportSetting->vinyl_dividing_line_price, 2),
                'full_colour_printed_logo_laminated_price' => round((float) $exportSetting->full_colour_printed_logo_laminated_price, 2),
                'single_colour_vinyl_logo_price' => round((float) $exportSetting->single_colour_vinyl_logo_price, 2),
                'polished_brass_fixings_price' => round((float) $exportSetting->polished_brass_fixings_price, 2),
                'additional_entries_price' => round((float) $exportSetting->additional_entries_price, 2),
                'bespoke_artwork_price' => round((float) $exportSetting->bespoke_artwork_price, 2),
                'extra_artwork_hour_price' => round((float) $exportSetting->extra_artwork_hour_price, 2),
            ],
            'aiSettings' => [
                ...$templateAiProviderRegistry->routerSettings(),
                'providers' => collect($templateAiProviderRegistry->adminPayload($providerHealthStore))
                    ->map(fn (array $provider): array => [
                        ...$provider,
                        'model_catalog' => $providerModelDiscovery->getCatalog($provider['key']),
                        'stats' => $providerStatsStore->summary(
                            $provider['key'],
                            $provider['health'],
                            $providerHealthStore,
                        ),
                    ])
                    ->values()
                    ->all(),
            ],
        ]);
    }

    public function update(
        UpdateExportSettingRequest $request,
        UpsertExportSetting $upsertExportSetting,
    ): RedirectResponse {
        $exportSetting = ExportSetting::current();
        $this->authorize('update', $exportSetting);

        $upsertExportSetting->handle($request->validated(), $exportSetting);

        return to_route('export-settings.edit');
    }
}
