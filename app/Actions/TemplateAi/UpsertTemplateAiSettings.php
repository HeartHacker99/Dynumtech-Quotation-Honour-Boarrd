<?php

namespace App\Actions\TemplateAi;

use App\Models\TemplateAiProviderSetting;
use App\Models\TemplateAiSetting;
use App\Services\AI\ProviderHealthStore;
use Illuminate\Support\Arr;

class UpsertTemplateAiSettings
{
    public function __construct(
        protected ProviderHealthStore $healthStore,
    ) {}

    /**
     * @param  array<string, mixed>  $attributes
     */
    public function handle(array $attributes): void
    {
        $settings = TemplateAiSetting::current();
        $settings->fill(Arr::only($attributes, [
            'enabled',
            'mock_mode',
            'router_enabled',
            'router_strategy',
            'max_provider_attempts',
            'default_provider',
        ]));
        $settings->save();

        foreach ((array) ($attributes['providers'] ?? []) as $providerAttributes) {
            $providerKey = (string) ($providerAttributes['provider'] ?? '');

            if ($providerKey === '') {
                continue;
            }

            $setting = TemplateAiProviderSetting::query()->firstOrNew([
                'provider' => $providerKey,
            ]);

            $setting->fill(Arr::only($providerAttributes, [
                'enabled',
                'priority',
                'base_url',
                'timeout',
            ]));
            $setting->model = filled($providerAttributes['model'] ?? null)
                ? trim((string) $providerAttributes['model'])
                : null;

            $clearApiKey = (bool) ($providerAttributes['clear_api_key'] ?? false);
            $apiKey = trim((string) ($providerAttributes['api_key'] ?? ''));

            if ($clearApiKey) {
                $setting->api_key = null;
            } elseif ($apiKey !== '') {
                $setting->api_key = $apiKey;
            }

            $setting->save();
            $this->healthStore->clear($providerKey);
        }
    }
}
