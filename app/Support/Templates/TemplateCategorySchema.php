<?php

namespace App\Support\Templates;

use App\Models\Category;
use App\Models\Template;

class TemplateCategorySchema
{
    public const DEFAULT_CATEGORY_SLUG = 'honour-boards';

    /**
     * @return array<string, array<string, mixed>>
     */
    public function definitions(): array
    {
        return [
            'honour-boards' => [
                'slug' => 'honour-boards',
                'name' => 'Honour Boards',
                'setup_label' => 'Board setup',
                'description' => 'Preserve the existing honour board flow exactly as it is today.',
                'quote_builder' => [
                    'panel_label' => 'Board configuration',
                    'panel_copy' => 'Choose the board family, style, finish, and size before loading a template.',
                    'type_label' => 'Board type',
                    'style_label' => 'Board style',
                    'finish_label' => 'Finish',
                    'size_label' => 'Board size',
                    'load_button_label' => 'Load selected board style',
                    'template_label' => 'board style',
                    'required_message' => 'Select a board type and style first.',
                ],
                'fields' => [
                    ['key' => 'board_type_key', 'label' => 'Board family', 'input' => 'text', 'binding' => 'board_type_key'],
                    ['key' => 'board_style_key', 'label' => 'Board style', 'input' => 'text', 'binding' => 'board_style_key'],
                    ['key' => 'default_finish_key', 'label' => 'Finish', 'input' => 'text', 'binding' => 'default_finish_key'],
                    ['key' => 'width_mm', 'label' => 'Width', 'input' => 'number', 'binding' => 'width_mm'],
                    ['key' => 'height_mm', 'label' => 'Height', 'input' => 'number', 'binding' => 'height_mm'],
                    ['key' => 'generated_size_key', 'label' => 'Generated key', 'input' => 'readonly', 'binding' => 'variant_size_key'],
                    ['key' => 'generated_size_label', 'label' => 'Generated label', 'input' => 'readonly', 'binding' => 'variant_size_label'],
                    ['key' => 'price', 'label' => 'Price', 'input' => 'number', 'binding' => 'price'],
                    ['key' => 'price_on_application', 'label' => 'POA', 'input' => 'boolean', 'binding' => 'price_on_application'],
                ],
                'required_fields' => ['board_type_key', 'board_style_key', 'default_finish_key'],
                'category_data_fields' => [
                    'board_family',
                    'board_style',
                    'finish',
                    'width_mm',
                    'height_mm',
                    'generated_key',
                    'generated_label',
                    'price',
                    'price_on_application',
                ],
            ],
            'medals' => [
                'slug' => 'medals',
                'name' => 'Medals',
                'setup_label' => 'Medal setup',
                'description' => 'Configure medal-specific attributes and keep board-only fields hidden.',
                'quote_builder' => [
                    'panel_label' => 'Medal configuration',
                    'panel_copy' => 'Choose the medal type, shape, finish, and size before loading a template.',
                    'type_label' => 'Medal type',
                    'style_label' => 'Shape',
                    'finish_label' => 'Finish',
                    'size_label' => 'Medal size',
                    'load_button_label' => 'Load selected medal',
                    'template_label' => 'medal',
                    'required_message' => 'Select a medal type and shape first.',
                ],
                'fields' => [
                    ['key' => 'medal_type', 'label' => 'Medal type', 'input' => 'text', 'binding' => 'category_data.medal_type'],
                    ['key' => 'shape', 'label' => 'Shape', 'input' => 'text', 'binding' => 'category_data.shape'],
                    ['key' => 'material', 'label' => 'Material', 'input' => 'text', 'binding' => 'category_data.material'],
                    ['key' => 'finish', 'label' => 'Finish', 'input' => 'text', 'binding' => 'category_data.finish'],
                    ['key' => 'ribbon_option', 'label' => 'Ribbon option', 'input' => 'text', 'binding' => 'category_data.ribbon_option'],
                    ['key' => 'engraving_option', 'label' => 'Engraving option', 'input' => 'text', 'binding' => 'category_data.engraving_option'],
                    ['key' => 'diameter_mm', 'label' => 'Diameter', 'input' => 'number', 'binding' => 'category_data.diameter_mm'],
                    ['key' => 'width_mm', 'label' => 'Width', 'input' => 'number', 'binding' => 'width_mm'],
                    ['key' => 'height_mm', 'label' => 'Height', 'input' => 'number', 'binding' => 'height_mm'],
                    ['key' => 'generated_size_key', 'label' => 'Generated key', 'input' => 'readonly', 'binding' => 'variant_size_key'],
                    ['key' => 'generated_size_label', 'label' => 'Generated label', 'input' => 'readonly', 'binding' => 'variant_size_label'],
                    ['key' => 'price', 'label' => 'Price', 'input' => 'number', 'binding' => 'price'],
                    ['key' => 'price_on_application', 'label' => 'POA', 'input' => 'boolean', 'binding' => 'price_on_application'],
                ],
                'required_fields' => ['category_data.medal_type', 'category_data.shape', 'category_data.material', 'category_data.finish'],
                'category_data_fields' => [
                    'medal_type',
                    'shape',
                    'material',
                    'finish',
                    'ribbon_option',
                    'engraving_option',
                    'diameter_mm',
                    'width_mm',
                    'height_mm',
                    'generated_key',
                    'generated_label',
                    'price',
                    'price_on_application',
                ],
            ],
            'awards' => [
                'slug' => 'awards',
                'name' => 'Awards',
                'setup_label' => 'Award setup',
                'description' => 'Configure award-specific attributes and keep board-only fields hidden.',
                'quote_builder' => [
                    'panel_label' => 'Award configuration',
                    'panel_copy' => 'Choose the award type, style, finish, and size before loading a template.',
                    'type_label' => 'Award type',
                    'style_label' => 'Style',
                    'finish_label' => 'Finish',
                    'size_label' => 'Award size',
                    'load_button_label' => 'Load selected award',
                    'template_label' => 'award',
                    'required_message' => 'Select an award type and style first.',
                ],
                'fields' => [
                    ['key' => 'award_type', 'label' => 'Award type', 'input' => 'text', 'binding' => 'category_data.award_type'],
                    ['key' => 'style', 'label' => 'Style', 'input' => 'text', 'binding' => 'category_data.style'],
                    ['key' => 'material', 'label' => 'Material', 'input' => 'text', 'binding' => 'category_data.material'],
                    ['key' => 'finish', 'label' => 'Finish', 'input' => 'text', 'binding' => 'category_data.finish'],
                    ['key' => 'base_option', 'label' => 'Base option', 'input' => 'text', 'binding' => 'category_data.base_option'],
                    ['key' => 'engraving_option', 'label' => 'Engraving option', 'input' => 'text', 'binding' => 'category_data.engraving_option'],
                    ['key' => 'width_mm', 'label' => 'Width', 'input' => 'number', 'binding' => 'width_mm'],
                    ['key' => 'height_mm', 'label' => 'Height', 'input' => 'number', 'binding' => 'height_mm'],
                    ['key' => 'generated_size_key', 'label' => 'Generated key', 'input' => 'readonly', 'binding' => 'variant_size_key'],
                    ['key' => 'generated_size_label', 'label' => 'Generated label', 'input' => 'readonly', 'binding' => 'variant_size_label'],
                    ['key' => 'price', 'label' => 'Price', 'input' => 'number', 'binding' => 'price'],
                    ['key' => 'price_on_application', 'label' => 'POA', 'input' => 'boolean', 'binding' => 'price_on_application'],
                ],
                'required_fields' => ['category_data.award_type', 'category_data.style', 'category_data.material', 'category_data.finish'],
                'category_data_fields' => [
                    'award_type',
                    'style',
                    'material',
                    'finish',
                    'base_option',
                    'engraving_option',
                    'width_mm',
                    'height_mm',
                    'generated_key',
                    'generated_label',
                    'price',
                    'price_on_application',
                ],
            ],
            'plaque' => [
                'slug' => 'plaque',
                'name' => 'Plaques',
                'setup_label' => 'Plaque setup',
                'description' => 'Configure plaque-specific attributes and keep board-only fields hidden.',
                'quote_builder' => [
                    'panel_label' => 'Plaque configuration',
                    'panel_copy' => 'Choose a plaque template before loading it into the editor.',
                    'type_label' => 'Plaque type',
                    'style_label' => 'Style',
                    'finish_label' => 'Finish',
                    'size_label' => 'Plaque size',
                    'load_button_label' => 'Load selected plaque',
                    'template_label' => 'plaque',
                    'required_message' => 'Select a plaque template first.',
                ],
                'fields' => [
                    ['key' => 'plaque_type', 'label' => 'Plaque type', 'input' => 'text', 'binding' => 'category_data.plaque_type'],
                    ['key' => 'style', 'label' => 'Style', 'input' => 'text', 'binding' => 'category_data.style'],
                    ['key' => 'material', 'label' => 'Material', 'input' => 'text', 'binding' => 'category_data.material'],
                    ['key' => 'finish', 'label' => 'Finish', 'input' => 'text', 'binding' => 'category_data.finish'],
                    ['key' => 'base_finish', 'label' => 'Base finish', 'input' => 'text', 'binding' => 'category_data.base_finish'],
                    ['key' => 'engraving_option', 'label' => 'Engraving option', 'input' => 'text', 'binding' => 'category_data.engraving_option'],
                    ['key' => 'width_mm', 'label' => 'Width', 'input' => 'number', 'binding' => 'width_mm'],
                    ['key' => 'height_mm', 'label' => 'Height', 'input' => 'number', 'binding' => 'height_mm'],
                    ['key' => 'generated_size_key', 'label' => 'Generated key', 'input' => 'readonly', 'binding' => 'variant_size_key'],
                    ['key' => 'generated_size_label', 'label' => 'Generated label', 'input' => 'readonly', 'binding' => 'variant_size_label'],
                    ['key' => 'price', 'label' => 'Price', 'input' => 'number', 'binding' => 'price'],
                    ['key' => 'price_on_application', 'label' => 'POA', 'input' => 'boolean', 'binding' => 'price_on_application'],
                ],
                'required_fields' => ['category_data.plaque_type', 'category_data.style', 'category_data.material', 'category_data.finish'],
                'category_data_fields' => [
                    'plaque_type',
                    'style',
                    'material',
                    'finish',
                    'base_finish',
                    'engraving_option',
                    'width_mm',
                    'height_mm',
                    'generated_key',
                    'generated_label',
                    'price',
                    'price_on_application',
                ],
            ],
            'trophies' => [
                'slug' => 'trophies',
                'name' => 'Trophies',
                'setup_label' => 'Trophy setup',
                'description' => 'Configure trophy-specific attributes and keep board-only fields hidden.',
                'quote_builder' => [
                    'panel_label' => 'Trophy configuration',
                    'panel_copy' => 'Choose the trophy type, style, finish, and size before loading a template.',
                    'type_label' => 'Trophy type',
                    'style_label' => 'Style',
                    'finish_label' => 'Finish',
                    'size_label' => 'Trophy size',
                    'load_button_label' => 'Load selected trophy',
                    'template_label' => 'trophy',
                    'required_message' => 'Select a trophy type and style first.',
                ],
                'fields' => [
                    ['key' => 'trophy_type', 'label' => 'Trophy type', 'input' => 'text', 'binding' => 'category_data.trophy_type'],
                    ['key' => 'style', 'label' => 'Style', 'input' => 'text', 'binding' => 'category_data.style'],
                    ['key' => 'material', 'label' => 'Material', 'input' => 'text', 'binding' => 'category_data.material'],
                    ['key' => 'finish', 'label' => 'Finish', 'input' => 'text', 'binding' => 'category_data.finish'],
                    ['key' => 'base_option', 'label' => 'Base option', 'input' => 'text', 'binding' => 'category_data.base_option'],
                    ['key' => 'topper_option', 'label' => 'Topper / figure option', 'input' => 'text', 'binding' => 'category_data.topper_option'],
                    ['key' => 'engraving_plate_option', 'label' => 'Engraving plate option', 'input' => 'text', 'binding' => 'category_data.engraving_plate_option'],
                    ['key' => 'width_mm', 'label' => 'Width', 'input' => 'number', 'binding' => 'width_mm'],
                    ['key' => 'height_mm', 'label' => 'Height', 'input' => 'number', 'binding' => 'height_mm'],
                    ['key' => 'generated_size_key', 'label' => 'Generated key', 'input' => 'readonly', 'binding' => 'variant_size_key'],
                    ['key' => 'generated_size_label', 'label' => 'Generated label', 'input' => 'readonly', 'binding' => 'variant_size_label'],
                    ['key' => 'price', 'label' => 'Price', 'input' => 'number', 'binding' => 'price'],
                    ['key' => 'price_on_application', 'label' => 'POA', 'input' => 'boolean', 'binding' => 'price_on_application'],
                ],
                'required_fields' => ['category_data.trophy_type', 'category_data.style', 'category_data.material', 'category_data.finish'],
                'category_data_fields' => [
                    'trophy_type',
                    'style',
                    'material',
                    'finish',
                    'base_option',
                    'topper_option',
                    'engraving_plate_option',
                    'width_mm',
                    'height_mm',
                    'generated_key',
                    'generated_label',
                    'price',
                    'price_on_application',
                ],
            ],
        ];
    }

