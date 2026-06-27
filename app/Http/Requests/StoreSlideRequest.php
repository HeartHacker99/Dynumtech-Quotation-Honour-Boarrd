<?php

namespace App\Http\Requests;

use App\Models\Slide;
use App\Models\Template;
use App\Models\User;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreSlideRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('create', Slide::class);
    }

    protected function prepareForValidation(): void
    {
        if (! $this->user()->is_super_admin) {
            $this->merge([
                'user_id' => $this->user()->id,
            ]);
        }

        $this->merge([
            'remove_preview_image' => $this->boolean('remove_preview_image'),
        ]);
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'user_id' => ['required', 'integer', Rule::exists(User::class, 'id')],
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
            'name' => ['required', 'string', 'max:255'],
            'duration' => ['required', 'integer', 'min:1', 'max:3600'],
            'slide_payload' => ['nullable', 'json'],
            'preview_image' => ['nullable', 'image', 'max:4096'],
            'remove_preview_image' => ['nullable', 'boolean'],
        ];
    }
}
