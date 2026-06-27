<?php

namespace App\Services\AI\Editor;

use App\Models\TemplateAiSetting;
use App\Models\User;
use App\Services\AI\Exceptions\TemplateAiException;
use App\Services\AI\ProviderRouter;
use App\Support\Boards\BoardProfileNormalizer;
use Illuminate\Support\Arr;

class TemplateAiPlanner
{
    public function __construct(
        protected TemplateAiContextBuilder $contextBuilder,
        protected ProviderRouter $providerRouter,
        protected TemplateAiIntentInterpreter $intentInterpreter,
        protected UniversalEditorAiPlanner $universalPlanner,
        protected TemplateSelectionService $templateSelectionService,
    ) {}

    /**
     * @param  array<string, mixed>  $snapshot
     * @return array<string, mixed>
     */
    public function plan(?User $user, string $prompt, array $snapshot): array
    {
        if (! TemplateAiSetting::current()->enabled) {
            return $this->finalizePayload([
                'summary' => '',
                'response_type' => 'unsupported',
                'mode' => 'unsupported',
                'actions' => [],
                'warnings' => ['Template AI is disabled in admin settings.'],
                'rejected_reason' => 'Template AI is disabled in admin settings.',
                'provider_used' => null,
                'provider_attempts' => [],
                'provider_repair_used' => false,
                'ai_execution_source' => null,
                'mock_mode' => false,
                'code' => 'ai_provider_disabled',
            ], [], []);
        }

        $context = $this->contextBuilder->build($user, $snapshot);
        $intent = $this->intentInterpreter->interpret($prompt, $context);

        if (
            ($intent['operation'] ?? null) === 'divider_style' &&
            is_array($intent['actions'] ?? null) &&
            $intent['actions'] !== []
        ) {
            $fallback = $this->buildDeterministicFallback(
                $user,
                $prompt,
                $context,
                $intent,
                [
                    'provider_used' => null,
                    'provider_attempts' => [],
                    'provider_repair_used' => false,
                    'ai_execution_source' => 'deterministic_intent',
                    'fallback_reason' => 'divider_style_deterministic_intent',
                ],
            );

            if ($fallback !== null) {
                return $this->finalizePayload($fallback, $intent, $context);
            }
        }

        if (
            ($intent['operation'] ?? null) === 'logo_arrangement' &&
            is_array($intent['actions'] ?? null) &&
            $intent['actions'] !== []
        ) {
            $fallback = $this->buildDeterministicFallback(
                $user,
                $prompt,
                $context,
                $intent,
                [
                    'provider_used' => null,
                    'provider_attempts' => [],
                    'provider_repair_used' => false,
                    'ai_execution_source' => 'deterministic_intent',
                    'fallback_reason' => 'logo_arrangement_deterministic_intent',
                ],
            );

            if ($fallback !== null) {
                return $this->finalizePayload($fallback, $intent, $context);
            }
        }

        if (TemplateAiSetting::current()->mock_mode) {
            $fallback = $this->buildDeterministicFallback($user, $prompt, $context, $intent, [
                'provider_used' => null,
                'provider_attempts' => [],
                'provider_repair_used' => false,
                'ai_execution_source' => 'mock_mode',
            ]);

            if ($fallback !== null) {
                $fallback['diagnostics'] = array_merge(
                    is_array($fallback['diagnostics'] ?? null) ? $fallback['diagnostics'] : [],
                    [
                        'ai_execution_source' => 'mock_mode',
                        'fallback_reason' => 'mock_mode_deterministic_intent',
                    ],
                );
                $fallback['operation_mode'] = (string) ($fallback['operation_mode'] ?? $intent['operation_mode'] ?? $intent['mode'] ?? 'edit_canvas');
                if (($fallback['response_type'] ?? null) === 'action_plan') {
                    $fallback['response_type'] = 'action_list';
                }

                return $this->universalPlanner->plan(
                    $prompt,
                    $context,
                    $fallback,
                    [
                        'provider_used' => null,
                        'provider_attempts' => [],
                        'provider_repair_used' => false,
                        'provider_output_coerced' => false,
                        'operation_mode' => (string) ($fallback['operation_mode'] ?? $intent['operation_mode'] ?? $intent['mode'] ?? 'edit_canvas'),
                        'ai_execution_source' => 'mock_mode',
                        'mock_mode' => true,
                    ],
                );
            }

            $intent['provider_used'] = null;
            $intent['provider_attempts'] = [];
            $intent['provider_repair_used'] = false;
            $intent['provider_output_coerced'] = false;
            $intent['ai_execution_source'] = 'mock_mode';
            $intent['mock_mode'] = true;
            $intent['diagnostics'] = array_merge(
                is_array($intent['diagnostics'] ?? null) ? $intent['diagnostics'] : [],
                [
                    'ai_execution_source' => 'mock_mode',
                    'fallback_reason' => 'mock_mode_intent_passthrough',
                ],
            );
            $intent['operation_mode'] = (string) ($intent['operation_mode'] ?? $intent['mode'] ?? 'edit_canvas');
            if (in_array((string) ($intent['response_type'] ?? ''), ['', 'action_plan', 'edit_canvas'], true)) {
                $intent['response_type'] = 'action_list';
            }

            return $this->universalPlanner->plan(
                $prompt,
                $context,
                $intent,
                [
                    'provider_used' => null,
                    'provider_attempts' => [],
                    'provider_repair_used' => false,
                    'provider_output_coerced' => false,
                    'operation_mode' => (string) ($intent['operation_mode'] ?? $intent['mode'] ?? 'edit_canvas'),
                    'ai_execution_source' => 'mock_mode',
                    'mock_mode' => true,
                ],
            );
        }

        try {
            $routed = $this->providerRouter->generateEditorActions($context, $prompt, $intent);
        } catch (TemplateAiException $exception) {
            report($exception);
            $exceptionDiagnostics = $exception->diagnostics();
            $providerAttempts = is_array($exceptionDiagnostics['provider_attempts'] ?? null) ? $exceptionDiagnostics['provider_attempts'] : [];
            $providerUsed = $providerAttempts !== []
                ? (
                    $exception->provider()
                    ?: (is_string($exceptionDiagnostics['provider_used'] ?? null) ? $exceptionDiagnostics['provider_used'] : null)
                )
                : null;

            $fallback = $this->buildDeterministicFallback($user, $prompt, $context, $intent, $exceptionDiagnostics);

            if ($fallback !== null) {
                return $this->finalizePayload($fallback, $intent, $context);
            }

            return $this->failurePayload(
                $exception,
                $providerUsed,
                $providerAttempts,
                array_merge($exceptionDiagnostics, [
                    'provider_used' => $providerUsed,
                    'provider_attempts' => $providerAttempts,
                ]),
            );
        }

        $routedPayload = is_array($routed['payload'] ?? null) ? $routed['payload'] : [];
        $final = $this->universalPlanner->plan(
            $prompt,
            $context,
            $routedPayload,
            [
                'provider_used' => $routed['provider'] ?? null,
                'provider_attempts' => $routed['attempts'] ?? [],
                'provider_repair_used' => (bool) ($routed['provider_repair_used'] ?? false),
                'provider_output_coerced' => (bool) ($routed['provider_output_coerced'] ?? false),
                'coercion_reason' => $routed['coercion_reason'] ?? null,
                'coerced_selector' => $routed['coerced_selector'] ?? null,
                'skipped_providers' => $routed['skipped_providers'] ?? [],
                'cooldown_reasons' => $routed['cooldown_reasons'] ?? [],
                'validation_errors' => $routed['validation_errors'] ?? [],
                'failure_category' => $routed['failure_category'] ?? null,
                'ai_execution_source' => 'provider',
                'mock_mode' => false,
            ],
        );

        if (
            is_array($intent['actions'] ?? null) &&
            ($intent['actions'] !== []) &&
            is_array($final['actions'] ?? null) &&
            $final['actions'] === [] &&
            ! in_array((string) ($final['response_type'] ?? ''), ['fabric_patch', 'full_canvas_json'], true)
        ) {
            $fallback = $this->buildDeterministicFallback(
                $user,
                $prompt,
                $context,
                $intent,
                array_merge($routed, [
                    'provider_used' => $routed['provider'] ?? null,
                    'provider_attempts' => $routed['attempts'] ?? [],
                    'fallback_reason' => 'empty_provider_action_list_deterministic_intent',
                ]),
            );

            if ($fallback !== null) {
                return $this->finalizePayload($fallback, $intent, $context);
            }
        }

        if (
            ($final['response_type'] ?? null) === 'needs_clarification'
            && in_array((string) ($intent['mode'] ?? ''), ['create_new_template'], true)
        ) {
            $clarificationOverride = $this->buildDeterministicFallback(
                $user,
                $prompt,
                $context,
                $intent,
                array_merge($routed, [
                    'provider_used' => $routed['provider'] ?? null,
                    'provider_attempts' => $routed['attempts'] ?? [],
                ]),
            );

            if ($clarificationOverride !== null) {
                $clarificationOverride['diagnostics'] = array_merge(
                    is_array($clarificationOverride['diagnostics'] ?? null) ? $clarificationOverride['diagnostics'] : [],
                    [
                        'fallback_reason' => 'provider_clarification_overridden_for_create_request',
                        'provider_response_type' => $final['response_type'] ?? null,
                    ],
                );

                return $this->finalizePayload($clarificationOverride, $intent, $context);
            }
        }

        $final['provider_used'] = $routed['provider'] ?? null;
        $final['provider_attempts'] = $routed['attempts'] ?? [];
        $final['provider_repair_used'] = (bool) ($routed['provider_repair_used'] ?? false);
        $final['provider_output_coerced'] = (bool) ($routed['provider_output_coerced'] ?? false);
        $final['coercion_reason'] = $routed['coercion_reason'] ?? null;
        $final['coerced_selector'] = $routed['coerced_selector'] ?? null;
        $final['skipped_providers'] = $routed['skipped_providers'] ?? [];
        $final['cooldown_reasons'] = $routed['cooldown_reasons'] ?? [];
        $final['validation_errors'] = $routed['validation_errors'] ?? [];
        $final['failure_category'] = $routed['failure_category'] ?? null;
        $final['ai_execution_source'] = 'provider';
        $final['mock_mode'] = false;

        if (app()->isLocal() || config('app.debug')) {
            $final['diagnostics'] = array_merge(is_array($final['diagnostics'] ?? null) ? $final['diagnostics'] : [], [
                'provider_used' => $final['provider_used'],
                'provider_attempts' => $final['provider_attempts'],
                'attempts' => $final['provider_attempts'],
                'provider_repair_used' => $final['provider_repair_used'],
                'provider_output_coerced' => $final['provider_output_coerced'],
                'coercion_reason' => $final['coercion_reason'],
                'coerced_selector' => $final['coerced_selector'],
                'skipped_providers' => $final['skipped_providers'],
                'cooldown_reasons' => $final['cooldown_reasons'],
                'validation_errors' => $final['validation_errors'],
                'failure_category' => $final['failure_category'],
            ]);
        }

        if (
            ($final['rejected_reason'] ?? null) !== null &&
            (string) ($final['failure_category'] ?? '') === 'provider_failure'
        ) {
            $fallback = $this->buildDeterministicFallback(
                $user,
                $prompt,
                $context,
                $intent,
                array_merge($routed, [
                    'provider_used' => $routed['provider'] ?? null,
                    'provider_attempts' => $routed['attempts'] ?? [],
                ]),
            );

            if ($fallback !== null) {
                $fallback['diagnostics'] = array_merge(
                    is_array($fallback['diagnostics'] ?? null) ? $fallback['diagnostics'] : [],
                    [
                        'fallback_reason' => 'provider_failure_deterministic_fallback',
                        'provider_response_type' => $final['response_type'] ?? null,
                    ],
                );

                return $this->finalizePayload($fallback, $intent, $context);
            }
        }

        return $this->finalizePayload($final, $intent, $context);
    }

