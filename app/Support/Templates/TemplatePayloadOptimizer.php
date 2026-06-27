<?php

namespace App\Support\Templates;

class TemplatePayloadOptimizer
{
    /**
     * @param  array<string, mixed>|null  $payload
     * @return array<string, mixed>|null
     */
    public function optimize(?array $payload): ?array
    {
        if (! is_array($payload)) {
            return $payload;
        }

        return $this->optimizeValue($payload);
    }

    /**
     * @param  mixed  $value
     * @return mixed
     */
    protected function optimizeValue(mixed $value): mixed
    {
        if (! is_array($value)) {
            return $value;
        }

        $optimized = [];

        foreach ($value as $key => $item) {
            $optimized[$key] = $this->optimizeValue($item);
        }

        $isPatternFill = ($optimized['type'] ?? null) === 'pattern';
        $hasDataUrlSource = is_string($optimized['source'] ?? null)
            && str_starts_with($optimized['source'], 'data:image/');

        if ($isPatternFill && $hasDataUrlSource) {
            $optimized['source'] = null;
        }

        return $optimized;
    }
}
