<?php

namespace App\Services\AI;

use App\Services\AI\Editor\HonourBoardPlanValidator;
use App\Services\AI\Editor\AiClarificationResponseBuilder;
use App\Services\AI\Editor\UniversalAiPlanContract;
use App\Services\AI\Exceptions\TemplateAiException;
use Illuminate\Support\Facades\Log;

class ProviderRouter
{
    public function __construct(
        protected TemplateAiProviderRegistry $registry,
        protected TemplateAiProviderManager $providerManager,
        protected ProviderHealthStore $healthStore,
        protected ProviderStatsStore $statsStore,
        protected UniversalAiPlanContract $responseContract,
        protected HonourBoardPlanValidator $planValidator,
        protected AiClarificationResponseBuilder $clarificationResponseBuilder,
    ) {}

    /**
     * @param  array<string, mixed>  $context
     * @param  array<string, mixed>  $intent
     * @return array<string, mixed>
     */
    public function generateEditorActions(array $context, string $prompt, array $intent = []): array
    {
        $router = $this->registry->routerSettings();

        if (! $router['enabled']) {
            throw new TemplateAiException('Template AI is disabled in admin settings.', 'bad_request', false);
        }

        $candidates = $this->candidateProviders($router);
        Log::info('AI provider routing started.', [
            'main_provider' => $router['default_provider'] ?? null,
            'router_enabled' => (bool) ($router['router_enabled'] ?? false),
            'router_strategy' => $router['router_strategy'] ?? null,
            'candidate_providers' => array_values(array_map(
                static fn (array $provider): string => (string) ($provider['key'] ?? ''),
                $candidates,
            )),
        ]);
        $attempts = [];
        $skippedProviders = [];
        $cooldownReasons = [];
        $validationErrors = [];
        $notConfiguredProviders = [];
        $maxAttempts = min(max(1, (int) $router['max_provider_attempts']), max(1, count($candidates)));
        $attemptedProviders = 0;
        $lastException = null;

        foreach ($candidates as $provider) {
            if ($attemptedProviders >= $maxAttempts) {
                break;
            }

            if (! $this->registry->supportsStructuredJson($provider)) {
                $skippedProviders[] = [
                    'provider' => $provider['key'],
                    'reason' => 'unsupported_feature',
                    'failure_category' => 'setup_needed',
                ];

                continue;
            }

            $health = $this->healthStore->get($provider['key']);
            $skipReason = $this->skipReason($provider, $health);

            if ($skipReason !== null) {
                if ($skipReason === 'not_configured' && (($router['router_enabled'] ?? true) === false || $router['router_strategy'] === 'single_provider')) {
                    throw new TemplateAiException(
                        "{$provider['label']} provider is not configured. Missing: ".implode(', ', $provider['missing_config'] ?? []).'.',
                        'provider_not_configured',
                        false,
                        $provider['key'],
                    );
                }

                $skippedProviders[] = [
                    'provider' => $provider['key'],
                    'reason' => $skipReason,
                    'failure_category' => $skipReason === 'cooldown' ? 'provider_failure' : 'setup_needed',
                ];

                if ($skipReason === 'not_configured') {
                    $notConfiguredProviders[] = $provider;
                }

                if ($skipReason === 'cooldown') {
                    $cooldownReasons[$provider['key']] = (string) ($health['last_error_class'] ?? 'cooldown');
                }

                continue;
            }

            $attemptedProviders++;

            try {
                Log::info('AI provider attempt starting.', [
                    'provider' => $provider['key'],
                    'main_provider' => $router['default_provider'] ?? null,
                    'fallback_mode' => $this->fallbackModeLabel($router),
                ]);
                $result = $this->generateForProvider($provider, $context, $prompt, $intent, $attempts);

                $this->healthStore->recordSuccess($provider['key']);
                $this->statsStore->recordAttempt(
                    $provider['key'],
                    true,
                    $result['latency_ms'],
                );
                Log::info('AI provider attempt succeeded.', [
                    'provider' => $provider['key'],
                    'fallback_mode' => $this->fallbackModeLabel($router),
                ]);

                return [
                    'provider' => $provider['key'],
                    'provider_used' => $provider['key'],
                    'provider_attempts' => $attempts,
                    'provider_repair_used' => (bool) ($result['provider_repair_used'] ?? false),
                    'provider_output_coerced' => (bool) ($result['provider_output_coerced'] ?? false),
                    'coercion_reason' => $result['coercion_reason'] ?? null,
                    'coerced_selector' => $result['coerced_selector'] ?? null,
                    'raw_payload' => $result['raw_payload'] ?? null,
                    'payload' => $result['payload'],
                    'attempts' => $attempts,
                    'skipped_providers' => $skippedProviders,
                    'cooldown_reasons' => $cooldownReasons,
                    'validation_errors' => $validationErrors,
                    'failure_category' => null,
                ];
            } catch (TemplateAiException $exception) {
                $lastException = $exception->withProvider($provider['key']);
                $failureCategory = $this->failureCategoryFor($lastException);
                $shouldCooldown = $this->shouldRecordHealthFailure($lastException);

                Log::warning('AI provider attempt failed.', [
                    'provider' => $provider['key'],
                    'error_class' => $lastException->errorClass(),
                    'retryable' => $lastException->isRetryable(),
                    'fallback_mode' => $this->fallbackModeLabel($router),
                    'will_try_backup' => $this->shouldFailover($router, $lastException),
                ]);

                if ($shouldCooldown) {
                    $this->healthStore->recordFailure(
                        $provider['key'],
                        $lastException,
                        $this->registry->cooldowns(),
                        (string) $provider['config_hash'],
                    );
                    $cooldownReasons[$provider['key']] = $lastException->errorClass();
                }
                $this->statsStore->recordAttempt(
                    $provider['key'],
                    false,
                    0,
                );

                $validationErrors = array_values(array_unique(array_merge(
                    $validationErrors,
                    $this->validationErrorsFromException($lastException),
                )));

                $attempts[] = [
                    'provider' => $provider['key'],
                    'status' => $failureCategory === 'validation_failure' ? 'invalid_plan' : 'failed',
                    'reason' => $lastException->errorClass(),
                    'failure_category' => $failureCategory,
                    'cooldown_applied' => $shouldCooldown,
                    'cooldown_reason' => $shouldCooldown ? $lastException->errorClass() : null,
                    'validation_errors' => $this->validationErrorsFromException($lastException),
                ];

                if (! $this->shouldFailover($router, $lastException)) {
                    throw $lastException->withDiagnostics([
                        'provider_attempts' => $attempts,
                        'skipped_providers' => $skippedProviders,
                        'cooldown_reasons' => $cooldownReasons,
                        'validation_errors' => $validationErrors,
                        'failure_category' => $failureCategory,
                    ]);
                }
            }
        }

        if ($lastException === null && $notConfiguredProviders !== []) {
            $first = $notConfiguredProviders[0];

            throw new TemplateAiException(
                "{$first['label']} provider is not configured. Add an API key in Super Admin AI settings.",
                'provider_not_configured',
                false,
                $first['key'],
            );
        }

        if ($lastException) {
            throw $lastException->withDiagnostics([
                'provider_attempts' => $attempts,
                'skipped_providers' => $skippedProviders,
                'cooldown_reasons' => $cooldownReasons,
                'validation_errors' => $validationErrors,
                'failure_category' => $this->failureCategoryFor($lastException),
            ]);
        }

        throw new TemplateAiException(
            'No enabled AI providers are currently available.',
            'upstream_unavailable',
            true,
            null,
            null,
            null,
            [
                'provider_attempts' => $attempts,
                'skipped_providers' => $skippedProviders,
                'cooldown_reasons' => $cooldownReasons,
                'validation_errors' => $validationErrors,
                'failure_category' => 'provider_failure',
            ],
        );
    }