    protected function failurePayload(TemplateAiException $exception, ?string $providerUsed, array $providerAttempts, array $diagnostics): array
    {
        $failureCategory = (string) ($diagnostics['failure_category'] ?? '');
        $code = $this->publicCodeFor($exception, $failureCategory);
        $message = $this->publicMessageFor($exception, $failureCategory);

        return [
            'summary' => '',
            'response_type' => 'unsupported',
            'mode' => 'unsupported',
            'actions' => [],
            'warnings' => [$message],
            'rejected_reason' => $message,
            'code' => $code,
            'provider_used' => $providerUsed,
            'provider_attempts' => $providerAttempts,
            'provider_repair_used' => (bool) ($diagnostics['provider_repair_used'] ?? false),
            'provider_output_coerced' => (bool) ($diagnostics['provider_output_coerced'] ?? false),
            'coercion_reason' => $diagnostics['coercion_reason'] ?? null,
            'coerced_selector' => $diagnostics['coerced_selector'] ?? null,
            'skipped_providers' => $diagnostics['skipped_providers'] ?? [],
            'cooldown_reasons' => $diagnostics['cooldown_reasons'] ?? [],
            'validation_errors' => $diagnostics['validation_errors'] ?? [],
            'failure_category' => $failureCategory ?: null,
            'ai_execution_source' => 'provider',
            'mock_mode' => false,
            'diagnostics' => array_merge($diagnostics, [
                'provider_used' => $providerUsed,
                'provider_attempts' => $providerAttempts,
            ]),
        ];
    }

