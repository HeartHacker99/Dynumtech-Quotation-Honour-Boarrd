<?php

namespace App\Http\Requests;

use App\Models\DeliveryOption;
use Illuminate\Foundation\Http\FormRequest;

class StoreDeliveryOptionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('create', DeliveryOption::class);
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'distance_label' => ['nullable', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'price' => ['required', 'numeric', 'min:0'],
            'is_active' => ['nullable', 'boolean'],
        ];
    }
}
