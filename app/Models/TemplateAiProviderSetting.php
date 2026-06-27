<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class TemplateAiProviderSetting extends Model
{
    use HasFactory;

    protected $fillable = [
        'provider',
        'enabled',
        'priority',
        'model',
        'base_url',
        'timeout',
        'api_key',
        'account_id',
    ];

    protected function casts(): array
    {
        return [
            'enabled' => 'boolean',
            'priority' => 'integer',
            'timeout' => 'integer',
            'api_key' => 'encrypted',
        ];
    }
}