    protected function publicMessageFor(TemplateAiException $exception, ?string $failureCategory = null): string
    {
        $category = $failureCategory ?: (string) ($exception->diagnostics()['failure_category'] ?? '');

        if ($exception->errorClass() === 'provider_not_configured') {
            return 'AI provider is not configured. Add an API key in Super Admin AI settings.';
        }

        if ($category === 'provider_failure') {
            return 'All configured AI providers are temporarily unavailable.';
        }

        if ($category === 'validation_failure') {
            return 'I could not safely turn that into a board change.';
        }

        return match ($exception->errorClass()) {
            'ssl_verification_failed',
            'timeout',
            'rate_limited',
            'quota_exhausted',
            'upstream_unavailable',
            'provider_network_error',
            'provider_5xx_error',
            'auth_invalid' => 'All configured AI providers are temporarily unavailable.',
            'unsupported_feature' => 'AI could not understand this request. Try a simpler instruction.',
            default => 'We could not complete this request right now. Please try again.',
        };
    }

    protected function publicCodeFor(TemplateAiException $exception, ?string $failureCategory = null): string
    {
        $category = $failureCategory ?: (string) ($exception->diagnostics()['failure_category'] ?? '');

        if ($exception->errorClass() === 'provider_not_configured') {
            return 'ai_provider_not_configured';
        }

        if ($category === 'provider_failure') {
            return 'ai_provider_unavailable';
        }

        if ($category === 'validation_failure') {
            return 'ai_request_failed';
        }

        return match ($exception->errorClass()) {
            'ssl_verification_failed',
            'upstream_unavailable',
            'auth_invalid',
            'rate_limited',
            'quota_exhausted',
            'provider_network_error',
            'provider_5xx_error' => 'ai_provider_unavailable',
            'timeout' => 'ai_timeout',
            'unsupported_feature' => 'ai_unsupported_request',
            default => 'ai_request_failed',
        };
    }

