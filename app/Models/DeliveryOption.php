<?php

namespace App\Models;

use App\Concerns\HasOrderColumn;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class DeliveryOption extends Model
{
    use HasFactory, HasOrderColumn;

    protected $fillable = [
        'name',
        'distance_label',
        'description',
        'price',
        'order_column',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'price' => 'decimal:2',
            'is_active' => 'boolean',
        ];
    }

    public function newOrderColumnQuery(): Builder
    {
        return static::query();
    }
}
