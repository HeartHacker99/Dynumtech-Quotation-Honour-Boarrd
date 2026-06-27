<?php

namespace App\Http\Requests;

use App\Models\Template;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class StoreTemplateRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('create', Template::class);
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'remove_thumbnail' => $this->boolean('remove_thumbnail'),
            'pricing_form' => is_array($this->input('pricing_form')) ? $this->input('pricing_form') : null,
        ]);
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'board_type_key' => ['nullable', 'string', 'max:255'],
            'board_style_key' => ['nullable', 'string', 'max:255'],
            'board_size_key' => ['nullable', 'string', 'max:255'],
            'default_finish_key' => ['nullable', 'string', 'max:255'],
            'template_payload' => ['required', 'json'],
            'pricing_data' => ['nullable'],
            'pricing_form' => ['nullable', 'array'],
            'pricing_form.default_size' => ['nullable', 'string', 'max:255'],
            'pricing_form.sections' => ['nullable', 'array'],
            'pricing_form.sections.*.finish_key' => ['nullable', 'string', 'max:255'],
            'pricing_form.sections.*.sizes' => ['nullable', 'array'],
            'pricing_form.sections.*.sizes.*.key' => ['required_with:pricing_form.sections.*.sizes', 'string', 'max:255'],
            'pricing_form.sections.*.sizes.*.label' => ['required_with:pricing_form.sections.*.sizes', 'string', 'max:255'],
            'pricing_form.sections.*.sizes.*.price' => ['nullable', 'numeric', 'min:0'],
            'pricing_form.sections.*.sizes.*.is_poa' => ['nullable', 'boolean'],
            'thumbnail' => ['nullable', 'image', 'max:2048'],
            'remove_thumbnail' => ['nullable', 'boolean'],
        ];
    }
}
