<?php

namespace App\Actions\Images;

use App\Models\Image;
use Illuminate\Support\Facades\DB;
use App\Support\Storage\PublicAssetStorage;

class DeleteImage
{
    public function __construct(
        protected PublicAssetStorage $publicAssetStorage,
    ) {
    }

    public function handle(Image $image): void
    {
        DB::transaction(function () use ($image): void {
            $this->publicAssetStorage->delete($image->file_path);

            $image->delete();
        });
    }
}
