<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class TemplateAiSetting extends Model
{
    use HasFactory;

    protected $fillable = [
        'enabled',
        'mock_mode',
        'router_enabled',
        'router_strategy',
        'max_provider_attempts',
        'default_provider',
    ];

    protected function casts(): array
    {
        return [
            'enabled' => 'boolean',
            'mock_mode' => 'boolean',
            'router_enabled' => 'boolean',
            'max_provider_attempts' => 'integer',
        ];
    }

    public static function current(): self
    {
        return static::query()->firstOrCreate([], [
            'enabled' => (bool) config('template_ai.enabled', true),
            'mock_mode' => (bool) config('template_ai.mock_mode', false),
            'router_enabled' => (bool) config('template_ai.router_enabled', true),
            'router_strategy' => (string) config('template_ai.router_strategy', 'priority_failover'),
            'max_provider_attempts' => (int) config('template_ai.max_provider_attempts', 4),
            'default_provider' => (string) config('template_ai.default_provider', 'groq'),
        ]);
    }
}
