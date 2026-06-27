<?php

namespace App\Services\AI;

use App\Models\TemplateAiProviderSetting;
use App\Models\TemplateAiSetting;
use Illuminate\Support\Arr;
use Illuminate\Support\Carbon;

class TemplateAiProviderRegistry
{
    /**
     * @return array<string, mixed>
     */
    public function routerSettings(): array
    {
        $settings = TemplateAiSetting::current();

        return [
            'enabled' => $settings->enabled,
            'router_enabled' => $settings->router_enabled,
            'router_strategy' => in_array($settings->router_strategy, ['single_provider', 'priority_failover'], true)
                ? $settings->router_strategy
                : (string) config('template_ai.router_strategy', 'priority_failover'),
            'max_provider_attempts' => max(1, (int) $settings->max_provider_attempts),
            'default_provider' => $this->resolveDefaultProvider((string) $settings->default_provider),
        ];
    }

    public function resolveDefaultProvider(?string $savedDefaultProvider = null): string
    {
        $providerKeys = array_keys(config('template_ai.providers', []));
        $savedDefaultProvider = trim((string) $savedDefaultProvider);

        if ($savedDefaultProvider !== '' && in_array($savedDefaultProvider, $providerKeys, true)) {
            return $savedDefaultProvider;
        }

        $configuredDefault = trim((string) config('template_ai.default_provider', ''));

        if ($configuredDefault !== '' && in_array($configuredDefault, $providerKeys, true)) {
            return $configuredDefault;
        }

        return (string) ($providerKeys[0] ?? '');
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public function all(): array
    {
        $configured = collect(config('template_ai.providers', []));
        $persisted = TemplateAiProviderSetting::query()
            ->get()
            ->keyBy('provider');

        return $configured
            ->map(function (array $definition, string $key) use ($persisted): array {
                /** @var TemplateAiProviderSetting|null $setting */
                $setting = $persisted->get($key);
                $baseUrl = $setting?->base_url ?: (string) ($definition['base_url'] ?? '');
                $savedApiKey = trim((string) ($setting?->api_key ?? ''));
                $defaultApiKey = trim((string) ($definition['api_key'] ?? ''));
                $resolvedApiKey = $savedApiKey !== '' ? $savedApiKey : $defaultApiKey;
                $resolvedModel = $setting?->model ?: (string) ($definition['model'] ?? '');
                $resolvedTimeout = $setting?->timeout ?: (int) ($definition['timeout'] ?? config('template_ai.request_timeout', 60));
                $requiredFields = is_array($definition['required_fields'] ?? null)
                    ? $definition['required_fields']
                    : [];
                $fieldMeta = $this->fieldMeta($definition);
                $missingConfig = [];
                $setupFields = [];

                foreach ($requiredFields as $field => $label) {
                    if (! filled(match ($field) {
                        'api_key' => $resolvedApiKey,
                        'model' => $resolvedModel,
                        'base_url' => $baseUrl,
                        default => null,
                    })) {
                        $missingConfig[] = (string) $label;
                        $setupFields[] = (string) ($fieldMeta[$field]['label'] ?? str($field)->headline()->toString());
                    }
                }

                $credentialSource = $savedApiKey !== ''
                    ? 'saved'
                    : ($defaultApiKey !== '' ? 'app_default' : 'missing');

                $health = app(ProviderHealthStore::class)->get($key);

                return [
                    'key' => $key,
                    'label' => (string) ($definition['label'] ?? str($key)->headline()->toString()),
                    'driver' => $definition['driver'] ?? null,
                    'supported_by_code' => true,
                    'enabled' => $setting?->exists ? (bool) $setting->enabled : (bool) ($definition['enabled'] ?? false),
                    'priority' => $setting?->exists ? (int) $setting->priority : (int) ($definition['priority'] ?? 100),
                    'api_key' => $resolvedApiKey,
                    'credential_source' => $credentialSource,
                    'has_saved_api_key' => $savedApiKey !== '',
                    'masked_api_key' => $this->maskSecret($resolvedApiKey),
                    'has_api_key' => filled($resolvedApiKey),
                    'model' => $resolvedModel,
                    'base_url' => $baseUrl,
                    'timeout' => $resolvedTimeout,
                    'field_meta' => $fieldMeta,
                    'required_fields' => $requiredFields,
                    'setup_fields' => array_values(array_unique($setupFields)),
                    'missing_config' => array_values(array_unique($missingConfig)),
                    'is_configured' => $missingConfig === [],
                    'capabilities' => [
                        'supports_json_schema' => (bool) ($definition['supports_json_schema'] ?? false),
                        'supports_json_object' => (bool) ($definition['supports_json_object'] ?? false),
                        'supports_tool_calls' => (bool) ($definition['supports_tool_calls'] ?? false),
                        'supports_openai_compat' => (bool) ($definition['supports_openai_compat'] ?? false),
                    ],
                    'status_meta' => $this->statusMeta([
                        'enabled' => $setting?->exists ? (bool) $setting->enabled : (bool) ($definition['enabled'] ?? false),
                        'is_configured' => $missingConfig === [],
                    ], $health),
                    'config_hash' => sha1(json_encode([
                        'api_key' => $resolvedApiKey,
                        'model' => $resolvedModel,
                        'base_url' => $baseUrl,
                        'timeout' => $resolvedTimeout,
                    ])),
                ];
            })
            ->values()
            ->all();
    }

    /**
     * @return array<string, mixed>|null
     */
    public function find(string $provider): ?array
    {
        return collect($this->all())->firstWhere('key', $provider);
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public function enabledInPriorityOrder(): array
    {
        return collect($this->all())
            ->where('enabled', true)
            ->sortBy([
                ['priority', 'asc'],
                ['key', 'asc'],
            ])
            ->values()
            ->all();
    }

    /**
     * @return array<string, int>
     */
    public function cooldowns(): array
    {
        return collect(config('template_ai.cooldowns', []))
            ->map(fn (mixed $value): int => max(0, (int) $value))
            ->all();
    }

    public function supportsStructuredJson(array $provider): bool
    {
        return (bool) Arr::get($provider, 'capabilities.supports_json_schema')
            || (bool) Arr::get($provider, 'capabilities.supports_json_object');
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public function adminPayload(ProviderHealthStore $healthStore): array
    {
        return collect($this->all())
            ->map(function (array $provider) use ($healthStore): array {
                return [
                    ...Arr::except($provider, ['api_key', 'config_hash', 'driver', 'required_fields']),
                    'health' => $healthStore->get($provider['key']),
                ];
            })
            ->values()
            ->all();
    }

    /**
     * @param  array<string, mixed>  $definition
     * @return array<string, array<string, mixed>>
     */
    protected function fieldMeta(array $definition): array
    {
        $configured = is_array($definition['field_meta'] ?? null)
            ? $definition['field_meta']
            : [];

        $defaults = [
            'model' => [
                'visible' => true,
                'required' => true,
                'label' => 'Model',
                'help' => null,
            ],
            'base_url' => [
                'visible' => true,
                'required' => true,
                'label' => 'Connection address',
                'help' => null,
            ],
        ];

        return collect($defaults)
            ->map(fn (array $meta, string $field): array => [
                ...$meta,
                ...(is_array($configured[$field] ?? null) ? $configured[$field] : []),
            ])
            ->all();
    }

    /**
     * @param  array<string, mixed>  $provider
     * @param  array<string, mixed>  $health
     * @return array<string, string>
     */
    protected function statusMeta(array $provider, array $health): array
    {
        if (! ($provider['is_configured'] ?? false)) {
            return [
                'label' => 'Setup Needed',
                'variant' => 'destructive',
                'detail' => 'Add the missing details before turning this service on.',
            ];
        }

        if (! ($provider['enabled'] ?? false)) {
            return [
                'label' => 'Disabled',
                'variant' => 'outline',
                'detail' => 'This service is disabled.',
            ];
        }

        if (($health['status'] ?? null) === 'auth_invalid') {
            return [
                'label' => 'Temporary issue',
                'variant' => 'destructive',
                'detail' => 'The saved details were rejected. Update the key and try again.',
            ];
        }

        if (($health['status'] ?? null) === 'ssl_verification_failed') {
            return [
                'label' => 'Connection issue',
                'variant' => 'destructive',
                'detail' => 'The provider could not verify its SSL certificate. Install a CA bundle or set AI_HTTP_VERIFY_SSL=false for local development.',
            ];
        }

        if ($this->coolingDown($health)) {
            return [
                'label' => 'Cooling down temporarily',
                'variant' => 'secondary',
                'detail' => 'This specific provider is pausing briefly after a recent provider error.',
            ];
        }

        return [
            'label' => 'Ready',
            'variant' => 'default',
            'detail' => 'This service is ready to use.',
        ];
    }

    /**
     * @param  array<string, mixed>  $state
     */
    protected function coolingDown(array $state): bool
    {
        if (! is_string($state['cooldown_until'] ?? null) || $state['cooldown_until'] === '') {
            return false;
        }

        return Carbon::parse($state['cooldown_until'])->isFuture();
    }

    protected function maskSecret(?string $secret): ?string
    {
        $value = trim((string) $secret);

        if ($value === '') {
            return null;
        }

        if (mb_strlen($value) <= 8) {
            return str_repeat('*', mb_strlen($value));
        }

        return mb_substr($value, 0, 4).str_repeat('*', max(4, mb_strlen($value) - 8)).mb_substr($value, -4);
    }
}