    public function defaultCategorySlug(): string
    {
        return self::DEFAULT_CATEGORY_SLUG;
    }

    public function definitionForSlug(?string $slug): array
    {
        $definitions = $this->definitions();

        return $definitions[$slug ?: self::DEFAULT_CATEGORY_SLUG] ?? $definitions[self::DEFAULT_CATEGORY_SLUG];
    }

    public function definitionForCategoryId(?int $categoryId): array
    {
        return $this->definitionForSlug($this->resolveCategorySlug($categoryId));
    }

    public function quoteBuilderDefinitionForSlug(?string $slug): array
    {
        $definition = $this->definitionForSlug($slug);

        return $definition['quote_builder'] ?? $this->definitionForSlug(self::DEFAULT_CATEGORY_SLUG)['quote_builder'] ?? [];
    }

    public function quoteBuilderDefinitionForCategoryId(?int $categoryId): array
    {
        return $this->quoteBuilderDefinitionForSlug($this->resolveCategorySlug($categoryId));
    }

    public function resolveCategorySlug(?int $categoryId): string
    {
        return (string) (Category::query()->whereKey($categoryId)->value('slug') ?: self::DEFAULT_CATEGORY_SLUG);
    }

    /**
     * @param  array<string, mixed>  $attributes
     * @return array<string, mixed>
     */
    public function normalizeTemplateAttributes(array $attributes, ?Template $template = null): array
    {
        $categoryId = isset($attributes['category_id']) && is_numeric($attributes['category_id'])
            ? (int) $attributes['category_id']
            : $template?->category_id;
        $definition = $this->definitionForCategoryId($categoryId);
        $slug = $definition['slug'];
        $categoryData = $this->normalizeCategoryData($slug, $attributes, $template);
        $generatedKey = $this->buildGeneratedSizeKey(array_merge($categoryData, $attributes));
        $generatedLabel = $this->buildGeneratedSizeLabel(array_merge($categoryData, $attributes));
        $metadataShouldReset = ! $template?->exists
            || ($template?->exists && $template->category_id !== null && $categoryId !== null && (int) $template->category_id !== $categoryId);

        $attributes['category_data'] = $categoryData;

        if ($slug !== self::DEFAULT_CATEGORY_SLUG) {
            $attributes['board_type_key'] = null;
            $attributes['board_style_key'] = null;
            $attributes['board_size_key'] = null;
            $attributes['default_finish_key'] = null;
            $attributes['variant_size_key'] = $generatedKey;
            $attributes['variant_size_label'] = $generatedLabel;
        } else {
            $attributes['category_data'] = array_merge($categoryData, [
                'board_family' => $attributes['board_type_key'] ?? ($template?->board_type_key ?? null),
                'board_style' => $attributes['board_style_key'] ?? ($template?->board_style_key ?? null),
                'finish' => $attributes['default_finish_key'] ?? ($template?->default_finish_key ?? null),
                'width_mm' => $attributes['width_mm'] ?? ($template?->width_mm ?? null),
                'height_mm' => $attributes['height_mm'] ?? ($template?->height_mm ?? null),
                'generated_key' => $attributes['variant_size_key'] ?? ($template?->variant_size_key ?? null),
                'generated_label' => $attributes['variant_size_label'] ?? ($template?->variant_size_label ?? null),
                'price' => $attributes['price'] ?? ($template?->price ?? null),
                'price_on_application' => $attributes['price_on_application'] ?? ($template?->price_on_application ?? null),
            ]);
        }

        if ($metadataShouldReset) {
            $attributes = Template::mergeDefaultMetadata($attributes, $slug);
        }

        if ($this->isEmptyCategoryData($attributes['category_data'])) {
            $attributes['category_data'] = null;
        }

        return $attributes;
    }