    protected function finalizePayload(array $payload, array $intentPlan, array $context): array
    {
        $actions = array_values(array_filter(
            is_array($payload['actions'] ?? null) ? $payload['actions'] : [],
            static fn (mixed $action): bool => is_array($action),
        ));

        return [
            ...$payload,
            'contract_version' => 2,
            'response_type' => (string) ($payload['response_type'] ?? 'action_list'),
            'mode' => (string) ($payload['mode'] ?? 'edit_canvas'),
            'operation_mode' => (string) ($payload['operation_mode'] ?? $intentPlan['operation_mode'] ?? $intentPlan['mode'] ?? 'edit_canvas'),
            'summary' => (string) ($payload['summary'] ?? ''),
            'rejected_reason' => $payload['rejected_reason'] ?? null,
            'requires_confirmation' => (bool) ($payload['requires_confirmation'] ?? false),
            'risk_level' => (string) ($payload['risk_level'] ?? 'low'),
            'confidence' => is_numeric($payload['confidence'] ?? null) ? (float) $payload['confidence'] : 1.0,
            'message' => array_key_exists('message', $payload) ? (filled($payload['message'] ?? null) ? (string) $payload['message'] : null) : null,
            'actions' => $actions,
            'diagnostics' => is_array($payload['diagnostics'] ?? null) ? $payload['diagnostics'] : [],
        ];
    }

