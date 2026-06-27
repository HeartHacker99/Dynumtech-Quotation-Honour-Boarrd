<?php

namespace App\Http\Requests;

use App\Models\DeliveryOption;
use Illuminate\Foundation\Http\FormRequest;

class UpdateDeliveryOptionRequest extends FormRequest
{
    public function authorize(): bool
    {
        $deliveryOption = $this->route('delivery_option');

        return $deliveryOption instanceof DeliveryOption
            && $this->user()->can('update', $deliveryOption);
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
