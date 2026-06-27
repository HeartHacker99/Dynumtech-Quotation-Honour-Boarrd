<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Schema;

class Customization extends Model
{
    protected $fillable = [
        'brand_name',
        'company_name',
        'trading_name',
        'logo_light_path',
        'logo_dark_path',
        'logo_collapsed_path',
        'favicon_path',
        'sidebar_brand_display',
        'layout_mode',
        'layout_density',
        'radius',
        'theme_preset',
        'theme_tokens',
    ];

    protected function casts(): array
    {
        return [
            'radius' => 'integer',
            'theme_tokens' => 'array',
        ];
    }

    public static function current(): self
    {
        if (! Schema::hasTable('customizations')) {
            return new static(app(\App\Support\Customization\CustomizationManager::class)->defaultDatabaseValues());
        }

        return static::query()->firstOrCreate(['id' => 1], app(\App\Support\Customization\CustomizationManager::class)->defaultDatabaseValues());
    }
}
