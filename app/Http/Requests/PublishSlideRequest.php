<?php

namespace App\Http\Requests;

use App\Models\Slide;
use App\Models\Template;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class PublishSlideRequest extends FormRequest
{
    public function authorize(): bool
    {
        $slide = $this->route('slide');

        if ($slide instanceof Slide) {
            return $this->user()->can('update', $slide);
        }

        return $this->user()->can('create', Slide::class);
    }

    protected function prepareForValidation(): void
    {
        if (is_array($this->input('slide_payload'))) {
            $this->merge([
                'slide_payload' => json_encode($this->input('slide_payload')),
            ]);
        }

        if (is_array($this->input('quote_payload'))) {
            $this->merge([
                'quote_payload' => json_encode($this->input('quote_payload')),
            ]);
        }
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'template_id' => [
                'nullable',
                'integer',
                Rule::exists(Template::class, 'id')->where(function ($query): void {
                    if ($this->user()->is_super_admin) {
                        return;
                    }

                    $query->where(function ($builder): void {
                        $builder
                            ->where('is_global', true)
                            ->orWhere('user_id', $this->user()->id);
                    });
                }),
            ],
            'duration' => ['nullable', 'integer', 'min:1', 'max:3600'],
            'slide_payload' => ['required', 'json'],
            'quote_payload' => ['nullable', 'json'],
            'preview_image' => ['nullable', 'image', 'max:4096'],
            'preview_image_data' => ['nullable', 'string'],
        ];
    }
}