    /**
     * @param  array<string, mixed>  $provider
     * @param  array<string, mixed>  $context
     * @param  array<string, mixed>  $intent
     * @param  array<int, array<string, mixed>>  $attempts
     * @return array{payload:array<string,mixed>,latency_ms:int}
     */
    protected function generateForProvider(array $provider, array $context, string $prompt, array $intent, array &$attempts): array
    {
        $providerKey = (string) $provider['key'];
        $retryPrompt = $prompt;
        $lastException = null;
        $repairUsed = false;
        $validationErrors = [];
        $validationWarnings = [];
        $originalValidationErrors = [];

        for ($try = 0; $try < 2; $try++) {
            $startedAt = microtime(true);

            try {
                $rawPayload = $this->providerManager
                    ->resolve($providerKey)
                    ->generateEditorActions($context, $retryPrompt);

                $normalized = $this->responseContract->normalize(is_array($rawPayload) ? $rawPayload : [], $context, $retryPrompt);
                $validation = $this->planValidator->validate($normalized, $context, [], $retryPrompt);
                $validationErrors = $validation['errors'];
                $validationWarnings = $validation['warnings'];
                $repairUsed = $repairUsed || $try > 0;

                $attempts[] = [
                    'provider' => $providerKey,
                    'status' => $validation['valid'] ? 'succeeded' : 'invalid_plan',
                    'try' => $try + 1,
                    'latency_ms' => (int) round((microtime(true) - $startedAt) * 1000),
                    'validation_errors' => $validation['errors'],
                    'validation_warnings' => $validation['warnings'],
                    'failure_category' => $validation['valid'] ? null : 'validation_failure',
                    'cooldown_applied' => false,
                ];

                if ($validation['valid']) {
                    $diagnostics = array_merge(
                        is_array($normalized['diagnostics'] ?? null) ? $normalized['diagnostics'] : [],
                        [
                            'provider_used' => $providerKey,
                            'provider_attempts' => $attempts,
                            'attempts' => $attempts,
                            'provider_repair_used' => $repairUsed,
                            'validation_errors' => $validationErrors,
                            'validation_warnings' => $validationWarnings,
                            'failure_category' => null,
                            'final_response_type' => $normalized['response_type'] ?? null,
                            'final_action_count' => is_array($normalized['actions'] ?? null) ? count($normalized['actions']) : 0,
                        ],
                    );

                    return [
                        'provider' => $providerKey,
                        'provider_used' => $providerKey,
                        'provider_attempts' => $attempts,
                        'provider_repair_used' => $repairUsed,
                        'raw_payload' => $rawPayload,
                        'payload' => array_merge($normalized, [
                            'provider_used' => $providerKey,
                            'provider_attempts' => $attempts,
                            'provider_repair_used' => $repairUsed,
                            'diagnostics' => $diagnostics,
                        ]),
                        'latency_ms' => (int) round((microtime(true) - $startedAt) * 1000),
                    ];
                }

                if ($originalValidationErrors === []) {
                    $originalValidationErrors = $validationErrors;
                }

                if ($try === 0) {
                    $repairUsed = true;
                    $retryPrompt = $this->planValidator->buildRetryPrompt($prompt, $validation, is_array($normalized) ? $normalized : [], $context);
                    continue;
                }

                $coerced = $this->planValidator->coerceTargetlessStyleResponse(
                    is_array($normalized) ? $normalized : [],
                    $context,
                    $prompt,
                );

                if (is_array($coerced)) {
                    $coercedValidation = $this->planValidator->validate($coerced, $context, [], $prompt);

                    if ($coercedValidation['valid']) {
                        $diagnostics = array_merge(
                            is_array($coerced['diagnostics'] ?? null) ? $coerced['diagnostics'] : [],
                            [
                                'provider_used' => $providerKey,
                                'provider_attempts' => $attempts,
                                'attempts' => $attempts,
                                'provider_repair_used' => $repairUsed,
                                'provider_output_coerced' => true,
                                'coercion_reason' => $coerced['coercion_reason'] ?? null,
                                'coerced_selector' => $coerced['coerced_selector'] ?? null,
                                'validation_errors' => $coercedValidation['errors'],
                                'validation_warnings' => $coercedValidation['warnings'],
                                'failure_category' => null,
                                'final_response_type' => $coerced['response_type'] ?? null,
                                'final_action_count' => is_array($coerced['actions'] ?? null) ? count($coerced['actions']) : 0,
                            ],
                        );

                        return [
                            'provider' => $providerKey,
                            'provider_used' => $providerKey,
                            'provider_attempts' => $attempts,
                            'provider_repair_used' => $repairUsed,
                            'provider_output_coerced' => true,
                            'coercion_reason' => $coerced['coercion_reason'] ?? null,
                            'coerced_selector' => $coerced['coerced_selector'] ?? null,
                            'raw_payload' => $rawPayload,
                            'payload' => array_merge($coerced, [
                                'provider_used' => $providerKey,
                                'provider_attempts' => $attempts,
                                'provider_repair_used' => $repairUsed,
                                'provider_output_coerced' => true,
                                'coercion_reason' => $coerced['coercion_reason'] ?? null,
                                'coerced_selector' => $coerced['coerced_selector'] ?? null,
                                'diagnostics' => $diagnostics,
                            ]),
                            'latency_ms' => (int) round((microtime(true) - $startedAt) * 1000),
                        ];
                    }
                }

                throw new TemplateAiException(
                    'The AI response could not be validated.',
                    'bad_request',
                    false,
                    $providerKey,
                    null,
                    null,
                    [
                        'provider_attempts' => $attempts,
                        'provider_used' => $providerKey,
                        'provider_repair_used' => $repairUsed,
                        'validation_errors' => $originalValidationErrors !== [] ? $originalValidationErrors : $validationErrors,
                        'validation_warnings' => $validationWarnings,
                        'failure_category' => 'validation_failure',
                    ],
                );
            } catch (TemplateAiException $exception) {
                $latencyMs = (int) round((microtime(true) - $startedAt) * 1000);
                $lastException = $exception->withProvider($providerKey);

                $attempts[] = [
                    'provider' => $providerKey,
                    'status' => 'failed',
                    'try' => $try + 1,
                    'latency_ms' => $latencyMs,
                    'reason' => $lastException->errorClass(),
                    'failure_category' => 'provider_failure',
                    'cooldown_applied' => false,
                ];

                if ($try === 0 && $this->shouldRetrySameProvider($lastException)) {
                    $retryPrompt = $this->planValidator->buildRetryPrompt($prompt, [
                        'errors' => [$lastException->getMessage()],
                    ], []);

                    continue;
                }

                break;
            }
        }

        if ($lastException instanceof TemplateAiException) {
            throw $lastException->withDiagnostics([
                'validation_errors' => $originalValidationErrors !== [] ? $originalValidationErrors : $validationErrors,
                'validation_warnings' => $validationWarnings,
                'failure_category' => $this->failureCategoryFor($lastException),
                'provider_used' => $providerKey,
                'provider_repair_used' => $repairUsed,
            ]);
        }

        throw new TemplateAiException(
            'The AI response could not be validated.',
            'bad_request',
            false,
            $providerKey,
            null,
            null,
            [
                'validation_errors' => $originalValidationErrors !== [] ? $originalValidationErrors : $validationErrors,
                'failure_category' => 'validation_failure',
                'provider_used' => $providerKey,
                'provider_repair_used' => $repairUsed,
            ],
        );
    }

