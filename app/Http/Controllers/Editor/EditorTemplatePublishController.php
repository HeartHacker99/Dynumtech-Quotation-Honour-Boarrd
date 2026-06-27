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
            'updated_at' => $template->updated_at?->toIso8601String(),
            'thumbnail_url' => $template->thumbnailUrl(),
            'template_payload' => $template->template_payload,
            'board_type_key' => $template->board_type_key,
            'board_style_key' => $template->board_style_key,
            'board_size_key' => $template->board_size_key,
            'default_finish_key' => $template->default_finish_key,
            'pricing_data' => $settings->applyOptionalExtraPricingToPricingData(
                is_array($template->pricing_data) ? $template->pricing_data : [],
            ),
        ];
    }
}
