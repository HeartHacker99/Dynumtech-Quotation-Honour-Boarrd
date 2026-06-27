<?php

namespace App\Models;

use App\Concerns\HasOrderColumn;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class Slide extends Model
{
    use HasFactory, HasOrderColumn, SoftDeletes;

    protected $fillable = [
        'user_id',
        'template_id',
        'name',
        'duration',
        'order_column',
        'preview_image_path',
        'slide_payload',
        'quote_payload',
    ];

    protected function casts(): array
    {
        return [
            'slide_payload' => 'array',
            'quote_payload' => 'array',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function template(): BelongsTo
    {
        return $this->belongsTo(Template::class);
    }

    public function scopeVisibleTo(Builder $query, User $user): Builder
    {
        if ($user->is_super_admin) {
            return $query;
        }

        return $query->where('user_id', $user->id);
    }

    public function scopeOwnedBy(Builder $query, User $user): Builder
    {
        return $query->where('user_id', $user->id);
    }

    public function newOrderColumnQuery(): Builder
    {
        return static::query()->where('user_id', $this->user_id);
    }
}
