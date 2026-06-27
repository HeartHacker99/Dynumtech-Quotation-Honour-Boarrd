<?php

namespace App\Services\AI;

use Illuminate\Contracts\Cache\Repository as CacheRepository;
use Illuminate\Support\Carbon;

class ProviderStatsStore
{
    public function __construct(
        protected CacheRepository $cache,
    ) {}

    public function recordAttempt(string $provider, bool $successful, int $latencyMs): void
    {
        $key = $this->dailyKey($provider);
        $current = $this->cache->get($key, [
            'requests_today' => 0,
            'successes_today' => 0,
            'failures_today' => 0,
            'latency_total_ms' => 0,
            'latency_samples' => 0,
        ]);

        $current['requests_today'] = (int) ($current['requests_today'] ?? 0) + 1;
        $current[$successful ? 'successes_today' : 'failures_today'] = (int) ($current[$successful ? 'successes_today' : 'failures_today'] ?? 0) + 1;
        $current['latency_total_ms'] = (int) ($current['latency_total_ms'] ?? 0) + max(0, $latencyMs);
        $current['latency_samples'] = (int) ($current['latency_samples'] ?? 0) + 1;

        $this->cache->put($key, $current, now()->endOfDay());
    }

    /**
     * @param  array<string, mixed>  $health
     * @return array<string, mixed>
     */
    public function summary(string $provider, array $health, ProviderHealthStore $healthStore): array
    {
        $stats = $this->cache->get($this->dailyKey($provider), []);
        $samples = max(0, (int) ($stats['latency_samples'] ?? 0));

        return [
            'app' => [
                'requests_today' => (int) ($stats['requests_today'] ?? 0),
                'successes_today' => (int) ($stats['successes_today'] ?? 0),
                'failures_today' => (int) ($stats['failures_today'] ?? 0),
                'average_latency_ms' => $samples > 0
                    ? (int) round(((int) ($stats['latency_total_ms'] ?? 0)) / $samples)
                    : null,
                'last_success_at' => $health['last_success_at'] ?? null,
                'last_failure_at' => $health['last_failure_at'] ?? null,
                'current_health' => $health['status'] ?? 'unknown',
                'cooldown_active' => $healthStore->isCoolingDown($health),
                'last_provider_error_class' => $health['last_error_class'] ?? null,
            ],
            'provider' => [
                'available' => false,
                'current_usage' => null,
                'current_limit' => null,
                'estimated_remaining' => null,
                'billing_hint' => null,
                'last_synced_at' => null,
                'message' => 'Provider usage data unavailable',
            ],
        ];
    }

    protected function dailyKey(string $provider): string
    {
        return 'template_ai:provider_stats:'.$provider.':'.Carbon::now()->toDateString();
    }
}