    /**
     * @param  array<string, mixed>  $attributes
     * @return array<string, mixed>
     */
    public function normalizeCategoryData(string $slug, array $attributes, ?Template $template = null): array
    {
        $raw = is_array($attributes['category_data'] ?? null) ? $attributes['category_data'] : [];

        if ($slug === self::DEFAULT_CATEGORY_SLUG) {
            return array_filter([
                'board_family' => $raw['board_family'] ?? $attributes['board_type_key'] ?? $template?->board_type_key,
                'board_style' => $raw['board_style'] ?? $attributes['board_style_key'] ?? $template?->board_style_key,
                'finish' => $raw['finish'] ?? $attributes['default_finish_key'] ?? $template?->default_finish_key,
                'width_mm' => $raw['width_mm'] ?? $attributes['width_mm'] ?? $template?->width_mm,
                'height_mm' => $raw['height_mm'] ?? $attributes['height_mm'] ?? $template?->height_mm,
                'generated_key' => $raw['generated_key'] ?? $attributes['variant_size_key'] ?? $template?->variant_size_key,
                'generated_label' => $raw['generated_label'] ?? $attributes['variant_size_label'] ?? $template?->variant_size_label,
                'price' => $raw['price'] ?? $attributes['price'] ?? $template?->price,
                'price_on_application' => $raw['price_on_application'] ?? $attributes['price_on_application'] ?? $template?->price_on_application,
            ], static fn (mixed $value): bool => $value !== null && $value !== '');
        }

        $allowedKeys = $this->definitionForSlug($slug)['category_data_fields'] ?? [];
        $normalized = [];

        foreach ($allowedKeys as $key) {
            if (array_key_exists($key, $raw)) {
                $normalized[$key] = $raw[$key];
            }
        }

        foreach (['width_mm', 'height_mm', 'price', 'price_on_application'] as $key) {
            if (! array_key_exists($key, $normalized) && array_key_exists($key, $attributes)) {
                $normalized[$key] = $attributes[$key];
            }
        }

        $normalized['generated_key'] = $this->buildGeneratedSizeKey($normalized);
        $normalized['generated_label'] = $this->buildGeneratedSizeLabel($normalized);

        return array_filter($normalized, static fn (mixed $value): bool => $value !== null && $value !== '');
    }

