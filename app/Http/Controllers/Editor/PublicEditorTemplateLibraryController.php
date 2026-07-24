<?php

namespace App\Http\Controllers\Editor;

use App\Http\Controllers\Controller;
use App\Models\ExportSetting;
use App\Models\Template;
use App\Support\Templates\TemplateCategorySchema;
use App\Support\Templates\ProductTemplateSchemaValidator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PublicEditorTemplateLibraryController extends Controller
{
    public function __construct(
        protected ProductTemplateSchemaValidator $productTemplateSchemaValidator,
    ) {}

    public function __invoke(Request $request): JsonResponse
    {
        $settings = ExportSetting::current();
        $boardTypeKey = trim((string) $request->query('board_type_key', ''));
        $boardStyleKey = trim((string) $request->query('board_style_key', ''));
        $boardSizeKey = trim((string) $request->query('board_size_key', ''));
        $finishKey = trim((string) $request->query('default_finish_key', ''));
        $requestedCategorySlug = trim((string) $request->query('category_slug', TemplateCategorySchema::DEFAULT_CATEGORY_SLUG));
        $schema = app(TemplateCategorySchema::class);
        $allowedCategorySlugs = array_keys($schema->definitions());
        $categorySlug = in_array($requestedCategorySlug, $allowedCategorySlugs, true)
            ? $requestedCategorySlug
            : TemplateCategorySchema::DEFAULT_CATEGORY_SLUG;
        $definition = $schema->definitionForSlug($categorySlug);

        $templates = Template::query()
            ->with('category:id,name,slug')
            ->publiclyVisible()
            ->where('is_global', true)
            ->forCategorySlug($categorySlug)
            ->when(
                $categorySlug === TemplateCategorySchema::DEFAULT_CATEGORY_SLUG,
                fn ($query) => $query->whereNotNull('board_type_key')->whereNotNull('board_style_key'),
            )
            ->when($categorySlug === TemplateCategorySchema::DEFAULT_CATEGORY_SLUG && $boardTypeKey !== '', fn ($query) => $query->where('board_type_key', $boardTypeKey))
            ->when($categorySlug === TemplateCategorySchema::DEFAULT_CATEGORY_SLUG && $boardStyleKey !== '', fn ($query) => $query->where('board_style_key', $boardStyleKey))
            ->when($categorySlug === TemplateCategorySchema::DEFAULT_CATEGORY_SLUG && $boardSizeKey !== '', function ($query) use ($boardSizeKey): void {
                $query->where(function ($builder) use ($boardSizeKey): void {
                    $builder
                        ->where('variant_size_key', $boardSizeKey)
                        ->orWhere('board_size_key', $boardSizeKey);
                });
            })
            ->when($categorySlug === TemplateCategorySchema::DEFAULT_CATEGORY_SLUG && $finishKey !== '', fn ($query) => $query->where('default_finish_key', $finishKey))
            ->ordered()
            ->get()
            ->filter(fn (Template $template): bool => $this->isRenderableTemplate($template, $categorySlug))
            ->values()
            ->map(fn (Template $template): array => [
                'id' => $template->id,
                'name' => $template->name,
                'description' => $template->description,
                'is_global' => $template->is_global,
                'category_id' => $template->category_id,
                'category_name' => $template->category?->name,
                'category_slug' => $template->category?->slug,
                'category' => $template->category?->slug,
                'template_payload' => $template->template_payload,
                'category_data' => $template->category_data,
                'board_type_key' => $template->board_type_key,
                'board_style_key' => $template->board_style_key,
                'board_size_key' => $template->board_size_key,
                'width_mm' => $template->width_mm,
                'height_mm' => $template->height_mm,
                'variant_size_key' => $template->variant_size_key,
                'variant_size_label' => $template->variant_size_label,
                'default_finish_key' => $template->default_finish_key,
                'template_type' => $template->template_type,
                'editor_mode' => $template->editor_mode,
                'visibility' => $template->visibility,
                'readiness_status' => $template->readiness_status,
                'is_active' => $template->is_active,
                'editable_zones' => $template->editable_zones,
                'template_schema' => $template->template_schema,
                'product_options' => $template->product_options,
                'price' => $template->price !== null ? (float) $template->price : null,
                'price_on_application' => $template->price_on_application,
                'pricing_data' => $settings->applyOptionalExtraPricingToPricingData(
                    is_array($template->pricing_data) ? $template->pricing_data : [],
                ),
                'thumbnail_path' => $template->thumbnail_path,
                'thumbnail_url' => $template->thumbnailUrl(),
                'order_column' => $template->order_column,
            ])
            ->all();
        $filters = $this->buildFilters($templates, $definition, $categorySlug);

        return response()->json([
            'data' => $templates,
            'filters' => $filters,
        ]);
    }

    protected function isRenderableTemplate(Template $template, string $categorySlug): bool
    {
        if ($categorySlug === TemplateCategorySchema::DEFAULT_CATEGORY_SLUG) {
            return true;
        }

        return $this->productTemplateSchemaValidator->validateProductionTemplate(
            (string) $template->template_type,
            $template->template_schema,
            $template->editable_zones,
            $template->template_payload,
        ) === [];
    }

    /**
     * @param  array<int, array<string, mixed>>  $templates
     * @param  array<string, mixed>  $definition
     * @return array<string, mixed>
     */
    protected function buildFilters(array $templates, array $definition, string $categorySlug): array
    {
        if ($categorySlug === TemplateCategorySchema::DEFAULT_CATEGORY_SLUG) {
            return [
                'category_slug' => $categorySlug,
                'board_types' => $this->collectValues($templates, 'board_type_key'),
                'board_styles' => $this->collectValues($templates, 'board_style_key'),
                'finishes' => $this->collectValues($templates, 'default_finish_key'),
                'sizes' => $this->collectValues($templates, 'variant_size_key', 'board_size_key'),
            ];
        }

        $categoryFilterKeys = array_values(array_filter(
            $definition['category_data_fields'] ?? [],
            static fn (string $key): bool => ! in_array($key, ['generated_key', 'generated_label', 'price', 'price_on_application', 'width_mm', 'height_mm', 'diameter_mm'], true),
        ));

        $filters = ['category_slug' => $categorySlug];

        foreach ($categoryFilterKeys as $key) {
            $filters[$key] = $this->collectCategoryValues($templates, $key);
        }

        return $filters;
    }

    /**
     * @param  array<int, array<string, mixed>>  $templates
     * @return array<int, array{value: string, label: string}>
     */
    protected function collectValues(array $templates, string ...$keys): array
    {
        $values = [];

        foreach ($templates as $template) {
            foreach ($keys as $key) {
                $value = trim((string) ($template[$key] ?? ''));

                if ($value !== '') {
                    $values[$value] = ['value' => $value, 'label' => $value];
                    break;
                }
            }
        }

        return array_values($values);
    }

    /**
     * @param  array<int, array<string, mixed>>  $templates
     * @return array<int, array{value: string, label: string}>
     */
    protected function collectCategoryValues(array $templates, string $key): array
    {
        $values = [];

        foreach ($templates as $template) {
            $categoryData = is_array($template['category_data'] ?? null) ? $template['category_data'] : [];
            $value = trim((string) ($categoryData[$key] ?? ''));

            if ($value !== '') {
                $values[$value] = ['value' => $value, 'label' => $value];
            }
        }

        return array_values($values);
    }
}
