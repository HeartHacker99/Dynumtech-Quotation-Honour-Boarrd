<?php

namespace App\Support\Pricing;

class BoardFinishPricing
{
    /**
     * Canonical board finishes supported by the editor.
     *
     * @return array<string, array<string, mixed>>
     */
    public function definitions(): array
    {
        return [
            'clear' => [
                'key' => 'clear',
                'label' => 'Clear',
                'included' => true,
                'editor_key' => null,
                'price_field' => null,
                'aliases' => ['glass', 'glass clear', 'clear glass'],
            ],
            'frosted-green-edge' => [
                'key' => 'frosted-green-edge',
                'label' => 'Frosted / Green Edge',
                'included' => true,
                'editor_key' => null,
                'price_field' => null,
                'aliases' => ['frosted', 'frosted green edge', 'green edge'],
            ],
            'light-oak' => [
                'key' => 'light-oak',
                'label' => 'Light Oak',
                'included' => true,
                'editor_key' => null,
                'price_field' => null,
                'aliases' => ['light oak', 'wood-light', 'wood_light', 'wood light'],
            ],
            'mid-oak' => [
                'key' => 'mid-oak',
                'label' => 'Mid Oak finish',
                'included' => false,
                'editor_key' => 'midOakFinish',
                'price_field' => 'mid_oak_finish_price',
                'aliases' => ['mid oak', 'wood-oak', 'wood oak'],
            ],
            'dark-oak' => [
                'key' => 'dark-oak',
                'label' => 'Dark Oak finish',
                'included' => false,
                'editor_key' => 'darkOakFinish',
                'price_field' => 'dark_oak_finish_price',
                'aliases' => [
                    'dark oak',
                    'jacobean',
                    'jacobean dark oak',
                    'jacobean-dark-oak',
                    'wood-dark',
                    'wood dark',
                    'wood-red',
                    'wood red',
                    'wood_red',
                    'red oak',
                    'red-oak',
                ],
            ],
        ];
    }

    /**
     * @return array<string, array<string, mixed>>
     */
    public function paidDefinitions(): array
    {
        return array_filter(
            $this->definitions(),
            static fn (array $definition): bool => ! ($definition['included'] ?? false),
        );
    }

    public function normalizeKey(?string $value): string
    {
        $normalized = strtolower(trim((string) $value));

        if ($normalized === '') {
            return 'light-oak';
        }

        $normalized = str_replace(['_', '  '], ['-', ' '], $normalized);
        $normalized = preg_replace('/\s+/', ' ', $normalized) ?: $normalized;
        $compact = str_replace(' ', '-', $normalized);

        if (isset($this->definitions()[$normalized])) {
            return $normalized;
        }

        if (isset($this->definitions()[$compact])) {
            return $compact;
        }

        foreach ($this->definitions() as $canonicalKey => $definition) {
            $aliases = array_merge([$canonicalKey], $definition['aliases'] ?? []);
            foreach ($aliases as $alias) {
                $aliasNormalized = strtolower(str_replace(['_', ' '], ['-', '-'], trim((string) $alias)));
                $aliasNormalized = preg_replace('/-+/', '-', $aliasNormalized) ?: $aliasNormalized;
                if ($aliasNormalized === $normalized || $aliasNormalized === $compact) {
                    return $canonicalKey;
                }
            }
        }

        if (str_contains($normalized, 'dark') || str_contains($normalized, 'jacobean')) {
            return 'dark-oak';
        }

        if (str_contains($normalized, 'mid') || str_contains($normalized, 'oak')) {
            return 'mid-oak';
        }

        if (str_contains($normalized, 'clear') || str_contains($normalized, 'glass')) {
            return 'clear';
        }

        if (str_contains($normalized, 'frost')) {
            return 'frosted-green-edge';
        }

        return 'light-oak';
    }

    public function canonicalFinishForExtraKey(?string $extraKey): ?string
    {
        $needle = strtolower(trim((string) $extraKey));
        if ($needle === '') {
            return null;
        }

        foreach ($this->paidDefinitions() as $canonicalKey => $definition) {
            if (strtolower((string) ($definition['editor_key'] ?? '')) === $needle) {
                return $canonicalKey;
            }
        }

        return null;
    }

    public function extraKeyForCanonicalFinish(?string $finishKey): ?string
    {
        $canonicalKey = $this->normalizeKey($finishKey);
        $definition = $this->definitions()[$canonicalKey] ?? null;

        return is_array($definition) ? ($definition['editor_key'] ?? null) : null;
    }

