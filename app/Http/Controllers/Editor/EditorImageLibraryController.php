<?php

namespace App\Http\Controllers\Editor;

use App\Http\Controllers\Controller;
use App\Models\Image;
use App\Support\Storage\PublicAssetStorage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class EditorImageLibraryController extends Controller
{
    public function __construct(
        protected PublicAssetStorage $publicAssetStorage,
    ) {
    }

    public function __invoke(Request $request): JsonResponse
    {
        $images = Image::query()
            ->ordered()
            ->get()
            ->map(fn (Image $image): array => [
                'id' => $image->id,
                'title' => $image->title,
                'alt_text' => $image->alt_text,
                'file_path' => $image->file_path,
                'file_url' => $this->publicAssetStorage->url($image->file_path),
                'order_column' => $image->order_column,
            ])
            ->all();

        return response()->json([
            'data' => $images,
        ]);
    }
}
