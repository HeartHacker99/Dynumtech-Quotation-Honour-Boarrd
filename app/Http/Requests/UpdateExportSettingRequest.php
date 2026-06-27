<?php

namespace App\Http\Requests;

use App\Models\ExportSetting;
use Illuminate\Foundation\Http\FormRequest;

class UpdateExportSettingRequest extends FormRequest
{
    public function authorize(): bool
    {
        $exportSetting = ExportSetting::current();

        return $this->user()->can('update', $exportSetting);
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'remove_quote_logo' => $this->boolean('remove_quote_logo'),
            'watermark_enabled' => $this->boolean('watermark_enabled'),
            'watermark_text_enabled' => $this->boolean('watermark_text_enabled'),
            'watermark_logo_enabled' => $this->boolean('watermark_logo_enabled'),
            'watermark_include_in_editor' => $this->boolean('watermark_include_in_editor'),
            'watermark_include_in_exports' => $this->boolean('watermark_include_in_exports'),
        ]);
    }

    public function rules(): array
    {
        return [
            'quote_title' => ['required', 'string', 'max:255'],
            'quote_subtitle' => ['nullable', 'string', 'max:255'],
            'pdf_title' => ['required', 'string', 'max:255'],
            'pdf_subtitle' => ['nullable', 'string', 'max:255'],
            'quote_footer' => ['nullable', 'string'],
            'quote_logo' => ['nullable', 'image', 'max:2048'],
            'remove_quote_logo' => ['nullable', 'boolean'],
            'watermark_enabled' => ['nullable', 'boolean'],
            'watermark_text_enabled' => ['nullable', 'boolean'],
            'watermark_logo_enabled' => ['nullable', 'boolean'],
            'watermark_text' => ['required', 'string', 'max:255'],
            'watermark_rows' => ['required', 'integer', 'min:1', 'max:8'],
            'watermark_columns' => ['required', 'integer', 'min:1', 'max:8'],
            'watermark_opacity' => ['required', 'integer', 'min:0', 'max:100'],
            'watermark_rotation' => ['required', 'integer', 'min:-90', 'max:90'],
            'watermark_font_size' => ['required', 'integer', 'min:12', 'max:160'],
            'watermark_include_in_editor' => ['nullable', 'boolean'],
            'watermark_include_in_exports' => ['nullable', 'boolean'],
            'mid_oak_finish_price' => ['required', 'numeric', 'min:0'],
            'dark_oak_finish_price' => ['required', 'numeric', 'min:0'],
            'pinstripe_vinyl_border_price' => ['required', 'numeric', 'min:0'],
            'vinyl_dividing_line_price' => ['required', 'numeric', 'min:0'],
            'full_colour_printed_logo_laminated_price' => ['required', 'numeric', 'min:0'],
            'single_colour_vinyl_logo_price' => ['required', 'numeric', 'min:0'],
            'polished_brass_fixings_price' => ['required', 'numeric', 'min:0'],
            'additional_entries_price' => ['required', 'numeric', 'min:0'],
            'bespoke_artwork_price' => ['required', 'numeric', 'min:0'],
            'extra_artwork_hour_price' => ['required', 'numeric', 'min:0'],
        ];
    }
}
