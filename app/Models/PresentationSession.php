<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PresentationSession extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'project_key',
        'active_slide_id',
        'selected_view',
        'last_seen_at',
    ];

    protected function casts(): array
    {
        return [
            'last_seen_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function activeSlide(): BelongsTo
    {
        return $this->belongsTo(Slide::class, 'active_slide_id');
    }
}
