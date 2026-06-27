<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Quotation extends Model
{
    use HasFactory;

    protected $fillable = [
        'template_id',
        'delivery_option_id',
        'customer_name',
        'customer_email',
        'customer_phone',
        'organization_name',
        'delivery_address',
        'status',
        'board_type_key',
        'board_style_key',
        'finish_key',
        'size_key',
        'extras',
        'base_total',
        'extras_total',
        'delivery_total',
        'total',
        'preview_image_path',
        'pdf_path',
        'pdf_generated_at',
        'quote_payload',
    ];

    protected function casts(): array
    {
        return [
            'extras' => 'array',
            'quote_payload' => 'array',
            'base_total' => 'decimal:2',
            'extras_total' => 'decimal:2',
            'delivery_total' => 'decimal:2',
            'total' => 'decimal:2',
            'pdf_generated_at' => 'datetime',
        ];
    }

    public function template(): BelongsTo
    {
        return $this->belongsTo(Template::class);
    }

    public function deliveryOption(): BelongsTo
    {
        return $this->belongsTo(DeliveryOption::class);
    }
}
