<?php

namespace App\Http\Requests;

use App\Models\DeliveryOption;
use App\Models\Quotation;
use App\Models\Template;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateQuotationRequest extends FormRequest
{
    public function authorize(): bool
    {
        $quotation = $this->route('quotation');

        return $quotation instanceof Quotation
            && $this->user()->can('update', $quotation);
    }

    public function rules(): array
    {
        return [
            'template_id' => ['nullable', Rule::exists(Template::class, 'id')],
            'delivery_option_id' => ['nullable', Rule::exists(DeliveryOption::class, 'id')],
            'customer_name' => ['required', 'string', 'max:255'],
            'customer_email' => ['nullable', 'email', 'max:255'],
            'customer_phone' => ['nullable', 'string', 'max:255'],
            'organization_name' => ['nullable', 'string', 'max:255'],
            'delivery_address' => ['nullable', 'required_with:delivery_option_id', 'string'],
            'status' => ['required', Rule::in(['draft', 'sent', 'approved'])],
            'board_type_key' => ['nullable', 'string', 'max:255'],
            'board_style_key' => ['nullable', 'string', 'max:255'],
            'finish_key' => ['nullable', 'string', 'max:255'],
            'size_key' => ['nullable', 'string', 'max:255'],
            'extras' => ['nullable', 'array'],
            'quote_payload' => ['nullable', 'array'],
        ];
    }
}
