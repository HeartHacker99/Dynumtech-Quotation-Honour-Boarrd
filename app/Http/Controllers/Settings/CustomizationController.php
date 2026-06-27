<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\UpdateCustomizationRequest;
use App\Models\Customization;
use App\Support\Customization\CustomizationManager;
use App\Support\Storage\PublicAssetStorage;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Inertia\Inertia;
use Inertia\Response;

class CustomizationController extends Controller
{
    public function __construct(
        protected CustomizationManager $customizationManager,
        protected PublicAssetStorage $publicAssetStorage,
    ) {
    }

    public function edit(Request $request): Response
    {
        abort_unless((bool) $request->user()?->is_super_admin, 403);

        return Inertia::render('settings/Customization', [
            'customization' => $this->customizationManager->resolve(),
        ]);
    }

    public function update(UpdateCustomizationRequest $request): RedirectResponse
    {
        $customization = Customization::current();

        if ($request->boolean('reset_to_defaults')) {
            $this->deleteAssets($customization);
            $customization->forceFill([
                ...$this->customizationManager->defaultDatabaseValues(),
                'logo_light_path' => null,
                'logo_dark_path' => null,
                'logo_collapsed_path' => null,
                'favicon_path' => null,
            ])->save();

            return to_route('customization.edit')->with('status', 'Customization reset.');
        }

        $data = $request->validated();
        $presetKey = $this->customizationManager->validPresetKey((string) ($data['theme_preset'] ?? $customization->theme_preset));

        $customization->fill([
            'brand_name' => trim((string) ($data['brand_name'] ?? $customization->brand_name ?: config('customization.defaults.brand_name'))),
            'company_name' => blank($data['company_name'] ?? null) ? null : trim((string) $data['company_name']),
            'trading_name' => blank($data['trading_name'] ?? null) ? null : trim((string) $data['trading_name']),
            'sidebar_brand_display' => $data['sidebar_brand_display'] ?? $customization->sidebar_brand_display,
            'layout_mode' => $data['layout_mode'] ?? $customization->layout_mode,
            'layout_density' => $data['layout_density'] ?? $customization->layout_density,
            'radius' => $this->customizationManager->clampRadius($data['radius'] ?? $customization->radius),
            'theme_preset' => $presetKey,
            'theme_tokens' => $this->customizationManager->mergeThemeTokens($presetKey, Arr::only($data['theme_tokens'] ?? [], ['light', 'dark'])),
        ]);

        $this->replaceAsset($request, $customization, 'logo_light', 'logo_light_path', 'remove_logo_light');
        $this->replaceAsset($request, $customization, 'logo_dark', 'logo_dark_path', 'remove_logo_dark');
        $this->replaceAsset($request, $customization, 'logo_collapsed', 'logo_collapsed_path', 'remove_logo_collapsed');
        $this->replaceAsset($request, $customization, 'favicon', 'favicon_path', 'remove_favicon');

        $customization->save();

        return to_route('customization.edit')->with('status', 'Customization saved.');
    }

    protected function replaceAsset(UpdateCustomizationRequest $request, Customization $customization, string $input, string $column, string $removeInput): void
    {
        if ($request->boolean($removeInput)) {
            $this->publicAssetStorage->delete($customization->{$column});
            $customization->{$column} = null;
        }

        if ($request->hasFile($input)) {
            $this->publicAssetStorage->delete($customization->{$column});
            $customization->{$column} = $this->publicAssetStorage->storeUploaded($request->file($input), 'uploads/customization');
        }
    }

    protected function deleteAssets(Customization $customization): void
    {
        foreach (['logo_light_path', 'logo_dark_path', 'logo_collapsed_path', 'favicon_path'] as $column) {
            $this->publicAssetStorage->delete($customization->{$column});
        }
    }
}
