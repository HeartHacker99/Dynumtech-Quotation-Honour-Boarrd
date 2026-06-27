<?php

namespace App\Actions\Slides;

use App\Models\Slide;
use Illuminate\Support\Facades\DB;
use App\Support\Storage\PublicAssetStorage;

class DeleteSlide
{
    public function __construct(
        protected PublicAssetStorage $publicAssetStorage,
    ) {
    }

    public function handle(Slide $slide): void
    {
        DB::transaction(function () use ($slide): void {
            if ($slide->preview_image_path) {
                $this->publicAssetStorage->delete($slide->preview_image_path);
            }

            $slide->delete();
        });
    }
}
