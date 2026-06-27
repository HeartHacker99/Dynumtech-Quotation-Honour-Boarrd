<?php

namespace Database\Seeders;

use App\Models\Template;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Process;

class HonourBoardTemplateSeeder extends Seeder
{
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
                $variants[] = [
                    'match' => [
                        'legacy_template_key' => $variant['legacy_template_key'],
                    ],
                    'attributes' => [
                        'deleted_at' => null,
                        'user_id' => null,
                        'created_by_user_id' => $superAdmin->id,
                        'name' => $variant['name'],
                        'description' => $variant['description'],
                        'thumbnail_data' => $variant['thumbnail_data'],
                        'template_payload' => $variant['template_payload'],
                        'pricing_data' => $variant['pricing_data'],
                        'board_type_key' => $variant['board_type_key'],
                        'board_style_key' => $variant['board_style_key'],
                        'board_size_key' => $variant['board_size_key'],
                        'default_finish_key' => $variant['default_finish_key'],
                        'legacy_template_key' => $variant['legacy_template_key'],
                        'is_global' => true,
                        'order_column' => ($index * 100) + $variantIndex + 1,
                    ],
                ];
            }
        }

        foreach ($variants as $variant) {
            Template::withTrashed()->updateOrCreate(
                $variant['match'],
                $variant['attributes'],
            );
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
        $sizes = $this->extractSizesForTemplate($pricingData, $defaultFinishKey);

        if ($boardTypeKey === '' || $boardStyleKey === '' || $sizes === []) {
            return [];
        }

        $expanded = [];

        foreach ($sizes as $sizeKey => $sizeMeta) {
            $normalizedSizeKey = trim((string) $sizeKey);

            if ($normalizedSizeKey === '') {
                continue;
            }

            $variantPricingData = $pricingData;
            $variantPricingData['default_size'] = $normalizedSizeKey;

            $expanded[] = [
                'legacy_template_key' => sprintf(
                    'honour-board:%s:%s:%s',
                    $boardTypeKey,
                    $boardStyleKey,
                    $normalizedSizeKey,
                ),
                'name' => (string) ($template['name'] ?? 'Honour Board'),
                'description' => $this->describeVariant(
                    (string) ($template['description'] ?? ''),
                    $normalizedSizeKey,
                    $sizeMeta,
                ),
                'thumbnail_data' => $template['thumbnail_data'] ?? null,
                'template_payload' => $template['template_payload'] ?? null,
                'pricing_data' => $variantPricingData,
                'board_type_key' => $boardTypeKey,
                'board_style_key' => $boardStyleKey,
                'board_size_key' => $normalizedSizeKey,
                'default_finish_key' => $defaultFinishKey !== '' ? $defaultFinishKey : null,
            ];
        }

        return $expanded;
    }

    /**
     * @param  array<string, mixed>  $pricingData
     * @return array<string, array<string, mixed>>
     */
    protected function extractSizesForTemplate(array $pricingData, string $finishKey = ''): array
    {
        $sizes = $pricingData['sizes'] ?? null;

        if (is_array($sizes) && $sizes !== []) {
            return $sizes;
        }

        $sizesByFinish = $pricingData['sizes_by_finish'] ?? null;
        if (! is_array($sizesByFinish) || $sizesByFinish === []) {
            return [];
        }

        if ($finishKey !== '' && isset($sizesByFinish[$finishKey]) && is_array($sizesByFinish[$finishKey])) {
            return $sizesByFinish[$finishKey];
        }

        foreach ($sizesByFinish as $sizesByFinishEntry) {
            if (is_array($sizesByFinishEntry) && $sizesByFinishEntry !== []) {
                return $sizesByFinishEntry;
            }
        }

        return [];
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
}