    /**
     * @param  array<string, mixed>  $categoryData
     */
    public function buildGeneratedSizeKey(array $categoryData): ?string
    {
        $diameter = $this->intValue($categoryData['diameter_mm'] ?? null);

        if ($diameter) {
            return sprintf('diameter-%dmm', $diameter);
        }

        $width = $this->intValue($categoryData['width_mm'] ?? null);
        $height = $this->intValue($categoryData['height_mm'] ?? null);

        if ($width && $height) {
            return sprintf('%dx%d', $width, $height);
        }

        return null;
    }

    /**
     * @param  array<string, mixed>  $categoryData
     */
    public function buildGeneratedSizeLabel(array $categoryData): ?string
    {
        $diameter = $this->intValue($categoryData['diameter_mm'] ?? null);

        if ($diameter) {
            return sprintf('%dmm diameter', $diameter);
        }

        $width = $this->intValue($categoryData['width_mm'] ?? null);
        $height = $this->intValue($categoryData['height_mm'] ?? null);

        if ($width && $height) {
            return sprintf('%dmm × %dmm', $width, $height);
        }

        $diameter = $this->intValue($categoryData['diameter_mm'] ?? null);

        return $diameter ? sprintf('%dmm diameter', $diameter) : null;
    }

    public function isHonourBoardCategory(?int $categoryId): bool
    {
        return $this->resolveCategorySlug($categoryId) === self::DEFAULT_CATEGORY_SLUG;
    }

    /**
     * @param  array<string, mixed>|string|null  $categoryData
     */
    protected function isEmptyCategoryData(array|string|null $categoryData): bool
    {
        if (! is_array($categoryData)) {
            return true;
        }

        return count(array_filter(
            $categoryData,
            static fn (mixed $value): bool => $value !== null && $value !== '',
        )) === 0;
    }

    protected function intValue(mixed $value): ?int
    {
        return is_numeric($value) ? (int) $value : null;
    }
}
