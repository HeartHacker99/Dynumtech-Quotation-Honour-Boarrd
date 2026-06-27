<?php

namespace App\Http\Controllers\Editor;

use App\Actions\Slides\PublishSlide;
use App\Http\Controllers\Controller;
use App\Http\Requests\PublishSlideRequest;
use App\Models\Slide;
use App\Support\Storage\PublicAssetStorage;
use Illuminate\Http\JsonResponse;

class EditorPublishController extends Controller
{
    public function __construct(
        protected PublicAssetStorage $publicAssetStorage,
    ) {
    }

    public function store(PublishSlideRequest $request, PublishSlide $publishSlide): JsonResponse
    {
        $slide = $publishSlide->handle($request->validated(), $request->user());

        return response()->json([
            'data' => $this->slidePayload($slide),
        ], 201);
    }

    public function update(
        PublishSlideRequest $request,
        Slide $slide,
        PublishSlide $publishSlide,
    ): JsonResponse {
        $publishedSlide = $publishSlide->handle($request->validated(), $request->user(), $slide);

        return response()->json([
            'data' => $this->slidePayload($publishedSlide),
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    protected function slidePayload(Slide $slide): array
    {
        return [
            'id' => $slide->id,
            'user_id' => $slide->user_id,
            'template_id' => $slide->template_id,
            'name' => $slide->name,
            'duration' => $slide->duration,
            'order_column' => $slide->order_column,
            'preview_image_path' => $slide->preview_image_path,
            'preview_image_url' => $this->publicAssetStorage->url($slide->preview_image_path),
            'slide_payload' => $slide->slide_payload,
            'quote_payload' => $slide->quote_payload,
        ];
    }
}
