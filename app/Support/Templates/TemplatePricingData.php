<?php

namespace App\Support\Templates;

use Illuminate\Support\Arr;

class TemplatePricingData
{
    /**
     * @param  array<string, mixed>|string|null  $pricingData
     * @return array<string, mixed>
     */
    public function normalize(array|string|null $pricingData): array
    {
        if (is_string($pricingData)) {
            if (trim($pricingData) === '') {
                return [];
            }

            $decoded = json_decode($pricingData, true);
            $pricingData = is_array($decoded) ? $decoded : [];
        }

        return is_array($pricingData) ? $pricingData : [];
    }

    /**
     * @param  array<string, mixed>|string|null  $pricingData
     * @return array<string, mixed>
     */
    public function toFormData(array|string|null $pricingData): array
    {
        $pricing = $this->normalize($pricingData);
        $sections = [];
        $sizesByFinish = $pricing['sizes_by_finish'] ?? null;

        if (is_array($sizesByFinish) && $sizesByFinish !== []) {
            foreach ($sizesByFinish as $finishKey => $sizes) {
                $sections[] = [
                    'finish_key' => (string) $finishKey,
                    'sizes' => $this->sizeRows($sizes),
                ];
            }
        } else {
            $sections[] = [
                'finish_key' => '',
                'sizes' => $this->sizeRows($pricing['sizes'] ?? []),
            ];
        }

        return [
            'default_size' => (string) ($pricing['default_size'] ?? ''),
            'sections' => $sections,
        ];
    }

    /**
     * @param  array<string, mixed>|string|null  $existingPricingData
     * @param  array<string, mixed>|null  $pricingForm
     * @return array<string, mixed>|null
     */
    public function mergeFormData(array|string|null $existingPricingData, ?array $pricingForm): ?array
    {
        $pricing = $this->normalize($existingPricingData);

        if (! is_array($pricingForm) || ! is_array($pricingForm['sections'] ?? null)) {
            return $pricing === [] ? null : $pricing;
        }

        $sections = array_values(array_filter(
            array_map(fn (mixed $section): ?array => is_array($section) ? $section : null, $pricingForm['sections']),
        ));

        $hasFinishedSections = collect($sections)
            ->contains(fn (array $section): bool => trim((string) ($section['finish_key'] ?? '')) !== '');

        if ($hasFinishedSections) {
            $pricing['sizes_by_finish'] = [];
            unset($pricing['sizes']);

            foreach ($sections as $section) {
                $finishKey = trim((string) ($section['finish_key'] ?? ''));

                if ($finishKey === '') {
                    continue;
                }

                $pricing['sizes_by_finish'][$finishKey] = $this->buildSizesPayload($section['sizes'] ?? []);
            }
        } else {
            $firstSection = $sections[0] ?? ['sizes' => []];
            $pricing['sizes'] = $this->buildSizesPayload($firstSection['sizes'] ?? []);
            unset($pricing['sizes_by_finish']);
        }

        $pricing['default_size'] = trim((string) ($pricingForm['default_size'] ?? ''));

        if ($pricing['default_size'] === '') {
            unset($pricing['default_size']);
        }

        return $pricing === [] ? null : $pricing;
    }

    /**
     * @param  mixed  $sizes
     * @return array<int, array<string, mixed>>
     */
    protected function sizeRows(mixed $sizes): array
    {
        if (! is_array($sizes)) {
            return [];
        }

        $rows = [];

        foreach ($sizes as $sizeKey => $size) {
            if (! is_array($size)) {
                continue;
            }

            $price = Arr::get($size, 'price');

            $rows[] = [
                'key' => (string) $sizeKey,
                'label' => (string) Arr::get($size, 'label', $sizeKey),
                'price' => is_numeric($price) ? round((float) $price, 2) : null,
                'is_poa' => strtoupper((string) $price) === 'POA',
            ];
        }

        return $rows;
    }

    /**
     * @param  mixed  $rows
     * @return array<string, array<string, mixed>>
     */
    protected function buildSizesPayload(mixed $rows): array
    {
        if (! is_array($rows)) {
            return [];
        }

        $payload = [];

        foreach ($rows as $row) {
            if (! is_array($row)) {
                continue;
            }

            $key = trim((string) ($row['key'] ?? ''));
            $label = trim((string) ($row['label'] ?? ''));

            if ($key === '' || $label === '') {
                continue;
            }

            $payload[$key] = [
                'label' => $label,
                'price' => ! empty($row['is_poa'])
                    ? 'POA'
                    : round((float) ($row['price'] ?? 0), 2),
            ];
        }

        return $payload;
    }
}
