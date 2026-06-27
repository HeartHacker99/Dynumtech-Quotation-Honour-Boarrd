<?php

namespace App\Services\AI;

use App\Services\AI\Exceptions\TemplateAiException;
use Illuminate\Contracts\Cache\Repository as CacheRepository;
use Illuminate\Support\Carbon;

class ProviderHealthStore
{
    public function __construct(
        protected CacheRepository $cache,
    ) {}

    /**
     * @return array<string, mixed>
     */
    public function get(string $provider): array
    {
        return array_merge([
            'status' => 'unknown',
            'failure_count' => 0,
            'last_failure_at' => null,
            'cooldown_until' => null,
            'last_success_at' => null,
            'last_error_class' => null,
            'last_error_message' => null,
            'config_hash' => null,
        ], $this->cache->get($this->key($provider), []));
    }

    public function recordSuccess(string $provider): void
    {
        $state = $this->get($provider);
        $state['status'] = 'healthy';
        $state['failure_count'] = 0;
        $state['last_success_at'] = now()->toIso8601String();
        $state['cooldown_until'] = null;
        $state['last_error_class'] = null;
        $state['last_error_message'] = null;

        $this->cache->forever($this->key($provider), $state);
    }

    /**
     * @param  array<string, int>  $cooldowns
     */
    public function recordFailure(string $provider, TemplateAiException $exception, array $cooldowns, ?string $configHash = null): void
    {
        $state = $this->get($provider);
        $state['failure_count'] = (int) $state['failure_count'] + 1;
        $state['last_failure_at'] = now()->toIso8601String();
        $state['last_error_class'] = $exception->errorClass();
        $state['last_error_message'] = $exception->getMessage();
        $state['config_hash'] = $configHash;

        if ($this->shouldCooldown($exception->errorClass())) {
            $cooldownSeconds = max(0, (int) ($cooldowns[$exception->errorClass()] ?? $cooldowns['unknown'] ?? 180));
            $state['cooldown_until'] = $cooldownSeconds > 0
                ? now()->addSeconds($cooldownSeconds)->toIso8601String()
                : null;
            $state['status'] = $exception->errorClass() === 'auth_invalid' ? 'auth_invalid' : 'cooldown';
        } else {
            $state['cooldown_until'] = null;
            $state['status'] = $exception->errorClass();
        }

        $this->cache->forever($this->key($provider), $state);
    }

    public function clear(string $provider): void
    {
        $this->cache->forget($this->key($provider));
    }

    /**
     * @param  array<string, mixed>  $state
     */
    public function isCoolingDown(array $state): bool
    {
        if (! is_string($state['cooldown_until'] ?? null) || $state['cooldown_until'] === '') {
            return false;
        }

        return Carbon::parse($state['cooldown_until'])->isFuture();
    }

    protected function key(string $provider): string
    {
        return "ai_provider_health:{$provider}";
    }

    protected function shouldCooldown(string $errorClass): bool
    {
        return in_array($errorClass, [
            'rate_limited',
            'quota_exhausted',
            'timeout',
            'upstream_unavailable',
            'auth_invalid',
            'ssl_verification_failed',
            'provider_network_error',
            'provider_5xx_error',
        ], true);
    }
}
