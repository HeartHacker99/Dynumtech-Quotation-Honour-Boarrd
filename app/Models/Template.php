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

    protected $fillable = [
        'user_id',
        'created_by_user_id',
        'name',
        'description',
        'board_type_key',
        'board_style_key',
        'board_size_key',
        'default_finish_key',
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
            'is_global' => 'boolean',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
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
                ->where('is_global', true)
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


    public function scopeForBoardVariant(
        Builder $query,
        ?string $boardTypeKey,
        ?string $boardStyleKey,
        ?string $boardSizeKey,
    ): Builder {
        $query
            ->where('board_type_key', $boardTypeKey)
            ->where('board_style_key', $boardStyleKey);

        if ($boardSizeKey === null || $boardSizeKey === '') {
            return $query->whereNull('board_size_key');
        }

        return $query->where('board_size_key', $boardSizeKey);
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
}
