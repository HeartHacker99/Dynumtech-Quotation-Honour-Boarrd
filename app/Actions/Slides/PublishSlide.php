<?php

namespace App\Actions\Slides;

use App\Models\Slide;
use App\Models\User;
use App\Support\Storage\PublicAssetStorage;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class PublishSlide
{
    public function __construct(
        protected PublicAssetStorage $publicAssetStorage,
    ) {
    }

    /**
     * @param  array<string, mixed>  $attributes
     */
    public function handle(array $attributes, User $user, ?Slide $slide = null): Slide
    {
        $slide ??= new Slide;

        return DB::transaction(function () use ($attributes, $user, $slide): Slide {
            $previewImage = $attributes['preview_image'] ?? null;
            $previewImageData = $attributes['preview_image_data'] ?? null;

            unset($attributes['preview_image'], $attributes['preview_image_data']);

            $attributes['slide_payload'] = is_string($attributes['slide_payload'])
                ? json_decode($attributes['slide_payload'], true, 512, JSON_THROW_ON_ERROR)
                : $attributes['slide_payload'];
            $attributes['quote_payload'] = isset($attributes['quote_payload'])
                ? (is_string($attributes['quote_payload'])
                    ? json_decode($attributes['quote_payload'], true, 512, JSON_THROW_ON_ERROR)
                    : $attributes['quote_payload'])
                : ($slide->quote_payload ?? null);

            if (! $slide->exists) {
                $attributes['user_id'] = $user->id;
            } else {
                $attributes['user_id'] = $slide->user_id;
            }

            if ($previewImage instanceof UploadedFile) {
                $attributes['preview_image_path'] = $this->storeUploadedPreviewImage($previewImage, $slide);
            } elseif (is_string($previewImageData) && $previewImageData !== '') {
                $attributes['preview_image_path'] = $this->storeDataUrlPreviewImage($previewImageData, $slide);
            }

            $slide->fill($attributes);
            $slide->save();

            return $slide->refresh();
        });
    }

    protected function storeUploadedPreviewImage(UploadedFile $file, Slide $slide): string
    {
        if ($slide->preview_image_path) {
            $this->publicAssetStorage->delete($slide->preview_image_path);
        }

        return $this->publicAssetStorage->storeUploaded($file, 'uploads/slide-previews');
    }

    protected function storeDataUrlPreviewImage(string $dataUrl, Slide $slide): string
    {
        if (! preg_match('/^data:image\/(?<extension>[a-zA-Z0-9.+-]+);base64,(?<data>.+)$/', $dataUrl, $matches)) {
            throw new \InvalidArgumentException('Invalid preview image data URL.');
        }

        $binary = base64_decode($matches['data'], true);

        if ($binary === false) {
            throw new \InvalidArgumentException('Invalid base64 preview image payload.');
        }

        if ($slide->preview_image_path) {
            $this->publicAssetStorage->delete($slide->preview_image_path);
        }

        $extension = Str::lower($matches['extension']);
        $path = 'uploads/slide-previews/'.Str::uuid().'.'.$extension;

        $this->publicAssetStorage->put($path, $binary);

        return $path;
    }
}
