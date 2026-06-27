<?php

namespace App\Http\Controllers\Settings;

use App\Actions\Settings\UpsertCustomization;
use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\UpdateCustomizationRequest;
use App\Models\ExportSetting;
use App\Support\Customization\CustomizationManager;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class CustomizationController extends Controller
{
    public function __construct(
        protected CustomizationManager $customizationManager,
    ) {
    }

    public function edit(Request $request): Response
    {
        abort_unless($request->user()?->is_super_admin, 403);

        $exportSetting = ExportSetting::current();
        $customization = $this->customizationManager->resolve();

        return Inertia::render('settings/Customization', [
            'customization' => [
                'id' => $exportSetting->id,
                'brand_name' => $exportSetting->brand_name,
                'app_logo_path' => $exportSetting->app_logo_path,
                'app_logo_url' => $exportSetting->appLogoUrl(),
                'favicon_path' => $exportSetting->favicon_path,
                'favicon_url' => $exportSetting->faviconUrl(),
                'show_brand_name' => $exportSetting->show_brand_name,
                'layout_mode' => $customization['layoutMode'],
                'layout_modes' => $customization['layoutModes'],
                'theme_preset' => $customization['themePreset'],
                'theme_tokens' => $customization['theme'],
                'default_theme' => $customization['defaultTheme'],
                'presets' => $customization['presets'],
                'language_default' => $customization['language']['default'],
                'language_fallback' => $customization['language']['fallback'],
                'languages' => $customization['language']['available'],
                'quote_title' => $exportSetting->quote_title,
                'quote_subtitle' => $exportSetting->quote_subtitle,
                'quote_footer' => $exportSetting->quote_footer,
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
                        'price' => round((float) ($exportSetting->{$definition['field']} ?? 0), 2),
                    ])
                    ->all(),
                'dark_oak_finish_price' => round((float) $exportSetting->dark_oak_finish_price, 2),
                'pinstripe_vinyl_border_price' => round((float) $exportSetting->pinstripe_vinyl_border_price, 2),
                'vinyl_dividing_line_price' => round((float) $exportSetting->vinyl_dividing_line_price, 2),
                'full_colour_printed_logo_laminated_price' => round((float) $exportSetting->full_colour_printed_logo_laminated_price, 2),
                'single_colour_vinyl_logo_price' => round((float) $exportSetting->single_colour_vinyl_logo_price, 2),
                'polished_brass_fixings_price' => round((float) $exportSetting->polished_brass_fixings_price, 2),
                'additional_entries_price' => round((float) $exportSetting->additional_entries_price, 2),
                'bespoke_artwork_price' => round((float) $exportSetting->bespoke_artwork_price, 2),
                'extra_artwork_hour_price' => round((float) $exportSetting->extra_artwork_hour_price, 2),
            ],
        ]);
    }

    public function update(
        UpdateCustomizationRequest $request,
        UpsertCustomization $upsertCustomization,
    ): RedirectResponse {
        $upsertCustomization->handle($request->validated());

        return to_route('customization.edit');
    }
}
