<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class PlanTemplateAiRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'prompt' => ['required', 'string', 'min:3', 'max:2000'],
            'snapshot' => ['required', 'array'],
            'snapshot.mode' => ['nullable', 'string', 'max:50'],
            'snapshot.template_id' => ['nullable', 'integer'],
            'snapshot.board_type_key' => ['nullable', 'string', 'max:255'],
            'snapshot.board_style_key' => ['nullable', 'string', 'max:255'],
            'snapshot.finish_key' => ['nullable', 'string', 'max:255'],
            'snapshot.size_key' => ['nullable', 'string', 'max:255'],
            'snapshot.available_finishes' => ['nullable', 'array'],
            'snapshot.available_finishes.*' => ['string', 'max:255'],
            'snapshot.delivery_option_id' => ['nullable', 'integer'],
            'snapshot.has_logo' => ['nullable', 'boolean'],
            'snapshot.extras' => ['nullable', 'array'],
            'snapshot.text_objects' => ['nullable', 'array', 'max:50'],
            'snapshot.text_objects.*.target' => ['required_with:snapshot.text_objects', 'string', 'max:120'],
            'snapshot.text_objects.*.name' => ['nullable', 'string', 'max:120'],
            'snapshot.text_objects.*.editor_role' => ['nullable', 'string', 'max:120'],
            'snapshot.text_objects.*.text' => ['required_with:snapshot.text_objects', 'string', 'max:500'],
            'snapshot.text_objects.*.font_size' => ['nullable', 'numeric'],
            'snapshot.text_objects.*.font_weight' => ['nullable', 'string', 'max:20'],
            'snapshot.text_objects.*.text_align' => ['nullable', 'string', 'max:20'],
            'snapshot.text_objects.*.left' => ['nullable', 'numeric'],
            'snapshot.text_objects.*.top' => ['nullable', 'numeric'],
            'snapshot.semantic_objects' => ['nullable', 'array', 'max:50'],
            'snapshot.semantic_objects.*.aiTarget' => ['nullable', 'string', 'max:120'],
            'snapshot.semantic_objects.*.target' => ['nullable', 'string', 'max:120'],
            'snapshot.semantic_objects.*.name' => ['nullable', 'string', 'max:120'],
            'snapshot.semantic_objects.*.aiRole' => ['nullable', 'string', 'max:120'],
            'snapshot.semantic_objects.*.editorRole' => ['nullable', 'string', 'max:120'],
            'snapshot.semantic_objects.*.semanticType' => ['nullable', 'string', 'max:120'],
            'snapshot.semantic_objects.*.text' => ['nullable', 'string', 'max:500'],
            'snapshot.semantic_objects.*.rowIndex' => ['nullable', 'numeric'],
            'snapshot.semantic_objects.*.columnIndex' => ['nullable', 'numeric'],
            'snapshot.shape_objects' => ['nullable', 'array', 'max:50'],
            'snapshot.shape_objects.*.target' => ['nullable', 'string', 'max:120'],
            'snapshot.shape_objects.*.name' => ['nullable', 'string', 'max:120'],
            'snapshot.shape_objects.*.shape_type' => ['nullable', 'string', 'max:120'],
            'snapshot.selected_object' => ['nullable', 'array'],
            'snapshot.selected_object.aiTarget' => ['nullable', 'string', 'max:120'],
            'snapshot.selected_object.target' => ['nullable', 'string', 'max:120'],
            'snapshot.selected_object.name' => ['nullable', 'string', 'max:120'],
            'snapshot.selected_object.editorRole' => ['nullable', 'string', 'max:120'],
            'snapshot.selected_object.aiRole' => ['nullable', 'string', 'max:120'],
            'snapshot.selected_object.semanticType' => ['nullable', 'string', 'max:120'],
        ];
    }

    public function messages(): array
    {
        return [
            'prompt.required' => 'Please describe the board change you want first.',
            'prompt.min' => 'Please enter a little more detail so I can update the board safely.',
            'prompt.max' => 'Your prompt is too long. Keep it under 2000 characters.',
            'snapshot.required' => 'The board is still loading. Try again in a moment.',
            'snapshot.array' => 'The board is still loading. Try again in a moment.',
        ];
    }
}