    /**
     * @param  array<string, mixed>  $context
     * @param  array<string, mixed>  $intent
     * @param  array<string, mixed>  $diagnostics
     * @return array<string, mixed>|null
     */
    protected function buildDeterministicFallback(?User $user, string $prompt, array $context, array $intent, array $diagnostics): ?array
    {
        $actions = array_values(array_filter(
            is_array($intent['actions'] ?? null) ? $intent['actions'] : [],
            static fn (mixed $action): bool => is_array($action),
        ));

        if ($actions === []) {
            $boardProfile = $this->extractBoardProfileFromPrompt($prompt);

            if ($boardProfile !== null) {
                $actions = [[
                    'type' => 'set_board_profile',
                    'value' => $boardProfile,
                    'board_profile' => $boardProfile,
                ]];

                return [
                    'summary' => 'Update the board profile.',
                    'response_type' => 'action_plan',
                    'mode' => 'theme_change',
                    'actions' => $actions,
                    'warnings' => array_values(array_filter(is_array($intent['warnings'] ?? null) ? $intent['warnings'] : [])),
                    'provider_used' => null,
                    'provider_attempts' => $diagnostics['provider_attempts'] ?? [],
                    'provider_repair_used' => false,
                    'provider_output_coerced' => false,
                    'ai_execution_source' => 'deterministic_fallback',
                    'mock_mode' => false,
                    'diagnostics' => array_merge($diagnostics, [
                        'ai_execution_source' => 'deterministic_fallback',
                        'fallback_reason' => 'board_shape_deterministic_intent',
                    ]),
                ];
            }
        }

        if ($actions === []) {
            $columnTitles = $this->extractColumnTitlesFromPrompt($prompt);

            if ($columnTitles !== []) {
                $existingHeadingTargets = array_values(array_filter(
                    array_map(
                        static fn (mixed $textObject): string => is_array($textObject) ? (string) ($textObject['target'] ?? '') : '',
                        is_array(data_get($context, 'current_state.text_objects', [])) ? data_get($context, 'current_state.text_objects', []) : [],
                    ),
                    static fn (string $target): bool => preg_match('/^column-heading-\d+$/', $target) === 1,
                ));
                $actionType = $existingHeadingTargets !== [] ? 'update_text' : 'add_text';

                $actions = array_map(
                    static fn (string $title, int $index): array => [
                        'type' => $actionType,
                        'target' => 'column-heading-'.($index + 1),
                        'text' => $title,
                    ],
                    $columnTitles,
                    array_keys($columnTitles),
                );

                return [
                    'summary' => 'Update the column titles.',
                    'response_type' => 'action_plan',
                    'mode' => 'layout_change',
                    'actions' => $actions,
                    'warnings' => array_values(array_filter(is_array($intent['warnings'] ?? null) ? $intent['warnings'] : [])),
                    'provider_used' => null,
                    'provider_attempts' => $diagnostics['provider_attempts'] ?? [],
                    'provider_repair_used' => false,
                    'provider_output_coerced' => false,
                    'ai_execution_source' => 'deterministic_fallback',
                    'mock_mode' => false,
                    'diagnostics' => array_merge($diagnostics, [
                        'ai_execution_source' => 'deterministic_fallback',
                        'fallback_reason' => 'column_titles_deterministic_intent',
                    ]),
                ];
            }
        }

        if ($actions === []) {
            $explicitWinnerEntries = $this->extractExplicitWinnerEntriesFromPrompt($prompt);

            if ($explicitWinnerEntries !== []) {
                $explicitColumn = $this->extractExplicitColumnFromPrompt($prompt);

                $actions = [[
                    'type' => 'append_board_entries',
                    'target' => 'content',
                    'column' => $explicitColumn,
                    'value' => [
                        'entries' => $explicitWinnerEntries,
                        'column' => $explicitColumn,
                    ],
                ]];

                return [
                    'summary' => 'Add winner rows and years to the existing honour board layout.',
                    'response_type' => 'action_plan',
                    'mode' => 'add_entries',
                    'actions' => $actions,
                    'warnings' => array_values(array_filter(is_array($intent['warnings'] ?? null) ? $intent['warnings'] : [])),
                    'provider_used' => null,
                    'provider_attempts' => $diagnostics['provider_attempts'] ?? [],
                    'provider_repair_used' => false,
                    'provider_output_coerced' => false,
                    'ai_execution_source' => 'deterministic_fallback',
                    'mock_mode' => false,
                    'diagnostics' => array_merge($diagnostics, [
                        'ai_execution_source' => 'deterministic_fallback',
                        'fallback_reason' => 'explicit_winner_entries_deterministic_intent',
                    ]),
                ];
            }
        }

        if ($actions !== []) {
            $actions = $this->enrichCreateActionsWithVisibleTemplate($user, $prompt, $context, $actions);

            return [
                'summary' => (string) ($intent['summary'] ?? 'Applied a deterministic editor fallback.'),
                'response_type' => 'action_plan',
                'mode' => (string) ($intent['mode'] ?? 'edit_canvas'),
                'actions' => $actions,
                'warnings' => array_values(array_filter(is_array($intent['warnings'] ?? null) ? $intent['warnings'] : [])),
                'provider_used' => null,
                'provider_attempts' => $diagnostics['provider_attempts'] ?? [],
                'provider_repair_used' => false,
                'provider_output_coerced' => false,
                'ai_execution_source' => 'deterministic_fallback',
                'mock_mode' => false,
                'diagnostics' => array_merge($diagnostics, [
                    'ai_execution_source' => 'deterministic_fallback',
                    'fallback_reason' => 'provider_unavailable_or_invalid',
                ]),
            ];
        }

        if (($intent['mode'] ?? '') === 'answer_question') {
            $message = (string) ($intent['summary'] ?? 'I can answer that from the editor context.');

            return [
                'summary' => $message,
                'response_type' => 'chat_answer',
                'mode' => 'answer_question',
                'actions' => [],
                'message' => $message,
                'warnings' => array_values(array_filter(is_array($intent['warnings'] ?? null) ? $intent['warnings'] : [])),
                'provider_used' => null,
                'provider_attempts' => $diagnostics['provider_attempts'] ?? [],
                'provider_repair_used' => false,
                'provider_output_coerced' => false,
                'ai_execution_source' => 'deterministic_fallback',
                'mock_mode' => false,
                'diagnostics' => array_merge($diagnostics, [
                    'ai_execution_source' => 'deterministic_fallback',
                    'fallback_reason' => 'question_answer',
                ]),
            ];
        }

        return null;
    }

