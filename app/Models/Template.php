<?php

namespace App\Models;

use App\Concerns\HasOrderColumn;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Template extends Model
{
    use HasFactory, HasOrderColumn, SoftDeletes;

    public const TEMPLATE_TYPES = [
        'honor_board',
        'plaque',
        'glass_award',
        'medal',
        'trophy',
        'corporate_award',
        'certificate',
        'custom_product',
    ];

    public const EDITOR_MODES = [
        'honor_board_editor',
        'flat_award_editor',
        'medal_editor',
        'trophy_editor',
        'certificate_editor',
    ];

    public const VISIBILITY_OPTIONS = [
        'public',
        'admin_only',
        'hidden',
    ];

    public const READINESS_STATUSES = [
        'prototype',
        'internal_review',
        'production_ready',
    ];

    protected $fillable = [
        'user_id',
        'category_id',
        'created_by_user_id',
        'name',
        'description',
        'category_data',
        'template_type',
        'editor_mode',
        'visibility',
        'readiness_status',
        'is_active',
        'editable_zones',
        'template_schema',
        'product_options',
        'board_type_key',
        'board_style_key',
        'board_size_key',
        'width_mm',
        'height_mm',
        'variant_size_key',
        'variant_size_label',
        'default_finish_key',
        'price',
        'price_on_application',
        'legacy_template_key',
        'thumbnail_path',
        'thumbnail_data',
        'template_payload',
        'pricing_data',
        'is_global',
        'order_column',
    ];

    protected function casts(): array
    {
        return [
            'template_payload' => 'array',
            'pricing_data' => 'array',
            'category_data' => 'array',
            'editable_zones' => 'array',
            'template_schema' => 'array',
            'product_options' => 'array',
            'is_global' => 'boolean',
            'is_active' => 'boolean',
            'width_mm' => 'integer',
            'height_mm' => 'integer',
            'price' => 'decimal:2',
            'price_on_application' => 'boolean',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (self $template): void {
            if ($template->category_id !== null) {
                $template->applyDefaultTemplateMetadata();
                return;
            }

            $template->category_id = Category::query()
                ->where('slug', 'honour-boards')
                ->value('id');

            $template->applyDefaultTemplateMetadata();
        });
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by_user_id');
    }

    public function slides(): HasMany
    {
        return $this->hasMany(Slide::class);
    }

    public function scopeVisibleTo(Builder $query, User $user): Builder
    {
        if ($user->is_super_admin) {
            return $query;
        }

        return $query->where(function (Builder $builder) use ($user): void {
            $builder
                ->where(function (Builder $globalBuilder): void {
                    $globalBuilder
                        ->where('is_global', true)
                        ->where('visibility', 'public')
                        ->where('readiness_status', 'production_ready')
                        ->where('is_active', true);
                })
                ->orWhere('user_id', $user->id);
        });
    }

    public function scopeGlobal(Builder $query): Builder
    {
        return $query->where('is_global', true);
    }

    public function scopeOwnedBy(Builder $query, User $user): Builder
    {
        return $query->where('user_id', $user->id);
    }

    public function scopeForCategorySlug(Builder $query, string $slug): Builder
    {
        return $query->whereHas('category', fn (Builder $builder) => $builder->where('slug', $slug));
    }

    public function scopeProductionReady(Builder $query): Builder
    {
        return $query
            ->where('is_active', true)
            ->where('readiness_status', 'production_ready');
    }

    public function scopePubliclyVisible(Builder $query): Builder
    {
        return $query
            ->productionReady()
            ->where('visibility', 'public');
    }

    public function scopeForTemplateType(Builder $query, string $type): Builder
    {
        return $query->where('template_type', $type);
    }

    public function scopeForEditorMode(Builder $query, string $mode): Builder
    {
        return $query->where('editor_mode', $mode);
    }


    public function scopeForBoardVariant(
        Builder $query,
        ?string $boardTypeKey,
        ?string $boardStyleKey,
        ?string $finishKey,
        ?string $boardSizeKey,
    ): Builder {
        $query
            ->where('board_type_key', $boardTypeKey)
            ->where('board_style_key', $boardStyleKey);

        if ($finishKey === null || $finishKey === '') {
            $query->whereNull('default_finish_key');
        } else {
            $query->where('default_finish_key', $finishKey);
        }

        if ($boardSizeKey === null || $boardSizeKey === '') {
            return $query->whereNull('variant_size_key');
        }

        return $query->where('variant_size_key', $boardSizeKey);
    }

    public function newOrderColumnQuery(): Builder
    {
        $query = static::query()->where('is_global', $this->is_global);

        if ($this->is_global) {
            return $query->whereNull('user_id');
        }

        return $query->where('user_id', $this->user_id);
    }

    public function thumbnailUrl(): ?string
    {
        if ($this->thumbnail_data) {
            return $this->thumbnail_data;
        }

        return app(\App\Support\Storage\PublicAssetStorage::class)->url($this->thumbnail_path);
    }

    public function isProductionReady(): bool
    {
        return $this->is_active && $this->readiness_status === 'production_ready';
    }

    public function isPubliclyVisible(): bool
    {
        return $this->isProductionReady() && $this->visibility === 'public';
    }

    public function usesEditorMode(string $mode): bool
    {
        return $this->editor_mode === $mode;
    }

    /**
     * @return array{template_type: string, editor_mode: string, visibility: string, readiness_status: string, is_active: bool}
     */
    public static function defaultMetadataForCategorySlug(?string $slug): array
    {
        return match ($slug) {
            'honour-boards' => [
                'template_type' => 'honor_board',
                'editor_mode' => 'honor_board_editor',
                'visibility' => 'public',
                'readiness_status' => 'production_ready',
                'is_active' => true,
            ],
            'medals' => [
                'template_type' => 'medal',
                'editor_mode' => 'medal_editor',
                'visibility' => 'admin_only',
                'readiness_status' => 'prototype',
                'is_active' => true,
            ],
            'trophies' => [
                'template_type' => 'trophy',
                'editor_mode' => 'trophy_editor',
                'visibility' => 'admin_only',
                'readiness_status' => 'prototype',
                'is_active' => true,
            ],
            'awards' => [
                'template_type' => 'corporate_award',
                'editor_mode' => 'flat_award_editor',
                'visibility' => 'admin_only',
                'readiness_status' => 'prototype',
                'is_active' => true,
            ],
            'plaque', 'glass-award', 'glass_award', 'certificate' => [
                'template_type' => $slug === 'certificate' ? 'certificate' : ($slug === 'glass-award' || $slug === 'glass_award' ? 'glass_award' : 'plaque'),
                'editor_mode' => $slug === 'certificate' ? 'certificate_editor' : 'flat_award_editor',
                'visibility' => 'admin_only',
                'readiness_status' => 'prototype',
                'is_active' => true,
            ],
            default => [
                'template_type' => 'custom_product',
                'editor_mode' => 'flat_award_editor',
                'visibility' => 'admin_only',
                'readiness_status' => 'prototype',
                'is_active' => true,
            ],
        };
    }

    /**
     * @param  array<string, mixed>  $attributes
     * @return array<string, mixed>
     */
    public static function mergeDefaultMetadata(array $attributes, ?string $slug, bool $overwriteExisting = false): array
    {
        $defaults = static::defaultMetadataForCategorySlug($slug);

        foreach ($defaults as $key => $value) {
            if ($overwriteExisting || ! array_key_exists($key, $attributes) || $attributes[$key] === null || $attributes[$key] === '') {
                $attributes[$key] = $value;
            }
        }

        return $attributes;
    }

    protected function applyDefaultTemplateMetadata(): void
    {
        $slug = $this->category?->slug
            ?? Category::query()->whereKey($this->category_id)->value('slug');

        foreach (static::defaultMetadataForCategorySlug($slug) as $key => $value) {
            if ($this->getAttribute($key) === null || $this->getAttribute($key) === '') {
                $this->setAttribute($key, $value);
            }
        }
    }
}
