<?php

namespace App\Actions\Slides;

use App\Models\Slide;
use App\Models\User;
use App\Support\Storage\PublicAssetStorage;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;

class UpsertSlide
{
    public function __construct(
        protected PublicAssetStorage $publicAssetStorage,
    ) {
    }

    /**
     * @param  array<string, mixed>  $attributes
     */
    public function handle(array $attributes, User $actor, ?Slide $slide = null): Slide
    {
        $slide ??= new Slide;

        return DB::transaction(function () use ($attributes, $actor, $slide): Slide {
            $previewImage = $attributes['preview_image'] ?? null;
            $removePreview = (bool) ($attributes['remove_preview_image'] ?? false);

            unset($attributes['preview_image'], $attributes['remove_preview_image']);

            $newUserId = $actor->is_super_admin
                ? (int) ($attributes['user_id'] ?? $slide->user_id)
                : $actor->id;

            $ownerChanged = $slide->exists && $slide->user_id !== $newUserId;

            $attributes['user_id'] = $newUserId;

            if (array_key_exists('slide_payload', $attributes)) {
                $attributes['slide_payload'] = blank($attributes['slide_payload'])
                    ? null
                    : json_decode((string) $attributes['slide_payload'], true, 512, JSON_THROW_ON_ERROR);
            }

            if ($previewImage instanceof UploadedFile) {
                if ($slide->preview_image_path) {
                    $this->publicAssetStorage->delete($slide->preview_image_path);
                }

                $attributes['preview_image_path'] = $this->publicAssetStorage->storeUploaded($previewImage, 'uploads/slide-previews');
            } elseif ($removePreview && $slide->preview_image_path) {
                $this->publicAssetStorage->delete($slide->preview_image_path);
                $attributes['preview_image_path'] = null;
            }

            if (! $slide->exists || $ownerChanged) {
                $attributes['order_column'] = Slide::query()
                    ->where('user_id', $newUserId)
                    ->max('order_column') + 1;
            }

            $slide->fill($attributes);
            $slide->save();

            return $slide->refresh();
        });
    }
}
