<?php

namespace App\Support\Customization;

use App\Models\Customization;
use App\Support\Storage\PublicAssetStorage;
use Illuminate\Support\Arr;
use Illuminate\Support\Str;

class CustomizationManager
{
    public function __construct(
        protected PublicAssetStorage $publicAssetStorage,
    ) {
    }

    /**
     * @return array<string, mixed>
     */
    public function defaultDatabaseValues(): array
    {
        $defaults = config('customization.defaults');
        $preset = $this->preset($defaults['theme_preset']);

        return [
            ...$defaults,
            'theme_tokens' => [
                'light' => $preset['light'],
                'dark' => $preset['dark'],
            ],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function resolve(?Customization $customization = null): array
    {
        $customization ??= Customization::current();
        $presetKey = $this->validPresetKey((string) $customization->theme_preset);
        $theme = $this->mergeThemeTokens($presetKey, $customization->theme_tokens ?? []);
        $radius = $this->clampRadius((int) $customization->radius);

        return [
            'brandName' => (string) ($customization->brand_name ?: config('customization.defaults.brand_name')),
            'companyName' => $customization->company_name,
            'tradingName' => $customization->trading_name,
            'logoUrl' => $this->publicAssetStorage->url($customization->logo_light_path) ?: $this->publicAssetStorage->url($customization->logo_dark_path),
            'logoLightUrl' => $this->publicAssetStorage->url($customization->logo_light_path),
            'logoDarkUrl' => $this->publicAssetStorage->url($customization->logo_dark_path),
            'logoCollapsedUrl' => $this->publicAssetStorage->url($customization->logo_collapsed_path),
            'faviconUrl' => $this->publicAssetStorage->url($customization->favicon_path),
            'sidebarBrandDisplay' => $customization->sidebar_brand_display ?: 'logo_and_text',
            'layoutMode' => $customization->layout_mode ?: 'sidebar',
            'layoutDensity' => $customization->layout_density ?: 'comfortable',
            'radius' => $radius,
            'themePreset' => $presetKey,
            'theme' => $theme,
            'themeCss' => $this->buildThemeCss($theme, $radius),
            'presets' => config('customization.presets'),
            'themeTokenKeys' => config('customization.token_keys'),
            'language' => [
                'current' => app()->getLocale(),
                'default' => config('app.locale'),
                'fallback' => config('app.fallback_locale'),
                'isRtl' => false,
            ],
        ];
    }

    /**
     * @param  array<string, mixed>  $storedTokens
     * @return array{light: array<string, string>, dark: array<string, string>}
     */
    public function mergeThemeTokens(string $presetKey, array $storedTokens): array
    {
        $preset = $this->preset($presetKey);
        $keys = config('customization.token_keys');

        return [
            'light' => $this->mergeModeTokens($preset['light'], Arr::get($storedTokens, 'light', []), $keys),
            'dark' => $this->mergeModeTokens($preset['dark'], Arr::get($storedTokens, 'dark', []), $keys),
        ];
    }

    public function buildThemeCss(array $theme, int $radius): string
    {
        $light = $this->cssBlock(':root', $theme['light'], $radius);
        $dark = $this->cssBlock('.dark', $theme['dark'], $radius);

        return $light."\n".$dark;
    }

    public function clampRadius(int|float|string|null $value): int
    {
        return max(0, min(32, (int) $value));
    }

    public function validPresetKey(string $presetKey): string
    {
        return array_key_exists($presetKey, config('customization.presets'))
            ? $presetKey
            : (string) config('customization.defaults.theme_preset');
    }

    /**
     * @return array<string, mixed>
     */
    protected function preset(string $presetKey): array
    {
        return config('customization.presets')[$this->validPresetKey($presetKey)];
    }

    /**
     * @param  array<string, string>  $defaults
     * @param  array<string, mixed>  $stored
     * @param  array<int, string>  $keys
     * @return array<string, string>
     */
    protected function mergeModeTokens(array $defaults, array $stored, array $keys): array
    {
        $merged = [];

        foreach ($keys as $key) {
            $value = is_string($stored[$key] ?? null) && trim($stored[$key]) !== ''
                ? trim($stored[$key])
                : ($defaults[$key] ?? '#000000');

            $merged[$key] = $value;
        }

        return $merged;
    }

    /**
     * @param  array<string, string>  $tokens
     */
    protected function cssBlock(string $selector, array $tokens, int $radius): string
    {
        $lines = [
            "{$selector} {",
            '  --radius: '.($radius / 16).'rem;',
            '  --radius-sm: max(0rem, calc(var(--radius) - 0.25rem));',
            '  --radius-md: max(0rem, calc(var(--radius) - 0.125rem));',
            '  --radius-lg: var(--radius);',
        ];

        foreach ($tokens as $key => $value) {
            $lines[] = '  --'.$this->cssTokenName($key).': '.$value.';';
        }

        $lines[] = '  --sidebar: var(--sidebar-background);';
        $lines[] = '  --brand-gradient: linear-gradient(75deg, color-mix(in srgb, var(--secondary) 88%, white), var(--primary));';
        $lines[] = '  --brand-surface: linear-gradient(145deg, color-mix(in srgb, var(--secondary) 38%, transparent), color-mix(in srgb, var(--card) 96%, transparent) 42%, var(--card));';
        $lines[] = '  --brand-surface-strong: linear-gradient(135deg, color-mix(in srgb, var(--secondary) 64%, transparent), color-mix(in srgb, var(--primary) 22%, transparent) 52%, var(--card));';
        $lines[] = '  --brand-page: radial-gradient(circle at top left, color-mix(in srgb, var(--primary) 18%, transparent), transparent 34%), radial-gradient(circle at top right, color-mix(in srgb, var(--secondary) 28%, transparent), transparent 28%), linear-gradient(180deg, var(--background), color-mix(in srgb, var(--card) 76%, var(--background)));';
        $lines[] = '  --brand-bar-color: color-mix(in srgb, var(--primary) 30%, transparent);';
        $lines[] = '  --brand-bar-surface: linear-gradient(90deg, color-mix(in srgb, var(--secondary) 24%, transparent), color-mix(in srgb, var(--card) 78%, transparent) 34%, color-mix(in srgb, var(--primary) 14%, transparent));';
        $lines[] = '  --brand-sidebar-surface: linear-gradient(180deg, color-mix(in srgb, var(--sidebar-accent) 42%, transparent), color-mix(in srgb, var(--sidebar-background) 92%, transparent) 18%, color-mix(in srgb, var(--sidebar-primary) 12%, var(--sidebar-background)));';
        $lines[] = '}';

        return implode("\n", $lines);
    }

    protected function cssTokenName(string $key): string
    {
        return Str::of($key)->kebab()->toString();
    }
}
