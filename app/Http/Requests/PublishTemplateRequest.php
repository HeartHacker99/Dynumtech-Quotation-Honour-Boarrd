<?php

namespace App\Http\Requests;

use App\Models\Category;
use App\Models\Template;
use App\Support\Templates\ProductTemplateSchemaValidator;
use App\Support\Templates\TemplateCategorySchema;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class PublishTemplateRequest extends FormRequest
{
    public function authorize(): bool
    {
        $template = $this->route('template');

        if ($template instanceof Template) {
            return $this->user()->can('update', $template);
        }

        return $this->user()->can('create', Template::class);
    }

    protected function prepareForValidation(): void
    {
        $template = $this->existingTemplate();
        $merge = [];
        $categoryWasProvided = $this->has('category_id');
        $categoryData = $this->input('category_data');

        if (is_string($categoryData)) {
            $decoded = json_decode($categoryData, true);
            $categoryData = is_array($decoded) ? $decoded : null;
        }

        $merge['category_id'] = $this->input('category_id') ?: $template?->category_id ?: Category::query()
            ->where('slug', TemplateCategorySchema::DEFAULT_CATEGORY_SLUG)
            ->value('id');
        $merge['category_id_was_provided'] = $categoryWasProvided;
        $merge['category_data'] = $categoryData;

        if (is_array($this->input('template_payload'))) {
            $merge['template_payload'] = json_encode($this->input('template_payload'));
        }

        if (is_array($this->input('pricing_data'))) {
            $merge['pricing_data'] = $this->input('pricing_data');
        }

        $merge['is_active'] = $this->boolean('is_active', true);
        $merge['editable_zones'] = $this->normalizeJsonArrayField('editable_zones');
        $merge['template_schema'] = $this->normalizeJsonArrayField('template_schema');
        $merge['product_options'] = $this->normalizeJsonArrayField('product_options');
        $merge['category_data'] = $this->normalizeJsonArrayField('category_data');

        if ($this->isStructuredProductTemplate($template)) {
            if (! is_array($merge['template_schema']) && is_array($template?->template_schema)) {
                $merge['template_schema'] = $template->template_schema;
            }

            if (! is_array($merge['editable_zones']) && is_array($template?->editable_zones)) {
                $merge['editable_zones'] = $template->editable_zones;
            }

            if (! is_array($merge['product_options']) && is_array($template?->product_options)) {
                $merge['product_options'] = $template->product_options;
            }
        }

        $this->merge($merge);
    }

    public function rules(): array
    {
        $schema = app(TemplateCategorySchema::class);
        $categorySlug = $schema->resolveCategorySlug($this->integer('category_id'));
        $isHonourBoard = $categorySlug === TemplateCategorySchema::DEFAULT_CATEGORY_SLUG;
        $categoryWasProvided = $this->boolean('category_id_was_provided');

        $baseRules = [
            'name' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'category_id' => ['required', 'integer', 'exists:categories,id'],
            'price' => ['nullable', 'numeric', 'min:0'],
            'price_on_application' => ['nullable', 'boolean'],
            'template_payload' => ['required', 'json'],
            'pricing_data' => ['nullable', 'array'],
            'thumbnail_data' => ['nullable', 'string'],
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

    public function withValidator(Validator $validator): void
    {
        if (! $this->isStructuredProductTemplate($this->existingTemplate())) {
            return;
        }

        [$templateSchema, $editableZones] = $this->resolveStructuredValidationPayload();

        $validator->after(function (Validator $validator) use ($templateSchema, $editableZones): void {
            $template = $this->existingTemplate();
            $templateType = (string) ($this->input('template_type') ?: $template?->template_type ?: 'custom_product');
            $payload = $this->input('template_payload');
            $decodedPayload = is_string($payload) ? json_decode($payload, true) : $payload;
            $schemaValidator = app(ProductTemplateSchemaValidator::class);
            $visibility = (string) ($this->input('visibility') ?: $template?->visibility ?: 'admin_only');
            $readiness = (string) ($this->input('readiness_status') ?: $template?->readiness_status ?: 'prototype');

            $errors = $visibility === 'public' && $readiness === 'production_ready'
                ? $schemaValidator->validateProductionTemplate(
                    $templateType,
                    $templateSchema,
                    $editableZones,
                    is_array($decodedPayload) ? $decodedPayload : null,
                )
                : $schemaValidator->validateTemplateSchema(
                    str($templateType)->replace('_', ' ')->title()->toString(),
                    $templateSchema,
                    $editableZones,
                );

            foreach ($errors as $field => $message) {
                $validator->errors()->add($field, $message);
            }
        });
    }

    protected function isStructuredProductTemplate(?Template $template = null): bool
    {
        $categorySlug = app(TemplateCategorySchema::class)->resolveCategorySlug($this->integer('category_id'));

        return in_array($categorySlug, ['medals', 'plaque', 'trophies', 'awards'], true)
            || in_array((string) $this->input('template_type'), ['medal', 'plaque', 'trophy', 'corporate_award', 'award'], true)
            || in_array((string) $template?->template_type, ['medal', 'plaque', 'trophy', 'corporate_award', 'award'], true);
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

    /**
     * @return array{0: array<string, mixed>|null, 1: array<int, mixed>|null}
     */
    protected function resolveStructuredValidationPayload(): array
    {
        $template = $this->existingTemplate();
        $templateSchema = $this->normalizeJsonArrayField('template_schema');
        $editableZones = $this->normalizeJsonArrayField('editable_zones');

        if ($template && $this->isStructuredProductTemplate($template)) {
            $templateSchema ??= is_array($template->template_schema) ? $template->template_schema : null;
            $editableZones ??= is_array($template->editable_zones) ? $template->editable_zones : null;
        }

        return [$templateSchema, $editableZones];
    }
}
