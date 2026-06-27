<?php

namespace App\Http\Requests;

use App\Models\Template;
use Illuminate\Foundation\Http\FormRequest;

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
        $merge = [];

        if (is_array($this->input('template_payload'))) {
            $merge['template_payload'] = json_encode($this->input('template_payload'));
        }

        if (is_array($this->input('pricing_data'))) {
            $merge['pricing_data'] = $this->input('pricing_data');
        }

        $this->merge($merge);
    }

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
            'thumbnail_data' => ['nullable', 'string'],
        ];
    }
}
