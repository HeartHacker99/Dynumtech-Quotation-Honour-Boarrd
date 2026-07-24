<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Template;
use App\Models\User;
use App\Support\Templates\TemplateVariantData;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Process;

class HonourBoardTemplateSeeder extends Seeder
{
    public function __construct(
        protected TemplateVariantData $templateVariantData,
    ) {
    }

    public function run(): void
    {
        $superAdmin = User::query()->find(1);

        if (! $superAdmin) {
            $superAdmin = new User();
            $superAdmin->forceFill([
                'id' => 1,
                'name' => 'Super Admin',
                'email' => 'admin@dynumtech.com',
                'password' => Hash::make('admin123'),
                'is_super_admin' => true,
                'is_active' => true,
                'email_verified_at' => now(),
            ]);
            $superAdmin->save();
        } else {
            $superAdmin->forceFill([
                'is_super_admin' => true,
                'is_active' => true,
            ]);
            $superAdmin->save();
        }

        $process = Process::run(sprintf(
            'node "%s"',
            base_path('scripts/extract-honour-board-prototype.cjs'),
        ));

        if ($process->failed()) {
            throw new \RuntimeException($process->errorOutput() ?: 'Failed to extract honour board prototype data.');
        }

        /** @var array{templates: array<int, array<string, mixed>>} $payload */
        $payload = json_decode($process->output(), true, 512, JSON_THROW_ON_ERROR);
        $templates = $payload['templates'] ?? [];
        $honourBoardCategoryId = Category::query()
            ->where('slug', 'honour-boards')
            ->value('id');

        Template::query()
            ->where(function ($query): void {
                $query
                    ->whereNull('board_type_key')
                    ->orWhereNull('board_style_key')
                    ->orWhere('legacy_template_key', 'not like', 'honour-board:%');
            })
            ->delete();

        $variants = [];

        foreach ($templates as $index => $template) {
            foreach ($this->expandTemplateSizeVariants($template) as $variantIndex => $variant) {
                $attributes = array_merge($variant, [
                    'deleted_at' => null,
                    'user_id' => null,
                    'created_by_user_id' => $superAdmin->id,
                    'category_id' => $honourBoardCategoryId,
                    'is_global' => true,
                    'order_column' => ($index * 100) + $variantIndex + 1,
                ]);

                $variants[] = [
                    'match' => [
                        'legacy_template_key' => $variant['legacy_template_key'],
                    ],
                    'attributes' => $attributes,
                ];
            }
        }

        $variantKeys = collect($variants)
            ->pluck('match.legacy_template_key')
            ->filter()
            ->values()
            ->all();

        Template::withTrashed()
            ->where('legacy_template_key', 'like', 'honour-board:%')
            ->when(
                $variantKeys !== [],
                fn ($query) => $query->whereNotIn('legacy_template_key', $variantKeys),
            )
            ->forceDelete();

        foreach ($variants as $variant) {
            $attributes = $variant['attributes'];

            $template = Template::withTrashed()->updateOrCreate(
                $variant['match'],
                $attributes,
            );

            DB::table('templates')
                ->where('id', $template->id)
                ->update([
                    'width_mm' => $attributes['width_mm'],
                    'height_mm' => $attributes['height_mm'],
                    'variant_size_key' => $attributes['variant_size_key'],
                    'variant_size_label' => $attributes['variant_size_label'],
                    'board_size_key' => $attributes['board_size_key'],
                    'category_id' => $attributes['category_id'],
                    'price' => $attributes['price'],
                    'price_on_application' => $attributes['price_on_application'],
                    'default_finish_key' => $attributes['default_finish_key'],
                    'pricing_data' => json_encode($attributes['pricing_data'], JSON_UNESCAPED_UNICODE),
                ]);
        }
    }

    /**
     * @param  array<string, mixed>  $template
     * @return array<int, array<string, mixed>>
     */
    protected function expandTemplateSizeVariants(array $template): array
    {
        $boardTypeKey = (string) ($template['board_type_key'] ?? '');
        $boardStyleKey = (string) ($template['board_style_key'] ?? '');
        $defaultFinishKey = (string) ($template['default_finish_key'] ?? '');
        $pricingData = is_array($template['pricing_data'] ?? null) ? $template['pricing_data'] : [];
        $finishVariantMaps = $this->extractFinishVariantMaps($pricingData, $defaultFinishKey);

        if ($boardTypeKey === '' || $boardStyleKey === '' || $finishVariantMaps === []) {
            return [];
        }

        $expanded = [];

        foreach ($finishVariantMaps as $finishKey => $sizes) {
            foreach ($sizes as $sizeKey => $sizeMeta) {
                $normalizedSizeKey = trim((string) $sizeKey);

                if ($normalizedSizeKey === '') {
                    continue;
                }

                $expanded[] = $this->buildVariantRecord(
                    $template,
                    $pricingData,
                    $boardTypeKey,
                    $boardStyleKey,
                    $finishKey,
                    $normalizedSizeKey,
                    is_array($sizeMeta) ? $sizeMeta : [],
                );
            }
        }

        return $expanded;
    }

