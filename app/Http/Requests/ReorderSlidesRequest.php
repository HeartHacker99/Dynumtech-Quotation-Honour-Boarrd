<?php

namespace App\Http\Requests;

use App\Models\Slide;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class ReorderSlidesRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('viewAny', Slide::class);
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'slide_ids' => ['required', 'array', 'min:1'],
            'slide_ids.*' => ['integer', 'distinct'],
        ];
    }
}