    protected function extractBoardProfileFromPrompt(string $prompt): ?string
    {
        return BoardProfileNormalizer::detectFromPrompt($prompt);
    }

    /**
     * @return array<int, string>
     */
    protected function extractColumnTitlesFromPrompt(string $prompt): array
    {
        $normalized = trim($prompt);

        if ($normalized === '' || preg_match('/\bcolumn\s+titles?\b/i', $normalized) !== 1) {
            return [];
        }

        if (preg_match('/\bcolumn\s+titles?\s*[:\-]\s*(.+)$/i', $normalized, $matches) !== 1) {
            return [];
        }

        $rawTitles = preg_split('/\s*(?:,|\/|\||;|\band\b)\s*/i', trim((string) $matches[1])) ?: [];
        $titles = [];

        foreach ($rawTitles as $rawTitle) {
            $title = trim((string) $rawTitle, " \t\n\r\0\x0B\"'“”‘’");
            if ($title !== '') {
                $titles[] = $title;
            }
        }

        return array_values(array_filter($titles, static fn (string $title): bool => $title !== ''));
    }

    /**
     * @return array<int, array{name:string,year:string}>
     */
    protected function extractExplicitWinnerEntriesFromPrompt(string $prompt): array
    {
        $normalized = trim(preg_replace('/\s+/', ' ', $prompt) ?? $prompt);

        if ($normalized === '') {
            return [];
        }

        $entries = [];
        $seen = [];

        $patterns = [
            '/\b(19\d{2}|20\d{2})\s+([A-Z][A-Za-z\'\-.]*(?:\s+[A-Z][A-Za-z\'\-.]*)+)\b/i',
            '/\b([A-Z][A-Za-z\'\-.]*(?:\s+[A-Z][A-Za-z\'\-.]*)+)\s+(19\d{2}|20\d{2})\b/i',
        ];

        foreach ($patterns as $pattern) {
            if (preg_match_all($pattern, $normalized, $matches, PREG_SET_ORDER) < 1) {
                continue;
            }

            foreach ($matches as $match) {
                $first = trim((string) ($match[1] ?? ''));
                $second = trim((string) ($match[2] ?? ''));

                if (preg_match('/^\d{4}$/', $first) === 1) {
                    $year = $first;
                    $name = $second;
                } else {
                    $name = $first;
                    $year = $second;
                }

                $name = trim(preg_replace('/^\b(?:add|append|include|insert|put|place|set)\b\s+(?:new\s+)?(?:name|winner|winner\s+name)?\s*/i', '', $name) ?? $name);
                $name = trim(preg_replace('/\s+(?:to|for|in|on|at)\s+.*$/i', '', $name) ?? $name);
                $firstWord = strtolower(strtok($name, ' ') ?: '');
                $key = strtolower($year.'|'.$name);

                if (
                    $year === '' ||
                    $name === '' ||
                    $firstWord === '' ||
                    in_array($firstWord, ['to', 'for', 'in', 'on', 'at', 'the', 'a', 'an', 'first', 'second', 'third', 'fourth', 'fifth', 'column'], true) ||
                    str_contains(strtolower($name), ' column') ||
                    isset($seen[$key])
                ) {
                    continue;
                }

                $seen[$key] = true;
                $entries[] = [
                    'year' => $year,
                    'name' => $name,
                ];
            }
        }

        return $entries;
    }

