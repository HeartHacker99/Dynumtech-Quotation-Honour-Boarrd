<?php

namespace App\Actions\Templates;

use App\Models\Template;
use App\Models\User;
use App\Support\Storage\PublicAssetStorage;
use App\Support\Templates\TemplatePayloadOptimizer;
use App\Support\Templates\TemplatePricingData;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;

class UpsertTemplate
{
    public function __construct(
        protected PublicAssetStorage $publicAssetStorage,
        protected TemplatePricingData $templatePricingData,
        protected TemplatePayloadOptimizer $templatePayloadOptimizer,
    ) {
    }

    /**
     * @param  array<string, mixed>  $attributes
     */
    public function handle(array $attributes, User $actor, ?Template $template = null): Template
    {
        $template ??= new Template;

        return DB::transaction(function () use ($attributes, $actor, $template): Template {
            $thumbnail = $attributes['thumbnail'] ?? null;
            $removeThumbnail = (bool) ($attributes['remove_thumbnail'] ?? false);
            $pricingForm = is_array($attributes['pricing_form'] ?? null) ? $attributes['pricing_form'] : null;

            unset($attributes['thumbnail'], $attributes['remove_thumbnail'], $attributes['pricing_form']);

            $attributes['board_size_key'] = $this->normalizeBoardSizeKey(
                $attributes['board_size_key'] ?? ($template->board_size_key ?? null),
            );

            if (array_key_exists('template_payload', $attributes)) {
                $attributes['template_payload'] = blank($attributes['template_payload'])
                    ? ($template->exists ? $template->template_payload : null)
                    : json_decode(
                        (string) $attributes['template_payload'],
                        true,
                        512,
                        JSON_THROW_ON_ERROR,
                    );
                $attributes['template_payload'] = $this->templatePayloadOptimizer->optimize($attributes['template_payload']);
            } elseif ($template->exists) {
                $attributes['template_payload'] = $template->template_payload;
            }

            if (array_key_exists('pricing_data', $attributes)) {
                $attributes['pricing_data'] = $this->templatePricingData->normalize($attributes['pricing_data']);
            } elseif ($template->exists) {
                $attributes['pricing_data'] = $template->pricing_data;
            }

            $attributes['pricing_data'] = $this->templatePricingData->mergeFormData(
                $attributes['pricing_data'] ?? ($template->pricing_data ?? null),
                $pricingForm,
            );

            if (! $template->exists) {
                $attributes['is_global'] = $actor->is_super_admin;
                $attributes['user_id'] = $actor->is_super_admin ? null : $actor->id;
                $attributes['created_by_user_id'] = $actor->id;
            } else {
                $attributes['is_global'] = $template->is_global;
                $attributes['user_id'] = $template->user_id;
                $attributes['created_by_user_id'] = $template->created_by_user_id;
            }

            if ($thumbnail instanceof UploadedFile) {
                if ($template->thumbnail_path) {
                    $this->publicAssetStorage->delete($template->thumbnail_path);
                }

                $attributes['thumbnail_path'] = $this->publicAssetStorage->storeUploaded($thumbnail, 'uploads/template-thumbnails');
                $attributes['thumbnail_data'] = null;
            } elseif ($removeThumbnail && $template->thumbnail_path) {
                $this->publicAssetStorage->delete($template->thumbnail_path);
                $attributes['thumbnail_path'] = null;
                $attributes['thumbnail_data'] = null;
            } elseif ($removeThumbnail && $template->thumbnail_data) {
                $attributes['thumbnail_data'] = null;
            }

            $template->fill($attributes);
            $template->save();

            return $template->refresh();
        });
    }

    protected function normalizeBoardSizeKey(mixed $value): ?string
    {
        $normalized = trim((string) ($value ?? ''));

        return $normalized !== '' ? $normalized : null;
    }
}

