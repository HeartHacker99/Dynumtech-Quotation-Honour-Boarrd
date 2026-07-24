<?php

namespace App\Http\Controllers\Editor;

use App\Actions\Templates\PublishTemplate;
use App\Http\Controllers\Controller;
use App\Http\Requests\PublishTemplateRequest;
use App\Models\ExportSetting;
use App\Models\Template;
use Illuminate\Http\JsonResponse;

class EditorTemplatePublishController extends Controller
{
    public function store(
        PublishTemplateRequest $request,
        PublishTemplate $publishTemplate,
    ): JsonResponse {
        $template = $publishTemplate->handle($request->validated(), $request->user());

        return response()->json([
            'data' => $this->templatePayload($template),
        ], 201);
    }

    public function update(
        PublishTemplateRequest $request,
        Template $template,
        PublishTemplate $publishTemplate,
    ): JsonResponse {
        $savedTemplate = $publishTemplate->handle($request->validated(), $request->user(), $template);

        return response()->json([
            'data' => $this->templatePayload($savedTemplate),
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    protected function templatePayload(Template $template): array
    {
        $settings = ExportSetting::current();

        return [
            'id' => $template->id,
            'name' => $template->name,
            'description' => $template->description,
            'is_global' => $template->is_global,
            'category_id' => $template->category_id,
            'category_name' => $template->category?->name,
            'category_slug' => $template->category?->slug,
            'category' => $template->category?->slug,
            'updated_at' => $template->updated_at?->toIso8601String(),
            'thumbnail_url' => $template->thumbnailUrl(),
            'template_payload' => $template->template_payload,
            'category_data' => $template->category_data,
            'board_type_key' => $template->board_type_key,
            'board_style_key' => $template->board_style_key,
            'board_size_key' => $template->board_size_key,
            'width_mm' => $template->width_mm,
            'height_mm' => $template->height_mm,
            'variant_size_key' => $template->variant_size_key,
            'variant_size_label' => $template->variant_size_label,
            'default_finish_key' => $template->default_finish_key,
            'template_type' => $template->template_type,
            'editor_mode' => $template->editor_mode,
            'visibility' => $template->visibility,
            'readiness_status' => $template->readiness_status,
            'is_active' => $template->is_active,
            'editable_zones' => $template->editable_zones,
            'template_schema' => $template->template_schema,
            'product_options' => $template->product_options,
            'price' => $template->price !== null ? (float) $template->price : null,
            'price_on_application' => $template->price_on_application,
            'pricing_data' => $settings->applyOptionalExtraPricingToPricingData(
                is_array($template->pricing_data) ? $template->pricing_data : [],
            ),
        ];
    }
}