    /**
     * @param  array<string, mixed>  $router
     * @return array<int, array<string, mixed>>
     */
    protected function candidateProviders(array $router): array
    {
        $all = $this->registry->enabledInPriorityOrder();

        if (($router['router_enabled'] ?? true) === false || ($router['router_strategy'] ?? 'priority_failover') === 'single_provider') {
            $default = collect($all)->firstWhere('key', $router['default_provider']);

            return $default ? [$default] : [];
        }

        $defaultKey = (string) ($router['default_provider'] ?? '');

        if ($defaultKey === '') {
            return $all;
        }

        $default = collect($all)->firstWhere('key', $defaultKey);

        if (! is_array($default)) {
            return $all;
        }

        return array_values(array_merge(
            [$default],
            collect($all)
                ->reject(fn (array $provider): bool => (string) ($provider['key'] ?? '') === $defaultKey)
                ->values()
                ->all(),
        ));
    }

    /**
     * @param  array<string, mixed>  $provider
     * @param  array<string, mixed>  $health
     */
    protected function skipReason(array $provider, array $health): ?string
    {
        if (! $provider['enabled']) {
            return 'disabled';
        }

        if (! ($provider['is_configured'] ?? false)) {
            return 'not_configured';
        }

        if (
            ($health['status'] ?? null) === 'auth_invalid'
            && filled($health['config_hash'] ?? null)
            && $health['config_hash'] === $provider['config_hash']
        ) {
            return 'auth_invalid';
        }

        if ($this->healthStore->isCoolingDown($health)) {
            return 'cooldown';
        }

        return null;
    }

