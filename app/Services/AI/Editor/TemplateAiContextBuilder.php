<?php

namespace App\Services\AI\Editor;

use App\Models\DeliveryOption;
use App\Models\ExportSetting;
use App\Models\Template;
use App\Models\User;
use App\Support\Templates\TemplateCategorySchema;

class TemplateAiContextBuilder
{
    public function __construct(
        protected EditorSnapshotSanitizer $snapshotSanitizer,
        protected AiCapabilityManifestBuilder $manifestBuilder,
        protected TemplateCategorySchema $templateCategorySchema,
    ) {}

    /**
     * @param  array<string, mixed>  $snapshot
     * @return array<string, mixed>
     */
    public function build(?User $user, array $snapshot): array
    {
        $sanitizedSnapshot = $this->snapshotSanitizer->sanitize($snapshot);
        $selectedTemplateId = isset($snapshot['selected_template_id']) && is_numeric($snapshot['selected_template_id'])
            ? (int) $snapshot['selected_template_id']
            : ($sanitizedSnapshot['selected_template_id'] ?? null);
        $selectedTemplate = $selectedTemplateId
            ? Template::query()
                ->with('category:id,name,slug')
                ->when($user, fn ($query) => $query->visibleTo($user), fn ($query) => $query->where('is_global', true))
                ->find($selectedTemplateId)
            : null;
        $snapshotCategoryId = isset($snapshot['category_id']) && is_numeric($snapshot['category_id'])
            ? (int) $snapshot['category_id']
            : null;
        $snapshotCategorySlug = trim((string) ($snapshot['category_slug'] ?? ''));
        $snapshotCategoryName = trim((string) ($snapshot['category_name'] ?? ''));
        $categoryId = $snapshotCategoryId ?? $selectedTemplate?->category_id;
        $categorySlug = $snapshotCategorySlug !== ''
            ? $snapshotCategorySlug
            : ($selectedTemplate?->category?->slug ?? $this->templateCategorySchema->resolveCategorySlug($categoryId));
        $categoryName = $snapshotCategoryName !== ''
            ? $snapshotCategoryName
            : ($selectedTemplate?->category?->name ?? $this->templateCategorySchema->definitionForSlug($categorySlug)['name']);
        $isHonourBoardsCategory = $categorySlug === TemplateCategorySchema::DEFAULT_CATEGORY_SLUG;
        $categoryData = is_array($snapshot['category_data'] ?? null)
            ? $snapshot['category_data']
            : ($selectedTemplate?->category_data ?? []);
        $visibleTemplatesQuery = Template::query()
            ->with('category:id,name,slug')
            ->when($categorySlug !== '', fn ($query) => $query->forCategorySlug($categorySlug));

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
            'category_id',
            'category_data',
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
        $categoryFilters = [];

        foreach ($visibleTemplates as $template) {
            $boardTypeKey = (string) $template->board_type_key;
            $styleKey = (string) $template->board_style_key;
            $templateCategoryData = is_array($template->category_data) ? $template->category_data : [];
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

            foreach (($this->templateCategorySchema->definitionForSlug($categorySlug)['category_data_fields'] ?? []) as $fieldKey) {
                $value = $templateCategoryData[$fieldKey] ?? null;

                if (is_string($value) && trim($value) !== '' && ! in_array($fieldKey, ['generated_key', 'generated_label', 'price', 'price_on_application', 'width_mm', 'height_mm', 'diameter_mm'], true)) {
                    $categoryFilters[$fieldKey][trim($value)] = trim($value);
                }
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
                'category_id' => $categoryId,
                'category_slug' => $categorySlug,
                'category_name' => $categoryName,
                'category_data' => $categoryData,
                'board_type_key' => $isHonourBoardsCategory ? $sanitizedSnapshot['board_type_key'] : null,
                'board_style_key' => $isHonourBoardsCategory ? $sanitizedSnapshot['board_style_key'] : null,
                'finish_key' => $isHonourBoardsCategory ? $sanitizedSnapshot['finish_key'] : null,
                'size_key' => $isHonourBoardsCategory ? $sanitizedSnapshot['size_key'] : null,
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
                'category_filters' => array_map('array_values', $categoryFilters),
                'extras' => array_values(array_unique(array_keys($extras))),
                'delivery_options' => $deliveryOptions,
                'targets' => $sanitizedSnapshot['available_targets'],
            ],
            'selected_template' => $selectedTemplate ? [
                'id' => $selectedTemplate->id,
                'name' => $selectedTemplate->name,
                'description' => $selectedTemplate->description,
                'category_id' => $selectedTemplate->category_id,
                'category_slug' => $selectedTemplate->category?->slug,
                'category_name' => $selectedTemplate->category?->name,
                'category_data' => $selectedTemplate->category_data,
                'board_type_key' => $isHonourBoardsCategory ? $selectedTemplate->board_type_key : null,
                'board_style_key' => $isHonourBoardsCategory ? $selectedTemplate->board_style_key : null,
                'board_size_key' => $isHonourBoardsCategory ? $selectedTemplate->board_size_key : null,
                'default_finish_key' => $isHonourBoardsCategory ? $selectedTemplate->default_finish_key : null,
                'variant_size_key' => $selectedTemplate->variant_size_key,
                'variant_size_label' => $selectedTemplate->variant_size_label,
                'price' => $selectedTemplate->price !== null ? (float) $selectedTemplate->price : null,
                'price_on_application' => $selectedTemplate->price_on_application,
            ] : null,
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