    public function isPaidFinishKey(?string $finishKey): bool
    {
        $canonicalKey = $this->normalizeKey($finishKey);

        return ! (($this->definitions()[$canonicalKey]['included'] ?? false) === true);
    }

    /**
     * @param  array<string, mixed>  $extras
     * @param  array<string, float|int|string>  $prices
     * @return array{finish_key:string, extras:array<string,mixed>, extra_total:float}
     */
    public function normalizeSelection(?string $finishKey, array $extras = [], array $prices = []): array
    {
        $requestedFinishKey = trim((string) $finishKey);
        $finishWasProvided = $requestedFinishKey !== '';
        $canonicalFinishKey = $finishWasProvided
            ? $this->normalizeKey($finishKey)
            : 'light-oak';
        $nextExtras = [];
        $activePaidFinishKey = null;

        foreach ($this->paidDefinitions() as $canonicalKey => $definition) {
            $extraKey = (string) ($definition['editor_key'] ?? '');
            $rawValue = $extras[$extraKey] ?? null;
            $isActive = filter_var($rawValue, FILTER_VALIDATE_BOOL, FILTER_NULL_ON_FAILURE);

            if ($finishWasProvided && $canonicalFinishKey !== 'light-oak' && $canonicalFinishKey === $canonicalKey) {
                $activePaidFinishKey = $canonicalKey;
            } elseif ($isActive) {
                $activePaidFinishKey = $activePaidFinishKey ?: $canonicalKey;
            }
        }

        if ($finishWasProvided && in_array($canonicalFinishKey, ['light-oak', 'clear', 'frosted-green-edge'], true)) {
            $activePaidFinishKey = null;
        }

        if ($activePaidFinishKey === null && $finishWasProvided && $canonicalFinishKey !== 'light-oak') {
            $activePaidFinishKey = $canonicalFinishKey;
        }

        if ($activePaidFinishKey !== null && $activePaidFinishKey !== 'light-oak') {
            $matchingExtraKey = $this->extraKeyForCanonicalFinish($activePaidFinishKey);

            if ($matchingExtraKey) {
                $nextExtras[$matchingExtraKey] = true;
            }
        }

        $extraTotal = 0.0;
        if ($activePaidFinishKey !== null && $activePaidFinishKey !== 'light-oak') {
            $matchingExtraKey = $this->extraKeyForCanonicalFinish($activePaidFinishKey);

            if ($matchingExtraKey && isset($prices[$matchingExtraKey]) && is_numeric($prices[$matchingExtraKey])) {
                $extraTotal = round((float) $prices[$matchingExtraKey], 2);
            }
        }

        return [
            'finish_key' => $activePaidFinishKey ?? 'light-oak',
            'extras' => $nextExtras,
            'extra_total' => round($extraTotal, 2),
        ];
    }

    /**
     * Resolve the best available pricing key for the canonical finish.
     *
     * @param  array<int, string>  $availableKeys
     */
    public function resolvePricingKey(array $availableKeys, ?string $finishKey): ?string
    {
        $canonicalKey = $this->normalizeKey($finishKey);
        $availableKeys = array_values(array_filter(array_map(
            static fn (mixed $value): string => trim((string) $value),
            $availableKeys,
        )));

        if ($availableKeys === []) {
            return null;
        }

        foreach ($availableKeys as $availableKey) {
            if ($this->normalizeKey($availableKey) === $canonicalKey) {
                return $availableKey;
            }
        }

        $definition = $this->definitions()[$canonicalKey] ?? null;
        $aliases = is_array($definition) ? ($definition['aliases'] ?? []) : [];

        foreach ($availableKeys as $availableKey) {
            $normalizedAvailable = strtolower(trim(str_replace('_', '-', $availableKey)));
            $normalizedAvailable = preg_replace('/-+/', '-', $normalizedAvailable) ?: $normalizedAvailable;

            foreach ($aliases as $alias) {
                $normalizedAlias = strtolower(trim(str_replace(['_', ' '], ['-', '-'], $alias)));
                $normalizedAlias = preg_replace('/-+/', '-', $normalizedAlias) ?: $normalizedAlias;

                if ($normalizedAvailable === $normalizedAlias) {
                    return $availableKey;
                }
            }
        }

        return $availableKeys[0] ?? null;
    }

    public function defaultIncludedFinishKey(array $availableKeys = []): string
    {
        $resolved = $this->resolvePricingKey($availableKeys, 'light-oak');

        return $resolved ?: 'light-oak';
    }
}
