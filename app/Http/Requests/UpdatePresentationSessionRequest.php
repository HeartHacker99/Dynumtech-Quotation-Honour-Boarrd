<?php

namespace App\Http\Requests;

use App\Models\Slide;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdatePresentationSessionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'project_key' => ['nullable', 'string', 'max:100'],
            'active_slide_id' => [
                'nullable',
                'integer',
                Rule::exists(Slide::class, 'id'),
            ],
            'selected_view' => ['nullable', Rule::in(['modern', 'traditional'])],
        ];
    }
}
