<?php

namespace App\Models;

use App\Concerns\HasOrderColumn;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class Image extends Model
{
    use HasFactory, HasOrderColumn, SoftDeletes;

    protected $fillable = [
        'created_by_user_id',
        'title',
        'file_path',
        'alt_text',
        'order_column',
    ];

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by_user_id');
    }

    public function scopeUploadedBy(Builder $query, int $userId): Builder
    {
        return $query->where('created_by_user_id', $userId);
    }

    public function newOrderColumnQuery(): Builder
    {
        return static::query();
    }
}
