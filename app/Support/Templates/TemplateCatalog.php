<?php

namespace App\Support\Templates;

use App\Support\Boards\BoardProfileNormalizer;
use App\Models\Template;

class TemplateCatalog
{
    protected array $boardTypeLabels = [
        'traditional-wooden' => 'Traditional Wooden Board',
        'budget-wooden' => 'Budget Wooden Board',
        'glass-effect' => 'Glass Board',
    ];

    protected array $styleLabels = [
        'straight-top' => 'Straight Top',
        'gable-top' => 'Gable Top',
        'hill-top' => 'Hill Top',
    ];

    protected array $finishLabels = [
        'clear' => 'Clear',
        'frosted-green-edge' => 'Frosted / Green Edge',
    ];

    public function __construct(
        protected TemplatePricingData $templatePricingData,
    ) {
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public function options(): array
    {
        $templates = Template::query()
            ->whereNotNull('board_type_key')
            ->whereNotNull('board_style_key')
            ->ordered()
            ->get(['board_type_key', 'board_style_key', 'default_finish_key', 'pricing_data']);

        $boardTypes = [];

        foreach ($templates as $template) {
            $boardTypeKey = (string) $template->board_type_key;
            $styleKey = $this->canonicalStyleKey((string) $template->board_style_key);

            if ($boardTypeKey === '' || $styleKey === '') {
                continue;
            }

            if (! isset($boardTypes[$boardTypeKey])) {
                $boardTypes[$boardTypeKey] = [
                    'key' => $boardTypeKey,
                    'label' => $this->boardTypeLabels[$boardTypeKey] ?? $this->humanize($boardTypeKey),
                    'styles' => [],
                    'finishes' => [],
                ];
            }

            $pricingData = $this->templatePricingData->normalize($template->pricing_data);
            $pricingForm = $this->templatePricingData->toFormData($pricingData);

            $boardTypes[$boardTypeKey]['styles'][$styleKey] = [
                'key' => $styleKey,
                'label' => $this->styleLabels[$styleKey] ?? $this->humanize($styleKey),
                'default_finish_key' => (string) ($template->default_finish_key ?? ''),
                'pricing_form_defaults' => $pricingForm,
            ];

            foreach (array_keys(is_array($pricingData['sizes_by_finish'] ?? null) ? $pricingData['sizes_by_finish'] : []) as $finishKey) {
                $boardTypes[$boardTypeKey]['finishes'][$finishKey] = [
                    'key' => (string) $finishKey,
                    'label' => $this->finishLabel((string) $finishKey, $pricingData),
                ];
            }

            if ($template->default_finish_key) {
                $finishKey = (string) $template->default_finish_key;
                $boardTypes[$boardTypeKey]['finishes'][$finishKey] = [
                    'key' => $finishKey,
                    'label' => $this->finishLabel($finishKey, $pricingData),
                ];
            }
        }

        return collect($boardTypes)
            ->map(function (array $boardType): array {
                $boardType['styles'] = array_values($boardType['styles']);
                $boardType['finishes'] = array_values($boardType['finishes']);

                return $boardType;
            })
            ->values()
            ->all();
    }

    protected function finishLabel(string $finishKey, array $pricingData): string
    {
        return (string) ($pricingData['finishes'][$finishKey]['name'] ?? $this->finishLabels[$finishKey] ?? $this->humanize($finishKey));
    }

    protected function humanize(string $value): string
    {
        return str($value)
            ->replace(['-', '_'], ' ')
            ->title()
            ->toString();
    }

    protected function canonicalStyleKey(string $value): string
    {
        $normalized = BoardProfileNormalizer::normalize($value);

        if (is_string($normalized) && $normalized !== '') {
            return $normalized;
        }

        return str($value)
            ->lower()
            ->replace(['_', ' '], '-')
            ->squish()
            ->toString();
    }
}