    /**
     * @param  array<string, mixed>  $router
     */
    protected function shouldFailover(array $router, TemplateAiException $exception): bool
    {
        if (($router['router_enabled'] ?? true) === false) {
            return false;
        }

        if (($router['router_strategy'] ?? 'priority_failover') !== 'priority_failover') {
            return false;
        }

        return $exception->isRetryable();
    }

    protected function shouldRecordHealthFailure(TemplateAiException $exception): bool
    {
        return in_array($exception->errorClass(), [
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

    protected function shouldRetrySameProvider(TemplateAiException $exception): bool
    {
        return in_array($exception->errorClass(), ['unknown', 'unsupported_feature', 'bad_request'], true)
            || str_contains(strtolower($exception->getMessage()), 'invalid json')
            || str_contains(strtolower($exception->getMessage()), 'empty response');
    }

    protected function failureCategoryFor(TemplateAiException $exception): string
    {
        return $this->shouldRecordHealthFailure($exception)
            ? 'provider_failure'
            : 'validation_failure';
    }

    /**
     * @return array<int, string>
     */
    protected function validationErrorsFromException(TemplateAiException $exception): array
    {
        $diagnostics = $exception->diagnostics();

        if (! is_array($diagnostics['validation_errors'] ?? null)) {
            return [];
        }

        return array_values(array_filter(
            array_map(
                static fn (mixed $error): string => trim((string) $error),
                $diagnostics['validation_errors'],
            ),
            static fn (string $error): bool => $error !== '',
        ));
    }

    /**
     * @param  array<string, mixed>  $router
     */
    protected function fallbackModeLabel(array $router): string
    {
        if (($router['router_enabled'] ?? true) === false || ($router['router_strategy'] ?? 'priority_failover') === 'single_provider') {
            return 'main-only';
        }

        return 'main-then-backup';
    }
}
