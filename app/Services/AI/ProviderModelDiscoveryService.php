<?php

namespace App\Services\AI;

use Illuminate\Contracts\Cache\Repository as CacheRepository;
use Illuminate\Http\Client\Factory as HttpFactory;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Arr;
use Illuminate\Support\Str;

class ProviderModelDiscoveryService
{
    public function __construct(
        protected CacheRepository $cache,
        protected HttpFactory $http,
        protected TemplateAiProviderRegistry $registry,
    ) {}

    /**
     * @return array<string, mixed>
     */
    public function getCatalog(string $provider, bool $refresh = false): array
    {
        $providerConfig = $this->registry->find($provider);

        if (! $providerConfig) {
            return $this->defaultCatalog($provider, 'Provider is not supported by this build.');
        }

        $cached = $this->cache->get($this->cacheKey($provider));

        if (! $refresh && is_array($cached) && filled($cached['models'] ?? null)) {
            return [
                'models' => $this->catalogModels($provider, (array) $cached['models']),
                'source' => 'cache',
                'last_refreshed_at' => $cached['last_refreshed_at'] ?? null,
                'message' => null,
                'last_error' => $cached['last_error'] ?? null,
            ];
        }

        if (! $refresh) {
            return $this->fallbackCatalog(
                $provider,
                $cached,
                $this->canFetchLive($provider, $providerConfig)
                    ? 'No cached models yet'
                    : 'Add API key to load models',
            );
        }

        if (! $this->canFetchLive($provider, $providerConfig)) {
            return $this->fallbackCatalog(
                $provider,
                $cached,
                'Add API key to load models',
            );
        }

        try {
            $models = match ($provider) {
                'groq' => $this->fetchOpenAiCompatibleModels($providerConfig),
                'cerebras' => $this->fetchOpenAiCompatibleModels($providerConfig),
                'openai' => $this->fetchOpenAiCompatibleModels($providerConfig),
                'gemini' => $this->fetchGeminiModels($providerConfig),
                default => $this->defaultModels($provider),
            };

            $payload = [
                'models' => $this->catalogModels($provider, $models),
                'last_refreshed_at' => now()->toIso8601String(),
                'last_error' => null,
            ];

            $this->cache->put($this->cacheKey($provider), $payload, now()->addHours(12));

            return [
                'models' => $payload['models'],
                'source' => 'live',
                'last_refreshed_at' => $payload['last_refreshed_at'],
                'message' => null,
                'last_error' => null,
            ];
        } catch (RequestException|\Throwable $exception) {
            return $this->fallbackCatalog(
                $provider,
                $cached,
                is_array($cached) && filled($cached['models'] ?? null)
                    ? 'Refresh failed, using cached list'
                    : 'No cached models yet',
                $this->sanitizeErrorMessage($providerConfig, $exception->getMessage()),
            );
        }
    }

    /**
     * @param  array<string, mixed>  $providerConfig
     * @return array<int, array<string, mixed>>
     */
    protected function fetchOpenAiCompatibleModels(array $providerConfig): array
    {
        $response = $this->http
            ->acceptJson()
            ->withToken((string) $providerConfig['api_key'])
            ->timeout($this->requestTimeout($providerConfig))
            ->get(rtrim((string) $providerConfig['base_url'], '/').'/models')
            ->throw()
            ->json();

        return collect((array) Arr::get($response, 'data', []))
            ->map(fn (mixed $model): ?array => is_array($model)
                ? $this->normalizeModel(
                    provider: (string) $providerConfig['key'],
                    id: (string) ($model['id'] ?? ''),
                    label: (string) ($model['id'] ?? ''),
                    attributes: [
                        'status' => $model['owned_by'] ?? null,
                    ],
                )
                : null)
            ->filter()
            ->values()
            ->all();
    }

    /**
     * @param  array<string, mixed>  $providerConfig
     * @return array<int, array<string, mixed>>
     */
    protected function fetchGeminiModels(array $providerConfig): array
    {
        $response = $this->http
            ->acceptJson()
            ->timeout($this->requestTimeout($providerConfig))
            ->get('https://generativelanguage.googleapis.com/v1beta/models', [
                'key' => (string) $providerConfig['api_key'],
            ])
            ->throw()
            ->json();

        return collect((array) Arr::get($response, 'models', []))
            ->filter(function (mixed $model): bool {
                return is_array($model)
                    && collect((array) ($model['supportedGenerationMethods'] ?? []))
                        ->contains(fn (mixed $method): bool => in_array($method, ['generateContent', 'generateMessage'], true));
            })
            ->map(fn (array $model): ?array => $this->normalizeModel(
                provider: (string) $providerConfig['key'],
                id: Str::after((string) ($model['name'] ?? ''), 'models/'),
                label: (string) ($model['displayName'] ?? Str::after((string) ($model['name'] ?? ''), 'models/')),
                attributes: [
                    'context_window' => isset($model['inputTokenLimit']) ? (int) $model['inputTokenLimit'] : null,
                    'status' => $model['version'] ?? null,
                ],
            ))
            ->filter()
            ->values()
            ->all();
    }

