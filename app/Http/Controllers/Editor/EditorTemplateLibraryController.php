<?php

namespace App\Http\Controllers\Editor;

use App\Http\Controllers\Controller;
use App\Models\ExportSetting;
use App\Models\Template;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class EditorTemplateLibraryController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $settings = ExportSetting::current();
        $boardTypeKey = trim((string) $request->query('board_type_key', ''));
        $boardStyleKey = trim((string) $request->query('board_style_key', ''));
        $boardSizeKey = trim((string) $request->query('board_size_key', ''));

        $hasHonourBoardTemplates = Template::query()
            ->whereNotNull('board_type_key')
            ->whereNotNull('board_style_key')
            ->exists();

        $templates = Template::query()
            ->visibleTo($request->user())
            ->when(
                $hasHonourBoardTemplates,
                fn ($query) => $query->whereNotNull('board_type_key')->whereNotNull('board_style_key'),
            )
            ->when($boardTypeKey !== '', fn ($query) => $query->where('board_type_key', $boardTypeKey))
            ->when($boardStyleKey !== '', fn ($query) => $query->where('board_style_key', $boardStyleKey))
            ->when($boardSizeKey !== '', fn ($query) => $query->where('board_size_key', $boardSizeKey))
            ->ordered()
            ->get()
            ->map(fn (Template $template): array => [
                'id' => $template->id,
                'name' => $template->name,
                'description' => $template->description,
                'is_global' => $template->is_global,
                'template_payload' => $template->template_payload,
                'board_type_key' => $template->board_type_key,
                'board_style_key' => $template->board_style_key,
                'board_size_key' => $template->board_size_key,
                'default_finish_key' => $template->default_finish_key,
                'pricing_data' => $settings->applyOptionalExtraPricingToPricingData(
                    is_array($template->pricing_data) ? $template->pricing_data : [],
                ),
                'thumbnail_path' => $template->thumbnail_path,
                'thumbnail_url' => $template->thumbnailUrl(),
                'order_column' => $template->order_column,
            ])
            ->all();

        return response()->json([
            'data' => $templates,
        ]);
    }
}
