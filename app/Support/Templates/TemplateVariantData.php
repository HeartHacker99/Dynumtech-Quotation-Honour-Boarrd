<?php

namespace App\Support\Templates;

use App\Models\Template;

class TemplateVariantData
{
    /**
     * @param  array<string, mixed>  $attributes
     * @return array<string, mixed>
     */
    public function normalize(array $attributes, ?Template $template = null): array
    {
        $pricingData = $this->normalizePricingData(
            $attributes['pricing_data'] ?? ($template?->pricing_data ?? null),
        );

        $widthMm = $this->resolveDimension(
            $attributes['width_mm'] ?? null,
            $template?->width_mm,
            $pricingData['width_mm'] ?? null,
            $this->parseSizeKeyCandidate(
                $attributes['variant_size_key'] ?? $attributes['board_size_key'] ?? $template?->variant_size_key ?? $template?->board_size_key,
            )['width'] ?? null,
            $this->parseSizeLabelCandidate(
                $attributes['variant_size_label'] ?? $template?->variant_size_label ?? $pricingData['variant_size_label'] ?? null,
            )['width'] ?? null,
        );
        $heightMm = $this->resolveDimension(
            $attributes['height_mm'] ?? null,
            $template?->height_mm,
            $pricingData['height_mm'] ?? null,
            $this->parseSizeKeyCandidate(
                $attributes['variant_size_key'] ?? $attributes['board_size_key'] ?? $template?->variant_size_key ?? $template?->board_size_key,
            )['height'] ?? null,
            $this->parseSizeLabelCandidate(
                $attributes['variant_size_label'] ?? $template?->variant_size_label ?? $pricingData['variant_size_label'] ?? null,
            )['height'] ?? null,
        );

        $variantSizeKey = $this->buildVariantSizeKey($widthMm, $heightMm);
        $variantSizeLabel = $this->buildVariantSizeLabel($widthMm, $heightMm);
        $finishKey = $this->normalizeString(
            $attributes['default_finish_key'] ?? $template?->default_finish_key ?? '',
        );

        $priceOnApplication = $this->resolvePriceOnApplication(
            $attributes['price_on_application'] ?? null,
            $pricingData['price_on_application'] ?? null,
            $this->extractLegacySizeEntry($pricingData, $finishKey, $variantSizeKey)['price'] ?? null,
            $template?->price_on_application,
        );
        $price = $this->resolvePrice(
            $attributes['price'] ?? null,
            $pricingData['price'] ?? null,
            $this->extractLegacySizeEntry($pricingData, $finishKey, $variantSizeKey)['price'] ?? null,
            $template?->price,
            $priceOnApplication,
        );

        $attributes['width_mm'] = $widthMm;
        $attributes['height_mm'] = $heightMm;
        $attributes['variant_size_key'] = $variantSizeKey;
        $attributes['variant_size_label'] = $variantSizeLabel;
        $attributes['board_size_key'] = $variantSizeKey;
        $attributes['price'] = $price;
        $attributes['price_on_application'] = $priceOnApplication;
        $attributes['pricing_data'] = $this->buildCompatibilityPricingData(
            $pricingData,
            $variantSizeKey,
            $variantSizeLabel,
            $widthMm,
            $heightMm,
            $price,
            $priceOnApplication,
        );

        return $attributes;
    }

    /**
     * @param  array<string, mixed>|string|null  $pricingData
     * @return array<string, mixed>
     */
    public function normalizePricingData(array|string|null $pricingData): array
    {
        if (is_string($pricingData)) {
            $decoded = json_decode($pricingData, true);

            return is_array($decoded) ? $decoded : [];
        }

        return is_array($pricingData) ? $pricingData : [];
    }

    public function buildVariantSizeKey(?int $widthMm, ?int $heightMm): ?string
    {
        if (! $widthMm || ! $heightMm) {
            return null;
        }

        return sprintf('%dx%d', $widthMm, $heightMm);
    }

    public function buildVariantSizeLabel(?int $widthMm, ?int $heightMm): ?string
    {
        if (! $widthMm || ! $heightMm) {
            return null;
        }

        return sprintf('%dmm × %dmm', $widthMm, $heightMm);
    }

