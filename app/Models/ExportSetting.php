<?php

namespace App\Models;

use App\Support\Pricing\BoardFinishPricing;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class ExportSetting extends Model
{
    use HasFactory;

    protected const OPTIONAL_EXTRA_FIELDS = [
        'mid_oak_finish_price',
        'dark_oak_finish_price',
        'pinstripe_vinyl_border_price',
        'vinyl_dividing_line_price',
        'full_colour_printed_logo_laminated_price',
        'single_colour_vinyl_logo_price',
        'polished_brass_fixings_price',
        'additional_entries_price',
        'bespoke_artwork_price',
        'extra_artwork_hour_price',
    ];

    protected const OPTIONAL_EXTRA_DEFINITIONS = [
        'mid_oak_finish_price' => [
            'editor_keys' => ['midOakFinish'],
            'label' => 'Mid Oak finish',
            'type' => 'checkbox',
            'category' => 'finish',
            'finish_key' => 'mid-oak',
        ],
        'dark_oak_finish_price' => [
            'editor_keys' => ['darkOakFinish'],
            'label' => 'Dark Oak finish',
            'type' => 'checkbox',
            'category' => 'finish',
            'finish_key' => 'dark-oak',
        ],
        'pinstripe_vinyl_border_price' => [
            'editor_keys' => ['pinstripeBorder', 'border'],
            'label' => 'Pinstripe vinyl border',
            'type' => 'checkbox',
        ],
        'vinyl_dividing_line_price' => [
            'editor_keys' => ['dividingLine'],
            'label' => 'Vinyl dividing line',
            'type' => 'quantity',
            'unit_label' => 'line',
        ],
        'full_colour_printed_logo_laminated_price' => [
            'editor_keys' => ['printedLogo'],
            'label' => 'Full colour printed logo laminated',
            'type' => 'checkbox',
        ],
        'single_colour_vinyl_logo_price' => [
            'editor_keys' => ['vinylLogo'],
            'label' => 'Single colour vinyl logo',
            'type' => 'checkbox',
        ],
        'polished_brass_fixings_price' => [
            'editor_keys' => ['brassFixings'],
            'label' => 'Polished brass fixings in place of polished chrome',
            'type' => 'quantity',
            'unit_label' => 'fixing',
        ],
        'additional_entries_price' => [
            'editor_keys' => ['extraEntries'],
            'label' => 'Additional name/date entries over 20',
            'type' => 'quantity',
            'unit_label' => 'entry',
        ],
    ];

    protected $fillable = [
        'quote_title',
        'quote_subtitle',
        'pdf_title',
        'pdf_subtitle',
        'quote_footer',
        'quote_logo_path',
        'watermark_enabled',
        'watermark_text_enabled',
        'watermark_logo_enabled',
        'watermark_text',
        'watermark_rows',
        'watermark_columns',
        'watermark_opacity',
        'watermark_rotation',
        'watermark_font_size',
        'watermark_include_in_editor',
        'watermark_include_in_exports',
        'mid_oak_finish_price',
        'dark_oak_finish_price',
        'pinstripe_vinyl_border_price',
        'vinyl_dividing_line_price',
        'full_colour_printed_logo_laminated_price',
        'single_colour_vinyl_logo_price',
        'polished_brass_fixings_price',
        'additional_entries_price',
        'bespoke_artwork_price',
        'extra_artwork_hour_price',
    ];

    protected function casts(): array
    {
        return [
            'watermark_enabled' => 'boolean',
            'watermark_text_enabled' => 'boolean',
            'watermark_logo_enabled' => 'boolean',
            'watermark_include_in_editor' => 'boolean',
            'watermark_include_in_exports' => 'boolean',
            'mid_oak_finish_price' => 'float',
            'dark_oak_finish_price' => 'float',
            'pinstripe_vinyl_border_price' => 'float',
            'vinyl_dividing_line_price' => 'float',
            'full_colour_printed_logo_laminated_price' => 'float',
            'single_colour_vinyl_logo_price' => 'float',
            'polished_brass_fixings_price' => 'float',
            'additional_entries_price' => 'float',
            'bespoke_artwork_price' => 'float',
            'extra_artwork_hour_price' => 'float',
        ];
    }

    public static function current(): self
    {
        return static::query()->firstOrCreate([], [
            'quote_title' => 'Quotation',
            'quote_subtitle' => 'Quote Client Boards',
            'pdf_title' => 'Quotation',
            'pdf_subtitle' => 'Quote Client Boards',
            'quote_footer' => 'Any artwork produced in the course of business will remain the intellectual property of Quote Client Boards Ltd and does not pass with the use or purchasing of any product/service we offer. Sharing with any other party/organisation without written approval from Quote Client Boards Ltd is prohibited.',
            'watermark_enabled' => true,
            'watermark_text_enabled' => true,
            'watermark_logo_enabled' => true,
            'watermark_text' => 'Quote Client Boards',
            'watermark_rows' => 2,
            'watermark_columns' => 3,
            'watermark_opacity' => 18,
            'watermark_rotation' => -28,
            'watermark_font_size' => 48,
            'watermark_include_in_editor' => true,
            'watermark_include_in_exports' => true,
            ...static::optionalExtraDefaults(),
        ]);
    }

    public function logoUrl(): ?string
    {
        return app(\App\Support\Storage\PublicAssetStorage::class)->url($this->quote_logo_path);
    }

    /**
     * @return array<string, float>
     */
    public static function optionalExtraDefaults(): array
    {
        return [
            'mid_oak_finish_price' => 0.00,
            'dark_oak_finish_price' => 118.50,
            'pinstripe_vinyl_border_price' => 82.40,
            'vinyl_dividing_line_price' => 35.00,
            'full_colour_printed_logo_laminated_price' => 94.00,
            'single_colour_vinyl_logo_price' => 64.05,
            'polished_brass_fixings_price' => 68.98,
            'additional_entries_price' => 2.75,
            'bespoke_artwork_price' => 50.00,
            'extra_artwork_hour_price' => 50.00,
        ];
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public static function optionalExtraDefinitions(): array
    {
        return collect([
            ...self::finishOptionalExtraDefinitions(),
            ...self::OPTIONAL_EXTRA_DEFINITIONS,
        ])
            ->map(fn (array $definition, string $field): array => ['field' => $field, ...$definition])
            ->values()
            ->all();
    }

    /**
     * @return array<string, array<string, mixed>>
     */
    public static function finishOptionalExtraDefinitions(): array
    {
        return collect((new BoardFinishPricing())->paidDefinitions())
            ->mapWithKeys(function (array $definition, string $finishKey): array {
                $field = (string) ($definition['price_field'] ?? '');

                if ($field === '') {
                    return [];
                }

                return [
                    $field => [
                        'editor_keys' => array_values(array_filter([
                            $definition['editor_key'] ?? null,
                        ])),
                        'label' => (string) ($definition['label'] ?? $field),
                        'type' => 'checkbox',
                        'category' => 'finish',
                        'finish_key' => $finishKey,
                    ],
                ];
            })
            ->all();
    }

    /**
     * @return array<string, array<string, mixed>>
     */
    public function optionalExtraPricingForEditor(): array
    {
        $pricing = [];

        foreach (self::optionalExtraDefinitions() as $definition) {
            $price = round((float) ($this->{$definition['field']} ?? 0), 2);

            foreach ($definition['editor_keys'] as $editorKey) {
                $pricing[$editorKey] = [
                    'label' => $definition['label'],
                    'price' => $price,
                    'type' => $definition['type'],
                    'unit_label' => $definition['unit_label'] ?? null,
                    'setting_field' => $definition['field'],
                ];
            }
        }

        return $pricing;
    }

    /**
     * @return array<string, bool>
     */
    public static function activeOptionalExtraEditorKeys(): array
    {
        return collect(self::optionalExtraDefinitions())
            ->flatMap(fn (array $definition): array => $definition['editor_keys'])
            ->mapWithKeys(fn (string $key): array => [$key => true])
            ->all();
    }

    /**
     * @param  array<string, mixed>  $pricingData
     * @return array<string, mixed>
     */
    public function applyOptionalExtraPricingToPricingData(array $pricingData): array
    {
        $extras = $pricingData['extras'] ?? null;

        if (! is_array($extras)) {
            return $pricingData;
        }

        $editorPricing = $this->optionalExtraPricingForEditor();
        $activeEditorKeys = self::activeOptionalExtraEditorKeys();
        $definitions = self::optionalExtraDefinitions();
        $updateExtra = function (mixed $extra) use ($editorPricing): mixed {
            if (! is_array($extra) || ! isset($extra['key'])) {
                return $extra;
            }

            $config = $editorPricing[(string) $extra['key']] ?? null;

            if (! is_array($config)) {
                return $extra;
            }

            return array_filter([
                ...$extra,
                'label' => $config['label'],
                'price' => $config['price'],
                'type' => $config['type'],
                'unitLabel' => $config['unit_label'],
            ], static fn (mixed $value): bool => $value !== null);
        };

        $buildMissingExtra = function (array $definition, string $editorKey) use ($editorPricing): ?array {
            $config = $editorPricing[$editorKey] ?? null;

            if (! is_array($config)) {
                return null;
            }

            return array_filter([
                'key' => $editorKey,
                'label' => $config['label'],
                'price' => $config['price'],
                'type' => $config['type'],
                'unitLabel' => $config['unit_label'],
            ], static fn (mixed $value): bool => $value !== null);
        };

        if (array_is_list($extras)) {
            $normalizedExtras = [];
            $seenKeys = [];

            foreach ($extras as $extra) {
                $updated = $updateExtra($extra);

                if (! is_array($updated) || ! isset($updated['key'])) {
                    continue;
                }

                $extraKey = (string) $updated['key'];

                if (! isset($activeEditorKeys[$extraKey])) {
                    continue;
                }

                $normalizedExtras[] = $updated;
                $seenKeys[$extraKey] = true;
            }

            foreach ($definitions as $definition) {
                foreach (($definition['editor_keys'] ?? []) as $editorKey) {
                    $editorKey = (string) $editorKey;

                    if ($editorKey === '' || isset($seenKeys[$editorKey])) {
                        continue;
                    }

                    $missingExtra = $buildMissingExtra($definition, $editorKey);

                    if (! is_array($missingExtra)) {
                        continue;
                    }

                    $normalizedExtras[] = $missingExtra;
                    $seenKeys[$editorKey] = true;
                }
            }

            $pricingData['extras'] = $normalizedExtras;

            return $pricingData;
        }

        $normalizedExtras = [];
        $seenKeys = [];

        foreach ($extras as $extraKey => $extra) {
            $updated = $updateExtra($extra);

            if (! is_array($updated) || ! isset($updated['key'])) {
                continue;
            }

            $normalizedKey = (string) $updated['key'];

            if (! isset($activeEditorKeys[$normalizedKey])) {
                continue;
            }

            $normalizedExtras[$normalizedKey] = $updated;
            $seenKeys[$normalizedKey] = true;
        }

        foreach ($definitions as $definition) {
            foreach (($definition['editor_keys'] ?? []) as $editorKey) {
                $editorKey = (string) $editorKey;

                if ($editorKey === '' || isset($seenKeys[$editorKey])) {
                    continue;
                }

                $missingExtra = $buildMissingExtra($definition, $editorKey);

                if (! is_array($missingExtra)) {
                    continue;
                }

                $normalizedExtras[$editorKey] = $missingExtra;
                $seenKeys[$editorKey] = true;
            }
        }

        $pricingData['extras'] = $normalizedExtras;

        return $pricingData;
    }
}
