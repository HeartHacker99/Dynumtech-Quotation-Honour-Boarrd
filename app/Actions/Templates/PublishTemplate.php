<?php

namespace App\Actions\Templates;

use App\Models\Category;
use App\Models\Template;
use App\Models\User;
use App\Support\Storage\PublicAssetStorage;
use App\Support\Templates\TemplateCategorySchema;
use App\Support\Templates\TemplatePayloadOptimizer;
use App\Support\Templates\TemplateVariantData;
use Illuminate\Support\Facades\DB;

class PublishTemplate
{
    public function __construct(
        protected PublicAssetStorage $publicAssetStorage,
        protected TemplatePayloadOptimizer $templatePayloadOptimizer,
        protected TemplateVariantData $templateVariantData,
        protected TemplateCategorySchema $templateCategorySchema,
    ) {}

    /**
     * @param  array<string, mixed>  $attributes
     */
    public function handle(array $attributes, User $user, ?Template $template = null): Template
    {
        $template ??= new Template;

        return DB::transaction(function () use ($attributes, $user, $template): Template {
            $thumbnailData = $attributes['thumbnail_data'] ?? null;

            unset($attributes['thumbnail_data']);

            $attributes['category_id'] = $attributes['category_id'] ?? Category::query()
                ->where('slug', 'honour-boards')
                ->value('id');

            $attributes['template_payload'] = is_string($attributes['template_payload'])
                ? json_decode($attributes['template_payload'], true, 512, JSON_THROW_ON_ERROR)
                : $attributes['template_payload'];
            $attributes['template_payload'] = $this->templatePayloadOptimizer->optimize($attributes['template_payload']);
            $attributes = $this->templateVariantData->normalize($attributes, $template);
            $attributes = $this->templateCategorySchema->normalizeTemplateAttributes($attributes, $template);

            $template = $template->exists
                ? $template
                : $this->resolveTemplateVariant($attributes, $user, $template);
            $attributes = $this->applyTemplateScope($attributes, $template, $user);

            if (is_string($thumbnailData) && $thumbnailData !== '') {
                if ($template->thumbnail_path) {
                    $this->publicAssetStorage->delete($template->thumbnail_path);
                    $attributes['thumbnail_path'] = null;
                }

                $attributes['thumbnail_data'] = $thumbnailData;
            }

            $template->fill($attributes);
            $template->save();

            return $template->refresh();
        });
    }

    /**
     * @param  array<string, mixed>  $attributes
     */
    protected function resolveTemplateVariant(array $attributes, User $user, Template $template): Template
    {
        $categoryId = isset($attributes['category_id']) && is_numeric($attributes['category_id'])
            ? (int) $attributes['category_id']
            : null;

        if (! $this->templateCategorySchema->isHonourBoardCategory($categoryId)) {
            return $template;
        }

        $boardTypeKey = $this->normalizeBoardKey($attributes['board_type_key'] ?? null);
        $boardStyleKey = $this->normalizeBoardKey($attributes['board_style_key'] ?? null);
        $finishKey = $this->normalizeBoardKey($attributes['default_finish_key'] ?? null);
        $boardSizeKey = $this->normalizeBoardKey($attributes['variant_size_key'] ?? $attributes['board_size_key'] ?? null);

        if ($boardTypeKey === null || $boardStyleKey === null || $boardSizeKey === null) {
            return $template;
        }

        $scopeTemplate = $template->exists ? $template : null;

        $query = Template::query()->forBoardVariant($boardTypeKey, $boardStyleKey, $finishKey, $boardSizeKey);

        if (($scopeTemplate?->is_global ?? $user->is_super_admin) === true) {
            $query->where('is_global', true)->whereNull('user_id');
        } else {
            $query->where('is_global', false)->where('user_id', $scopeTemplate?->user_id ?? $user->id);
        }

        $matchedVariant = $query
            ->when($template->exists, fn ($builder) => $builder->whereKeyNot($template->getKey()))
            ->first();

        if ($matchedVariant) {
            return $matchedVariant;
        }

        if (! $template->exists || $this->matchesVariantIdentity($template, $boardTypeKey, $boardStyleKey, $finishKey, $boardSizeKey)) {
            return $template;
        }

        $variant = new Template;
        $variant->is_global = $template->is_global;
        $variant->user_id = $template->user_id;
        $variant->created_by_user_id = $template->created_by_user_id;

        return $variant;
    }

    /**
     * @param  array<string, mixed>  $attributes
     * @return array<string, mixed>
     */
    protected function applyTemplateScope(array $attributes, Template $template, User $user): array
    {
        if (! $template->exists && $template->created_by_user_id === null) {
            $attributes['is_global'] = $user->is_super_admin;
            $attributes['user_id'] = $user->is_super_admin ? null : $user->id;
            $attributes['created_by_user_id'] = $user->id;

            return $attributes;
        }

        $attributes['is_global'] = $template->is_global;
        $attributes['user_id'] = $template->user_id;
        $attributes['created_by_user_id'] = $template->created_by_user_id;

        return $attributes;
    }

    protected function matchesVariantIdentity(
        Template $template,
        string $boardTypeKey,
        string $boardStyleKey,
        ?string $finishKey,
        string $boardSizeKey,
    ): bool {
        return $template->board_type_key === $boardTypeKey
            && $template->board_style_key === $boardStyleKey
            && $template->default_finish_key === $finishKey
            && $template->variant_size_key === $boardSizeKey;
    }

    protected function normalizeBoardKey(mixed $value): ?string
    {
        $normalized = trim((string) ($value ?? ''));

        return $normalized !== '' ? $normalized : null;
    }
}
