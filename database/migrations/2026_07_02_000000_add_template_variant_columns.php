<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('templates', function (Blueprint $table): void {
            if (! Schema::hasColumn('templates', 'width_mm')) {
                $table->unsignedInteger('width_mm')->nullable()->after('board_size_key');
            }

            if (! Schema::hasColumn('templates', 'height_mm')) {
                $table->unsignedInteger('height_mm')->nullable()->after('width_mm');
            }

            if (! Schema::hasColumn('templates', 'variant_size_key')) {
                $table->string('variant_size_key')->nullable()->after('height_mm');
            }

            if (! Schema::hasColumn('templates', 'variant_size_label')) {
                $table->string('variant_size_label')->nullable()->after('variant_size_key');
            }

            if (! Schema::hasColumn('templates', 'price')) {
                $table->decimal('price', 10, 2)->nullable()->after('variant_size_label');
            }

            if (! Schema::hasColumn('templates', 'price_on_application')) {
                $table->boolean('price_on_application')->default(false)->after('price');
            }
        });

        try {
            Schema::table('templates', function (Blueprint $table): void {
                $table->index(
                    ['is_global', 'user_id', 'board_type_key', 'board_style_key', 'default_finish_key', 'variant_size_key'],
                    'templates_variant_finish_lookup_index',
                );
            });
        } catch (\Throwable) {
            // Local databases may already contain the index from a partial prior run.
        }

        DB::table('templates')
            ->select([
                'id',
                'board_size_key',
                'default_finish_key',
                'pricing_data',
                'width_mm',
                'height_mm',
                'variant_size_key',
                'variant_size_label',
                'price',
                'price_on_application',
            ])
            ->orderBy('id')
            ->chunkById(100, function ($templates): void {
                foreach ($templates as $template) {
                    $pricingData = is_string($template->pricing_data)
                        ? json_decode($template->pricing_data, true)
                        : $template->pricing_data;
                    $pricingData = is_array($pricingData) ? $pricingData : [];

                    [$widthMm, $heightMm] = $this->resolveDimensions($template, $pricingData);
                    $sizeKey = $widthMm && $heightMm ? sprintf('%dx%d', $widthMm, $heightMm) : null;
                    $sizeLabel = $widthMm && $heightMm ? sprintf('%dmm × %dmm', $widthMm, $heightMm) : null;
                    $sizeEntry = $this->resolveLegacySizeEntry(
                        $pricingData,
                        (string) ($template->default_finish_key ?? ''),
                        $sizeKey,
                    );
                    $priceOnApplication = $this->isPriceOnApplication(
                        $pricingData['price_on_application'] ?? null,
                        $sizeEntry['price'] ?? null,
                        $template->price_on_application ?? false,
                    );
                    $price = $priceOnApplication
                        ? null
                        : $this->resolveNumericPrice(
                            $pricingData['price'] ?? null,
                            $sizeEntry['price'] ?? null,
                            $template->price ?? null,
                        );

                    $normalizedPricing = $pricingData;
                    if ($widthMm) {
                        $normalizedPricing['width_mm'] = $widthMm;
                    }
                    if ($heightMm) {
                        $normalizedPricing['height_mm'] = $heightMm;
                    }
                    if ($sizeKey) {
                        $normalizedPricing['variant_size_key'] = $sizeKey;
                        $normalizedPricing['variant_size_label'] = $sizeLabel;
                        $normalizedPricing['default_size'] = $sizeKey;
                        $normalizedPricing['sizes'] = [
                            $sizeKey => [
                                'label' => $sizeLabel,
                                'price' => $priceOnApplication ? 'POA' : $price,
                            ],
                        ];
                        unset($normalizedPricing['sizes_by_finish']);
                    }
                    $normalizedPricing['price'] = $price;
                    $normalizedPricing['price_on_application'] = $priceOnApplication;

                    DB::table('templates')
                        ->where('id', $template->id)
                        ->update([
                            'width_mm' => $widthMm,
                            'height_mm' => $heightMm,
                            'variant_size_key' => $sizeKey,
                            'variant_size_label' => $sizeLabel,
                            'board_size_key' => $sizeKey,
                            'price' => $price,
                            'price_on_application' => $priceOnApplication,
                            'pricing_data' => json_encode($normalizedPricing, JSON_UNESCAPED_UNICODE),
                        ]);
                }
            });
    }

    public function down(): void
    {
        Schema::table('templates', function (Blueprint $table): void {
            $table->dropIndex('templates_variant_finish_lookup_index');
            $table->dropColumn([
                'width_mm',
                'height_mm',
                'variant_size_key',
                'variant_size_label',
                'price',
                'price_on_application',
            ]);
        });
    }

    /**
     * @param  object  $template
     * @param  array<string, mixed>  $pricingData
     * @return array{0: int|null, 1: int|null}
     */
    private function resolveDimensions(object $template, array $pricingData): array
    {
        $keyMatch = $this->parseSizeKey(
            (string) ($template->variant_size_key ?? $template->board_size_key ?? $pricingData['variant_size_key'] ?? $pricingData['default_size'] ?? ''),
        );
        $labelMatch = $this->parseSizeLabel(
            (string) ($template->variant_size_label ?? $pricingData['variant_size_label'] ?? ''),
        );

        $widthMm = $this->resolveDimension(
            $template->width_mm ?? null,
            $pricingData['width_mm'] ?? null,
            $keyMatch['width'] ?? null,
            $labelMatch['width'] ?? null,
        );
        $heightMm = $this->resolveDimension(
            $template->height_mm ?? null,
            $pricingData['height_mm'] ?? null,
            $keyMatch['height'] ?? null,
            $labelMatch['height'] ?? null,
        );

        return [$widthMm, $heightMm];
    }

    private function resolveDimension(mixed ...$candidates): ?int
    {
        foreach ($candidates as $candidate) {
            $value = filter_var($candidate, FILTER_VALIDATE_INT);

            if ($value !== false && $value > 0) {
                return (int) $value;
            }
        }

        return null;
    }

    /**
     * @param  array<string, mixed>  $pricingData
     * @return array<string, mixed>
     */
    private function resolveLegacySizeEntry(array $pricingData, string $finishKey, ?string $sizeKey): array
    {
        if (! $sizeKey) {
            return [];
        }

        $sizesByFinish = $pricingData['sizes_by_finish'] ?? null;
        if (is_array($sizesByFinish)) {
            $matchingFinishKey = collect(array_keys($sizesByFinish))
                ->first(fn (string $key): bool => trim($key) === trim($finishKey));

            $finishSizes = $matchingFinishKey !== null ? ($sizesByFinish[$matchingFinishKey] ?? null) : null;
            if (is_array($finishSizes) && is_array($finishSizes[$sizeKey] ?? null)) {
                return $finishSizes[$sizeKey];
            }
        }

        $sizes = $pricingData['sizes'] ?? null;

        return is_array($sizes) && is_array($sizes[$sizeKey] ?? null)
            ? $sizes[$sizeKey]
            : [];
    }

    private function isPriceOnApplication(mixed ...$candidates): bool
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

    private function resolveNumericPrice(mixed ...$candidates): ?float
    {
        foreach ($candidates as $candidate) {
            if (is_numeric($candidate)) {
                return round((float) $candidate, 2);
            }
        }

        return null;
    }

    /**
     * @return array{width: int, height: int}|null
     */
    private function parseSizeKey(string $value): ?array
    {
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
    private function parseSizeLabel(string $value): ?array
    {
        if (! preg_match('/(\d+)\s*mm\s*[×x]\s*(\d+)\s*mm/i', $value, $matches)) {
            return null;
        }

        return [
            'width' => (int) $matches[1],
            'height' => (int) $matches[2],
        ];
    }
};
