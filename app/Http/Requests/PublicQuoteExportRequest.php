<?php

namespace App\Http\Requests;

use App\Models\DeliveryOption;
use App\Models\Template;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class PublicQuoteExportRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'extras' => is_array($this->input('extras')) ? $this->input('extras') : json_decode((string) $this->input('extras', '{}'), true),
            'quote_payload' => is_array($this->input('quote_payload')) ? $this->input('quote_payload') : json_decode((string) $this->input('quote_payload', '{}'), true),
        ]);
    }

    public function rules(): array
    {
        return [
            'template_id' => ['nullable', Rule::exists(Template::class, 'id')],
            'delivery_option_id' => ['nullable', Rule::exists(DeliveryOption::class, 'id')],
            'customer_name' => ['required', 'string', 'max:255'],
            'customer_email' => ['required', 'email', 'max:255'],
            'organization_name' => ['nullable', 'string', 'max:255'],
            'delivery_address' => ['nullable', 'required_with:delivery_option_id', 'string'],
            'board_type_key' => [Rule::requiredIf($this->isHonourBoardExport()), 'nullable', 'string', 'max:255'],
            'board_style_key' => [Rule::requiredIf($this->isHonourBoardExport()), 'nullable', 'string', 'max:255'],
            'finish_key' => ['nullable', 'string', 'max:255'],
            'size_key' => [Rule::requiredIf($this->isHonourBoardExport()), 'nullable', 'string', 'max:255'],
            'extras' => ['nullable', 'array'],
            'quote_payload' => ['nullable', 'array'],
            'preview_image_data' => ['nullable', 'required_without:preview_image_file', 'string'],
            'preview_image_file' => ['nullable', 'required_without:preview_image_data', 'file', 'mimetypes:image/png,image/jpeg,image/webp', 'max:5120'],
            'pdf_file' => ['required', 'file', 'mimetypes:application/pdf', 'max:15360'],
        ];
    }

    public function messages(): array
    {
        return [
            'preview_image_file.max' => 'The quote preview image is too large. Please try exporting again with a smaller preview.',
            'pdf_file.max' => 'The generated PDF is too large to upload. Please reduce the artwork size and try again.',
        ];
    }

    protected function isHonourBoardExport(): bool
    {
        $templateId = $this->input('template_id');

        if (! $templateId) {
            return true;
        }

        $template = Template::query()->with('category')->find($templateId);

        return $template?->category?->slug === 'honour-boards';
    }
}