    /**
     * @param  array<string, mixed>  $pricingData
     * @return array<string, array<string, array<string, mixed>>>
     */
    protected function extractFinishVariantMaps(array $pricingData, string $defaultFinishKey = ''): array
    {
        $sizesByFinish = $pricingData['sizes_by_finish'] ?? null;

        if (is_array($sizesByFinish) && $sizesByFinish !== []) {
            return collect($sizesByFinish)
                ->mapWithKeys(function (mixed $sizes, mixed $finishKey): array {
                    return is_array($sizes)
                        ? [(string) $finishKey => $sizes]
                        : [];
                })
                ->all();
        }

        $sizes = $pricingData['sizes'] ?? null;
        if (is_array($sizes) && $sizes !== []) {
            return [
                $defaultFinishKey => $sizes,
            ];
        }

        return [];
    }

    /**
     * @param  array<string, mixed>  $template
     * @param  array<string, mixed>  $pricingData
     * @param  array<string, mixed>  $sizeMeta
     * @return array<string, mixed>
     */
    protected function buildVariantRecord(
        array $template,
        array $pricingData,
        string $boardTypeKey,
        string $boardStyleKey,
        string $finishKey,
        string $sizeKey,
        array $sizeMeta,
    ): array {
        [$widthMm, $heightMm] = $this->parseSizeKey($sizeKey);
        $canonicalPricing = $this->canonicalVariantPricing(
            $boardTypeKey,
            $boardStyleKey,
            $sizeKey,
            $finishKey,
        );
        $priceSource = $canonicalPricing['price'] ?? ($sizeMeta['price'] ?? null);
        $priceOnApplication = array_key_exists('price_on_application', $canonicalPricing)
            ? (bool) $canonicalPricing['price_on_application']
            : strtoupper((string) $priceSource) === 'POA';
        $price = $priceOnApplication
            ? null
            : (is_numeric($priceSource) ? round((float) $priceSource, 2) : null);
        $finishKey = (string) ($canonicalPricing['default_finish_key'] ?? $finishKey);
        $label = $this->templateVariantData->buildVariantSizeLabel($widthMm, $heightMm) ?? $this->describeVariant('', $sizeKey, $sizeMeta);
        $variantPricingData = array_filter([
            'included' => $pricingData['included'] ?? [],
            'extras' => $pricingData['extras'] ?? [],
            'finishes' => $pricingData['finishes'] ?? [],
            'width_mm' => $widthMm,
            'height_mm' => $heightMm,
            'variant_size_key' => $sizeKey,
            'variant_size_label' => $label,
            'default_size' => $sizeKey,
            'price' => $price,
            'price_on_application' => $priceOnApplication,
            'sizes' => [
                $sizeKey => [
                    'label' => $label,
                    'price' => $priceOnApplication ? 'POA' : $price,
                ],
            ],
        ], static fn (mixed $value): bool => $value !== null);

        return [
            'legacy_template_key' => sprintf(
                'honour-board:%s:%s:%s:%s',
                $boardTypeKey,
                $boardStyleKey,
                $finishKey !== '' ? $finishKey : 'default',
                $sizeKey,
            ),
            'name' => (string) ($template['name'] ?? 'Honour Board'),
            'description' => $this->describeVariant(
                (string) ($template['description'] ?? ''),
                $sizeKey,
                $sizeMeta,
            ),
            'thumbnail_data' => $template['thumbnail_data'] ?? null,
            'template_payload' => $template['template_payload'] ?? null,
            'pricing_data' => $variantPricingData,
            'board_type_key' => $boardTypeKey,
            'board_style_key' => $boardStyleKey,
            'board_size_key' => $sizeKey,
            'width_mm' => $widthMm,
            'height_mm' => $heightMm,
            'variant_size_key' => $sizeKey,
            'variant_size_label' => $label,
            'default_finish_key' => $finishKey !== '' ? $finishKey : null,
            'price' => $price,
            'price_on_application' => $priceOnApplication,
        ];
    }

    /**
     * @return array{price?: float|int|string, price_on_application?: bool, default_finish_key?: string}
     */
    protected function canonicalVariantPricing(
        string $boardTypeKey,
        string $boardStyleKey,
        string $sizeKey,
        string $finishKey,
    ): array {
        if ($boardTypeKey !== 'traditional-wooden' || $boardStyleKey !== 'straight-top') {
            return [];
        }

        $canonicalTraditionalStraightTopPrices = [
            '600x1200' => 774.49,
            '1200x1200' => 994.05,
            '1500x1200' => 1148.30,
            '1800x1200' => 1225.77,
        ];

        if (! array_key_exists($sizeKey, $canonicalTraditionalStraightTopPrices)) {
            return [];
        }

        return [
            'default_finish_key' => 'light-oak',
            'price' => $canonicalTraditionalStraightTopPrices[$sizeKey],
            'price_on_application' => false,
        ];
    }

    /**
     * @param  string  $description
     * @param  string  $sizeKey
     * @param  array<string, mixed>  $sizeMeta
     */
    protected function describeVariant(string $description, string $sizeKey, array $sizeMeta): string
    {
        $label = trim((string) ($sizeMeta['label'] ?? ''));

        if ($label === '') {
            $label = preg_replace('/\s+/', ' ', str_replace('x', ' × ', $sizeKey)) ?: $sizeKey;
        }

        $baseDescription = trim($description);

        return $baseDescription !== ''
            ? sprintf('%s (%s)', $baseDescription, $label)
            : $label;
    }

    /**
     * @return array{0: int|null, 1: int|null}
     */
    protected function parseSizeKey(string $sizeKey): array
    {
        if (! preg_match('/^\s*(\d+)\s*x\s*(\d+)\s*$/i', $sizeKey, $matches)) {
            return [null, null];
        }

        return [(int) $matches[1], (int) $matches[2]];
    }
}