    protected function extractExplicitColumnFromPrompt(string $prompt): ?int
    {
        $normalized = Str::of($prompt)->lower()->squish()->value();

        $ordinalMap = [
            'first' => 1,
            '1' => 1,
            'one' => 1,
            'second' => 2,
            '2' => 2,
            'two' => 2,
            'third' => 3,
            '3' => 3,
            'three' => 3,
            'fourth' => 4,
            '4' => 4,
            'four' => 4,
            'fifth' => 5,
            '5' => 5,
            'five' => 5,
            'sixth' => 6,
            '6' => 6,
            'six' => 6,
        ];

        foreach ($ordinalMap as $needle => $columnNumber) {
            if (preg_match('/\b'.preg_quote($needle, '/').'\s+column\b/', $normalized) === 1) {
                return $columnNumber;
            }
        }

        if (preg_match('/\bcolumn\s*(\d{1,2})\b/', $normalized, $matches) === 1) {
            $columnNumber = (int) $matches[1];
            return $columnNumber > 0 ? $columnNumber : null;
        }

        return null;
    }

    /**
     * @param  array<int, array<string, mixed>>  $actions
     * @return array<int, array<string, mixed>>
     */
    protected function enrichCreateActionsWithVisibleTemplate(?User $user, string $prompt, array $context, array $actions): array
    {
        $firstCreateActionIndex = null;

        foreach ($actions as $index => $action) {
            $type = strtolower(trim((string) ($action['type'] ?? '')));

            if (in_array($type, ['create_template_from_scratch', 'create_honour_board', 'modify_honour_board'], true)) {
                $firstCreateActionIndex = $index;
                break;
            }
        }

        if ($firstCreateActionIndex === null) {
            return $actions;
        }

        $selectedTemplate = $this->templateSelectionService->selectForPrompt($user, $prompt, $context);

        if (! $selectedTemplate) {
            return $actions;
        }

        $action = $actions[$firstCreateActionIndex];
        $templatePayload = is_array($selectedTemplate->template_payload) ? $selectedTemplate->template_payload : [];
        $pricingData = is_array($selectedTemplate->pricing_data) ? $selectedTemplate->pricing_data : [];
        $selectedEntries = $this->extractTemplateEntries($templatePayload, $prompt);
        $selectedEntriesOrNull = $selectedEntries !== [] ? $selectedEntries : null;

        $actions[$firstCreateActionIndex] = array_filter([
            ...$action,
            'board_profile' => $action['board_profile'] ?? $selectedTemplate->board_style_key ?? null,
            'board_type_key' => $action['board_type_key'] ?? $selectedTemplate->board_type_key ?? null,
            'finish_key' => $action['finish_key'] ?? $selectedTemplate->default_finish_key ?? null,
            'size_key' => $action['size_key'] ?? $selectedTemplate->board_size_key ?? data_get($pricingData, 'default_size'),
            'title' => $action['title'] ?? data_get($templatePayload, 'title') ?? $selectedTemplate->name,
            'subtitle' => $action['subtitle'] ?? data_get($templatePayload, 'subtitle') ?? $selectedTemplate->description,
            'organization_name' => $action['organization_name'] ?? data_get($templatePayload, 'organization_name'),
            'entries' => $action['entries'] ?? $selectedEntriesOrNull,
            'headings' => $action['headings'] ?? data_get($templatePayload, 'headings'),
            'pattern_preset' => $action['pattern_preset'] ?? data_get($pricingData, 'pattern_preset'),
        ], static fn (mixed $value): bool => $value !== null && $value !== '');

        return array_values($actions);
    }

    /**
     * @param  array<string, mixed>  $templatePayload
     * @return array<int, array{name:string,year:string}>
     */
    protected function extractTemplateEntries(array $templatePayload, string $prompt): array
    {
        $entries = [];

        foreach (Arr::get($templatePayload, 'entries', []) as $entry) {
            if (! is_array($entry)) {
                continue;
            }

            $name = trim((string) ($entry['name'] ?? ''));
            $year = trim((string) ($entry['year'] ?? ''));

            if ($name !== '' && $year !== '') {
                $entries[] = [
                    'name' => $name,
                    'year' => $year,
                ];
            }
        }

        if ($entries === [] && preg_match('/\b(19\d{2}|20\d{2})\b/', $prompt)) {
            return $this->intentInterpreter->interpret($prompt, ['current_state' => []])['actions'][0]['entries'] ?? [];
        }

        return $entries;
    }
}