    /**
     * @param  array<string, mixed>|mixed  $cached
     * @return array<string, mixed>
     */
    protected function fallbackCatalog(string $provider, mixed $cached, string $message, ?string $lastError = null): array
    {
        if (is_array($cached) && filled($cached['models'] ?? null)) {
            return [
                'models' => $cached['models'],
                'source' => 'cache',
                'last_refreshed_at' => $cached['last_refreshed_at'] ?? null,
                'message' => $message,
                'last_error' => $lastError,
            ];
        }

        return $this->defaultCatalog($provider, $message, $lastError);
    }

    /**
     * @return array<string, mixed>
     */
    protected function defaultCatalog(string $provider, ?string $message = null, ?string $lastError = null): array
    {
        return [
            'models' => $this->defaultModels($provider),
            'source' => 'defaults',
            'last_refreshed_at' => null,
            'message' => $message,
            'last_error' => $lastError,
        ];
    }

    /**
     * @param  array<string, mixed>  $providerConfig
     */
    protected function canFetchLive(string $provider, array $providerConfig): bool
    {
        if (! filled($providerConfig['api_key'] ?? null)) {
            return false;
        }

        return true;
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    protected function defaultModels(string $provider): array
    {
        return collect(match ($provider) {
            'groq' => [
                ['id' => 'llama-3.1-8b-instant', 'label' => 'Llama 3.1 8B Instant'],
                ['id' => 'llama-3.3-70b-versatile', 'label' => 'Llama 3.3 70B Versatile'],
                ['id' => 'mixtral-8x7b-32768', 'label' => 'Mixtral 8x7B'],
            ],
            'cerebras' => [
                ['id' => 'llama-3.3-70b', 'label' => 'Llama 3.3 70B'],
                ['id' => 'llama-3.1-8b', 'label' => 'Llama 3.1 8B'],
                ['id' => 'qwen-3-32b', 'label' => 'Qwen 3 32B'],
            ],
            'gemini' => [
                ['id' => 'gemini-2.5-flash', 'label' => 'Gemini 2.5 Flash'],
                ['id' => 'gemini-2.5-flash-lite', 'label' => 'Gemini 2.5 Flash-Lite'],
                ['id' => 'gemini-2.5-pro', 'label' => 'Gemini 2.5 Pro'],
                ['id' => 'gemini-2.0-flash', 'label' => 'Gemini 2.0 Flash'],
            ],
            'openai' => [
                ['id' => 'gpt-4.1-mini', 'label' => 'GPT-4.1 Mini'],
                ['id' => 'gpt-4.1', 'label' => 'GPT-4.1'],
                ['id' => 'gpt-4o-mini', 'label' => 'GPT-4o Mini'],
            ],
            default => [],
        })
            ->map(fn (array $model): array => $this->normalizeModel(
                provider: $provider,
                id: $model['id'],
                label: $model['label'],
            ))
            ->values()
            ->all();
    }

    /**
     * @param  array<int, array<string, mixed>>  $models
     * @return array<int, array<string, mixed>>
     */
    protected function catalogModels(string $provider, array $models): array
    {
        if ($provider !== 'gemini') {
            return $models;
        }

        return collect($this->defaultModels('gemini'))
            ->merge($models)
            ->unique('id')
            ->values()
            ->all();
    }

    /**
     * @param  array<string, mixed>  $attributes
     * @return array<string, mixed>|null
     */
    protected function normalizeModel(string $provider, string $id, string $label, array $attributes = []): ?array
    {
        $modelId = trim($id);

        if ($modelId === '') {
            return null;
        }

        $providerConfig = $this->registry->find($provider) ?? [];
        $capabilities = (array) ($providerConfig['capabilities'] ?? []);

        return [
            'id' => $modelId,
            'label' => trim($label) !== '' ? $label : $modelId,
            'provider' => $provider,
            'supports_json_schema' => (bool) ($attributes['supports_json_schema'] ?? $capabilities['supports_json_schema'] ?? false),
            'supports_json_object' => (bool) ($attributes['supports_json_object'] ?? $capabilities['supports_json_object'] ?? false),
            'supports_tool_calls' => (bool) ($attributes['supports_tool_calls'] ?? $capabilities['supports_tool_calls'] ?? false),
            'context_window' => isset($attributes['context_window']) ? (int) $attributes['context_window'] : null,
            'status' => $attributes['status'] ?? null,
        ];
    }

    /**
     * @param  array<string, mixed>  $providerConfig
     */
    protected function requestTimeout(array $providerConfig): int
    {
        return max(5, min(30, (int) ($providerConfig['timeout'] ?? config('template_ai.request_timeout', 15))));
    }

    protected function cacheKey(string $provider): string
    {
        return "template_ai:models:{$provider}";
    }

    /**
     * @param  array<string, mixed>  $providerConfig
     */
    protected function sanitizeErrorMessage(array $providerConfig, string $message): string
    {
        $sanitized = $message;
        $secret = trim((string) ($providerConfig['api_key'] ?? ''));

        if ($secret !== '') {
            $sanitized = str_replace($secret, '[redacted]', $sanitized);
        }

        return preg_replace('/([?&]key=)[^&\s]+/i', '$1[redacted]', $sanitized) ?? $sanitized;
    }
}
