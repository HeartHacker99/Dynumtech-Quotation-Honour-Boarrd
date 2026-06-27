<?php

namespace App\Services\AI\Editor;

use App\Models\DeliveryOption;
use App\Models\ExportSetting;
use App\Models\Template;
use App\Models\User;

class TemplateAiContextBuilder
{
    public function __construct(
        protected EditorSnapshotSanitizer $snapshotSanitizer,
        protected AiCapabilityManifestBuilder $manifestBuilder,
    ) {}

    /**
     * @param  array<string, mixed>  $snapshot
     * @return array<string, mixed>
     */
    public function build(?User $user, array $snapshot): array
    {
        $sanitizedSnapshot = $this->snapshotSanitizer->sanitize($snapshot);
        $visibleTemplatesQuery = Template::query()
            ->whereNotNull('board_type_key')
            ->whereNotNull('board_style_key');

        if ($user) {
            $visibleTemplatesQuery->visibleTo($user);
        } else {
            $visibleTemplatesQuery->where('is_global', true);
        }

        $visibleTemplates = $visibleTemplatesQuery->get([
            'id',
            'board_type_key',
            'board_style_key',
            'default_finish_key',
            'pricing_data',
        ]);

        $settings = ExportSetting::current();
        $extras = $settings->optionalExtraPricingForEditor();
        $deliveryOptions = DeliveryOption::query()
            ->ordered()
            ->where('is_active', true)
            ->get(['id', 'name', 'description', 'distance_label'])
            ->map(fn (DeliveryOption $option): array => [
                'id' => $option->id,
                'name' => $option->name,
                'description' => $option->description,
                'distance_label' => $option->distance_label,
            ])
            ->values()
            ->all();

        $boardTypes = [];
        $styles = [];
        $finishes = [];
        $sizes = [];

        foreach ($visibleTemplates as $template) {
            $boardTypeKey = (string) $template->board_type_key;
            $styleKey = (string) $template->board_style_key;
            $pricingData = $settings->applyOptionalExtraPricingToPricingData(
                is_array($template->pricing_data) ? $template->pricing_data : [],
            );

            if ($boardTypeKey !== '') {
                $boardTypes[$boardTypeKey] = $boardTypeKey;
            }

            if ($styleKey !== '') {
                $styles[$styleKey] = $styleKey;
            }

            $sizesByFinish = is_array($pricingData['sizes_by_finish'] ?? null)
                ? $pricingData['sizes_by_finish']
                : [];

            foreach (array_keys($sizesByFinish) as $finishKey) {
                $finishKey = (string) $finishKey;

                if ($finishKey !== '') {
                    $finishes[$finishKey] = $finishKey;
                }

                foreach (array_keys(is_array($sizesByFinish[$finishKey] ?? null) ? $sizesByFinish[$finishKey] : []) as $sizeKey) {
                    $sizes[(string) $sizeKey] = (string) $sizeKey;
                }
            }

            if ($template->default_finish_key) {
                $finishes[(string) $template->default_finish_key] = (string) $template->default_finish_key;
            }

            foreach (array_keys(is_array($pricingData['sizes'] ?? null) ? $pricingData['sizes'] : []) as $sizeKey) {
                $sizes[(string) $sizeKey] = (string) $sizeKey;
            }
        }

        foreach ($sanitizedSnapshot['available_finishes'] ?? [] as $finishKey) {
            $finishKey = (string) $finishKey;

            if ($finishKey !== '') {
                $finishes[$finishKey] = $finishKey;
            }
        }

        $context = [
            'current_state' => [
                'is_authenticated' => $user !== null,
                'mode' => $sanitizedSnapshot['mode'],
                'board_type_key' => $sanitizedSnapshot['board_type_key'],
                'board_style_key' => $sanitizedSnapshot['board_style_key'],
                'finish_key' => $sanitizedSnapshot['finish_key'],
                'size_key' => $sanitizedSnapshot['size_key'],
                'delivery_option_id' => $sanitizedSnapshot['delivery_option_id'],
                'extras' => $sanitizedSnapshot['extras'],
                'has_logo' => $sanitizedSnapshot['has_logo'],
                'selected_object' => $sanitizedSnapshot['selected_object'],
                'semantic_objects' => $sanitizedSnapshot['semantic_objects'] ?? [],
                'object_index_summary' => $sanitizedSnapshot['object_index_summary'] ?? [],
                'text_objects' => $sanitizedSnapshot['text_objects'],
                'shape_objects' => $sanitizedSnapshot['shape_objects'] ?? [],
            ],
            'allowed_values' => [
                'board_types' => array_values($boardTypes),
                'styles' => array_values($styles),
                'finishes' => array_values($finishes),
                'sizes' => array_values($sizes),
                'extras' => array_values(array_unique(array_keys($extras))),
                'delivery_options' => $deliveryOptions,
                'targets' => $sanitizedSnapshot['available_targets'],
            ],
            'business_constraints' => [
                'Use only supported honour-board configuration values already available in the app.',
                'Do not return HTML, JavaScript, file paths, raw Fabric JSON, or database instructions.',
                'Prefer updating existing text targets when a matching target already exists.',
                'Treat shared images and logos as existing editor assets, not new uploads.',
                'Use selected object context when the prompt clearly refers to this/selected/current content.',
            ],
        ];

        $context['capability_manifest'] = $this->manifestBuilder->build($context);

        return $context;
    }
}