    /**
     * @param  array<string, mixed>  $pricingData
     * @return array<string, mixed>
     */
    protected function buildCompatibilityPricingData(
        array $pricingData,
        ?string $variantSizeKey,
        ?string $variantSizeLabel,
        ?int $widthMm,
        ?int $heightMm,
        ?float $price,
        bool $priceOnApplication,
    ): array {
        $normalized = $pricingData;

        if ($widthMm) {
            $normalized['width_mm'] = $widthMm;
        }

        if ($heightMm) {
            $normalized['height_mm'] = $heightMm;
        }

        if ($variantSizeKey) {
            $normalized['variant_size_key'] = $variantSizeKey;
            $normalized['default_size'] = $variantSizeKey;
            $normalized['sizes'] = [
                $variantSizeKey => [
                    'label' => $variantSizeLabel ?? $variantSizeKey,
                    'price' => $priceOnApplication ? 'POA' : round((float) ($price ?? 0), 2),
                ],
            ];
        }

        if ($variantSizeLabel) {
            $normalized['variant_size_label'] = $variantSizeLabel;
        }

        $normalized['price_on_application'] = $priceOnApplication;
        $normalized['price'] = $priceOnApplication ? null : ($price !== null ? round($price, 2) : null);
        unset($normalized['sizes_by_finish']);

        return $normalized;
    }

    protected function resolveDimension(mixed ...$candidates): ?int
    {
        foreach ($candidates as $candidate) {
            $value = filter_var($candidate, FILTER_VALIDATE_INT);

            if ($value !== false && $value > 0) {
                return (int) $value;
            }
        }

        return null;
    }

    protected function normalizeString(mixed $value): string
    {
        return trim((string) ($value ?? ''));
    }

    protected function resolvePriceOnApplication(mixed ...$candidates): bool
    {
        foreach ($candidates as $candidate) {
            if ($candidate === null || $candidate === '') {
                continue;
            }

            if (is_string($candidate) && strtoupper(trim($candidate)) === 'POA') {
                return true;
            }

            return filter_var($candidate, FILTER_VALIDATE_BOOL);
        }

        return false;
    }

    protected function resolvePrice(mixed $explicit, mixed ...$candidates): ?float
    {
        $priceOnApplication = end($candidates);

        if ($priceOnApplication === true) {
            return null;
        }

        $values = array_merge([$explicit], array_slice($candidates, 0, -1));

        foreach ($values as $candidate) {
            if (is_numeric($candidate)) {
                return round((float) $candidate, 2);
            }
        }

        return null;
    }

    /**
     * @param  array<string, mixed>  $pricingData
     * @return array<string, mixed>
     */
    protected function extractLegacySizeEntry(array $pricingData, string $finishKey, ?string $variantSizeKey): array
    {
        if (! $variantSizeKey) {
            return [];
        }

        $sizesByFinish = $pricingData['sizes_by_finish'] ?? null;

        if (is_array($sizesByFinish) && $finishKey !== '') {
            $matchingFinishKey = collect(array_keys($sizesByFinish))
                ->first(fn (string $key): bool => $this->normalizeString($key) === $finishKey);

            $finishSizes = $matchingFinishKey !== null ? ($sizesByFinish[$matchingFinishKey] ?? null) : null;

            if (is_array($finishSizes) && is_array($finishSizes[$variantSizeKey] ?? null)) {
                return $finishSizes[$variantSizeKey];
            }
        }

        $sizes = $pricingData['sizes'] ?? null;

        return is_array($sizes) && is_array($sizes[$variantSizeKey] ?? null)
            ? $sizes[$variantSizeKey]
            : [];
    }

    /**
     * @return array{width: int, height: int}|null
     */
    protected function parseSizeKeyCandidate(mixed $value): ?array
    {
        if (! is_string($value)) {
            return null;
        }

        if (! preg_match('/^\s*(\d+)\s*x\s*(\d+)\s*$/i', $value, $matches)) {
            return null;
        }

        return [
            'width' => (int) $matches[1],
            'height' => (int) $matches[2],
        ];
    }

    /**
     * @return array{width: int, height: int}|null
     */
    protected function parseSizeLabelCandidate(mixed $value): ?array
    {
        if (! is_string($value)) {
            return null;
        }

        if (! preg_match('/(\d+)\s*mm\s*[×x]\s*(\d+)\s*mm/i', $value, $matches)) {
            return null;
        }

        return [
            'width' => (int) $matches[1],
            'height' => (int) $matches[2],
        ];
    }
}
