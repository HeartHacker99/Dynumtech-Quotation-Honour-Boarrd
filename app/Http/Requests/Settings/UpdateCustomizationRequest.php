<?php

namespace App\Http\Requests\Settings;

use App\Support\Customization\CustomizationManager;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateCustomizationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->is_super_admin;
    }

    protected function prepareForValidation(): void
    {
        $manager = app(CustomizationManager::class);

        $this->merge([
            'reset_to_defaults' => $this->boolean('reset_to_defaults'),
            'remove_logo_light' => $this->boolean('remove_logo_light'),
            'remove_logo_dark' => $this->boolean('remove_logo_dark'),
            'remove_logo_collapsed' => $this->boolean('remove_logo_collapsed'),
            'remove_favicon' => $this->boolean('remove_favicon'),
            'radius' => $this->has('radius') ? $manager->clampRadius($this->input('radius')) : null,
        ]);
    }

    public function rules(): array
    {
        $presetKeys = array_keys(config('customization.presets'));
        $tokenKeys = config('customization.token_keys');

        return [
            'reset_to_defaults' => ['sometimes', 'boolean'],
            'brand_name' => ['nullable', 'string', 'max:120'],
            'company_name' => ['nullable', 'string', 'max:160'],
            'trading_name' => ['nullable', 'string', 'max:160'],
            'sidebar_brand_display' => ['nullable', Rule::in(['logo_only', 'text_only', 'logo_and_text'])],
            'layout_mode' => ['nullable', Rule::in(['sidebar', 'header'])],
            'layout_density' => ['nullable', Rule::in(['compact', 'comfortable', 'spacious'])],
            'radius' => ['nullable', 'integer', 'min:0', 'max:32'],
            'theme_preset' => ['nullable', Rule::in($presetKeys)],
            'theme_tokens' => ['nullable', 'array'],
            'theme_tokens.light' => ['nullable', 'array'],
            'theme_tokens.dark' => ['nullable', 'array'],
            'theme_tokens.light.*' => ['nullable', 'string', 'max:80'],
            'theme_tokens.dark.*' => ['nullable', 'string', 'max:80'],
            'logo_light' => ['nullable', 'image', 'max:4096'],
            'logo_dark' => ['nullable', 'image', 'max:4096'],
            'logo_collapsed' => ['nullable', 'image', 'max:4096'],
            'favicon' => ['nullable', 'image', 'max:2048'],
            'remove_logo_light' => ['sometimes', 'boolean'],
            'remove_logo_dark' => ['sometimes', 'boolean'],
            'remove_logo_collapsed' => ['sometimes', 'boolean'],
            'remove_favicon' => ['sometimes', 'boolean'],
            ...collect($tokenKeys)->flatMap(fn (string $key) => [
                "theme_tokens.light.{$key}" => ['nullable', 'string', 'max:80'],
                "theme_tokens.dark.{$key}" => ['nullable', 'string', 'max:80'],
            ])->all(),
        ];
    }
}
