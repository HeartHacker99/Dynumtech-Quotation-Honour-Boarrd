<?php

namespace App\Http\Requests;

use App\Models\Category;
use App\Models\Template;
use App\Support\Templates\ProductTemplateSchemaValidator;
use App\Support\Templates\TemplateCategorySchema;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class UpdateTemplateRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('update', $this->route('template'));
    }

    protected function prepareForValidation(): void
    {
        $template = $this->existingTemplate();
        $categoryWasProvided = $this->has('category_id');
        $categoryData = $this->input('category_data');

        if (is_string($categoryData)) {
            $decoded = json_decode($categoryData, true);
            $categoryData = is_array($decoded) ? $decoded : null;
        }

        $templatePayload = $this->input('template_payload');
        if (is_array($templatePayload)) {
            $templatePayload = json_encode($templatePayload);
        }

        $resolvedCategoryId = $this->input('category_id') ?: $template?->category_id ?: Category::query()
            ->where('slug', TemplateCategorySchema::DEFAULT_CATEGORY_SLUG)
            ->value('id');
        $templateSchema = $this->normalizeJsonArrayField('template_schema');
        $editableZones = $this->normalizeJsonArrayField('editable_zones');
        $productOptions = $this->normalizeJsonArrayField('product_options');

        if ($this->shouldPreserveStructuredTemplateSchema($template)) {
            if (! is_array($templateSchema) && is_array($template?->template_schema)) {
                $templateSchema = $template->template_schema;
            }

            if (! is_array($editableZones) && is_array($template?->editable_zones)) {
                $editableZones = $template->editable_zones;
            }

            if (! is_array($productOptions) && is_array($template?->product_options)) {
                $productOptions = $template->product_options;
            }
        }

        $this->merge([
            'category_id' => $resolvedCategoryId,
            'category_id_was_provided' => $categoryWasProvided,
            'category_data' => $categoryData,
            'template_payload' => $templatePayload,
            'remove_thumbnail' => $this->boolean('remove_thumbnail'),
            'price_on_application' => $this->boolean('price_on_application'),
            'is_active' => $this->boolean('is_active', true),
            'editable_zones' => $editableZones,
            'template_schema' => $templateSchema,
            'product_options' => $productOptions,
            'pricing_data' => $this->normalizeJsonArrayField('pricing_data'),
        ]);
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $schema = app(TemplateCategorySchema::class);
        $categorySlug = $schema->resolveCategorySlug($this->integer('category_id'));
        $isPlaqueTemplate = $this->isPlaqueTemplate();
        $isHonourBoard = $categorySlug === TemplateCategorySchema::DEFAULT_CATEGORY_SLUG
            && ! $isPlaqueTemplate;
        $categoryWasProvided = $this->boolean('category_id_was_provided');

        $baseRules = [
            'name' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'category_id' => ['required', 'integer', 'exists:categories,id'],
            'price' => ['nullable', 'numeric', 'min:0'],
            'price_on_application' => ['nullable', 'boolean'],
            'template_payload' => ['nullable', 'json'],
            'pricing_data' => ['nullable', 'array'],
            'thumbnail' => ['nullable', 'image', 'max:2048'],
            'remove_thumbnail' => ['nullable', 'boolean'],
            'category_data' => ['nullable', 'array'],
            'template_type' => ['nullable', Rule::in(Template::TEMPLATE_TYPES)],
            'editor_mode' => ['nullable', Rule::in(Template::EDITOR_MODES)],
            'visibility' => ['nullable', Rule::in(Template::VISIBILITY_OPTIONS)],
            'readiness_status' => ['nullable', Rule::in(Template::READINESS_STATUSES)],
            'is_active' => ['nullable', 'boolean'],
            'editable_zones' => ['nullable', 'array'],
            'template_schema' => ['nullable', 'array'],
            'product_options' => ['nullable', 'array'],
        ];

        if ($isHonourBoard) {
            return array_merge($baseRules, [
                'board_type_key' => [$categoryWasProvided ? 'required' : 'nullable', 'string', 'max:255'],
                'board_style_key' => [$categoryWasProvided ? 'required' : 'nullable', 'string', 'max:255'],
                'board_size_key' => ['nullable', 'string', 'max:255'],
                'default_finish_key' => [$categoryWasProvided ? 'required' : 'nullable', 'string', 'max:255'],
                'width_mm' => [$categoryWasProvided ? 'required' : 'nullable', 'integer', 'min:1'],
                'height_mm' => [$categoryWasProvided ? 'required' : 'nullable', 'integer', 'min:1'],
                'variant_size_key' => ['nullable', 'string', 'max:255'],
                'variant_size_label' => ['nullable', 'string', 'max:255'],
            ]);
        }

        return [
            ...$baseRules,
            'board_type_key' => ['nullable', 'string', 'max:255'],
            'board_style_key' => ['nullable', 'string', 'max:255'],
            'board_size_key' => ['nullable', 'string', 'max:255'],
            'default_finish_key' => ['nullable', 'string', 'max:255'],
            'width_mm' => ['nullable', 'integer', 'min:1'],
            'height_mm' => ['nullable', 'integer', 'min:1'],
            'variant_size_key' => ['nullable', 'string', 'max:255'],
            'variant_size_label' => ['nullable', 'string', 'max:255'],
            ...$this->categoryRules($categorySlug),
        ];
    }

    /**
     * @return array<string, array<int, string>>
     */
    protected function categoryRules(string $categorySlug): array
    {
        return match ($categorySlug) {
            'medals' => [
                'category_data.medal_type' => ['nullable', 'string', 'max:255'],
                'category_data.shape' => ['nullable', 'string', 'max:255'],
                'category_data.material' => ['nullable', 'string', 'max:255'],
                'category_data.finish' => ['nullable', 'string', 'max:255'],
                'category_data.ribbon_option' => ['nullable', 'string', 'max:255'],
                'category_data.engraving_option' => ['nullable', 'string', 'max:255'],
                'category_data.diameter_mm' => ['nullable', 'integer', 'min:1'],
            ],
            'awards' => [
                'category_data.award_type' => ['nullable', 'string', 'max:255'],
                'category_data.style' => ['nullable', 'string', 'max:255'],
                'category_data.material' => ['nullable', 'string', 'max:255'],
                'category_data.finish' => ['nullable', 'string', 'max:255'],
                'category_data.base_option' => ['nullable', 'string', 'max:255'],
                'category_data.engraving_option' => ['nullable', 'string', 'max:255'],
            ],
            'trophies' => [
                'category_data.trophy_type' => ['nullable', 'string', 'max:255'],
                'category_data.style' => ['nullable', 'string', 'max:255'],
                'category_data.material' => ['nullable', 'string', 'max:255'],
                'category_data.finish' => ['nullable', 'string', 'max:255'],
                'category_data.base_option' => ['nullable', 'string', 'max:255'],
                'category_data.topper_option' => ['nullable', 'string', 'max:255'],
                'category_data.engraving_plate_option' => ['nullable', 'string', 'max:255'],
            ],
            default => [],
        };
    }

    protected function normalizeJsonArrayField(string $field): ?array
    {
        $value = $this->input($field);

        if (is_string($value)) {
            $decoded = json_decode($value, true);

            return is_array($decoded) ? $decoded : null;
        }

        return is_array($value) ? $value : null;
    }

    protected function existingTemplate(): ?Template
    {
        $template = $this->route('template');

        if ($template instanceof Template) {
            return $template;
        }

        if (is_numeric($template)) {
            return Template::query()->find((int) $template);
        }

        return null;
    }

    public function withValidator(Validator $validator): void
    {
        if (! $this->shouldValidateStructuredTemplate()) {
            return;
        }

        [$templateSchema, $editableZones] = $this->resolveStructuredTemplateValidationPayload();

        $validator->after(function (Validator $validator) use ($templateSchema, $editableZones): void {
            $templateSchemaValidator = app(ProductTemplateSchemaValidator::class);
            $errors = $this->isMedalTemplate()
                ? $templateSchemaValidator->validateMedal($templateSchema, $editableZones)
                : $templateSchemaValidator->validatePlaque($templateSchema, $editableZones);

            foreach ($errors as $field => $message) {
                $validator->errors()->add($field, $message);
            }
        });
    }

    protected function isPlaqueTemplate(): bool
    {
        $template = $this->existingTemplate();

        if ($template?->template_type === 'plaque' || $template?->usesEditorMode('flat_award_editor')) {
            return true;
        }

        $categorySlug = app(TemplateCategorySchema::class)->resolveCategorySlug($this->integer('category_id'));

        return $categorySlug === 'plaque'
            || $this->input('template_type') === 'plaque';
    }

    protected function isMedalTemplate(): bool
    {
        $template = $this->existingTemplate();

        if ($template?->template_type === 'medal' || $template?->usesEditorMode('medal_editor')) {
            return true;
        }

        $categorySlug = app(TemplateCategorySchema::class)->resolveCategorySlug($this->integer('category_id'));

        return $categorySlug === 'medals'
            || $this->input('template_type') === 'medal'
            || $this->input('editor_mode') === 'medal_editor';
    }

    protected function shouldPreserveStructuredTemplateSchema(?Template $template): bool
    {
        return in_array((string) $template?->template_type, [
            'plaque', 'medal', 'trophy', 'corporate_award', 'award',
        ], true);
    }

    protected function shouldValidateStructuredTemplate(): bool
    {
        return $this->isPlaqueTemplate() || $this->isMedalTemplate();
    }

    /**
     * @return array{0: array<string, mixed>|null, 1: array<int, mixed>|null}
     */
    protected function resolveStructuredTemplateValidationPayload(): array
    {
        $template = $this->existingTemplate();
        $templateSchema = $this->normalizeJsonArrayField('template_schema');
        $editableZones = $this->normalizeJsonArrayField('editable_zones');

        if ($template && $this->shouldPreserveStructuredTemplateSchema($template)) {
            $templateSchema ??= is_array($template->template_schema) ? $template->template_schema : null;
            $editableZones ??= is_array($template->editable_zones) ? $template->editable_zones : null;
        }

        return [$templateSchema, $editableZones];
    }
}
