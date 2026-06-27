<?php

namespace App\Actions\Images;

use App\Models\Image;
use App\Models\User;
use App\Support\Storage\PublicAssetStorage;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;

class UpsertImage
{
    public function __construct(
        protected PublicAssetStorage $publicAssetStorage,
    ) {
    }

    /**
     * @param  array<string, mixed>  $attributes
     */
    public function handle(array $attributes, User $actor, ?Image $image = null): Image
    {
        $image ??= new Image;

        return DB::transaction(function () use ($actor, $attributes, $image): Image {
            $file = $attributes['file'] ?? null;

            unset($attributes['file']);

            if ($file instanceof UploadedFile) {
                if ($image->exists && $image->file_path) {
                    $this->publicAssetStorage->delete($image->file_path);
                }

                $attributes['file_path'] = $this->publicAssetStorage->storeUploaded($file, 'uploads/images/assets');
            }

            if (! $image->exists) {
                $attributes['created_by_user_id'] = $actor->id;
            } else {
                $attributes['created_by_user_id'] = $image->created_by_user_id;
            }

            $image->fill($attributes);
            $image->save();

            return $image->refresh();
        });
    }
}
