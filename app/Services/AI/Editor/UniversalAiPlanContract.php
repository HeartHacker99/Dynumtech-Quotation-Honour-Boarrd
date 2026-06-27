<?php

namespace App\Services\AI\Editor;

use Illuminate\Support\Arr;
use Illuminate\Support\Str;

class UniversalAiPlanContract
{
    public const VERSION = 2;

    protected const MODE_ALIASES = [
        'create_new' => 'edit_canvas',
        'create_new_template' => 'edit_canvas',
        'create_template' => 'edit_canvas',
        'create_template_from_scratch' => 'edit_canvas',
        'create_honour_board' => 'edit_canvas',
        'modify_honour_board' => 'edit_canvas',
        'edit_existing' => 'edit_canvas',
        'style_existing' => 'edit_canvas',
        'content_patch' => 'edit_canvas',
        'text_edit' => 'edit_canvas',
        'cleanup_placeholders' => 'edit_canvas',
        'cleanup_and_append' => 'edit_canvas',
        'append_entries' => 'edit_canvas',
        'delete_patch' => 'edit_canvas',
        'layout_change' => 'edit_canvas',
        'theme_change' => 'edit_canvas',
        'board_change' => 'replace_canvas',
        'question' => 'answer_question',
        'needs_help' => 'needs_clarification',
        'unsupported_request' => 'needs_clarification',
        'fabric_patch' => 'edit_canvas',
        'action_plan' => 'edit_canvas',
        'create_new_board' => 'edit_canvas',
        'replace_board' => 'replace_canvas',
        'answer_question' => 'answer_question',
        'needs_clarification' => 'needs_clarification',
        'action_list' => 'edit_canvas',
        'selector_action_list' => 'edit_canvas',
        'full_canvas_json' => 'replace_canvas',
        'chat_answer' => 'answer_question',
    ];

    public function __construct(
        protected TemplateAiActionNormalizer $legacyActionNormalizer,
    ) {}

    /**
     * @param  array<string, mixed>  $providerPayload
     * @param  array<string, mixed>  $context
     * @return array<string, mixed>
     */
    public function normalize(array $providerPayload, array $context = [], string $prompt = ''): array
    {
        $responseType = $this->responseType($providerPayload);
        $mode = $this->canonicalMode(
            $providerPayload['mode'] ?? Arr::get($providerPayload, 'plan.mode') ?? null,
            $responseType,
            $providerPayload,
            $prompt,
        );
        $summary = $this->string($providerPayload['summary'] ?? Arr::get($providerPayload, 'plan.summary') ?? '');
        $warnings = $this->stringList($providerPayload['warnings'] ?? []);
        $questions = $this->stringList($providerPayload['clarifying_questions'] ?? []);
        $selectors = $this->selectorList($providerPayload['target_selectors'] ?? []);
        $patch = $this->patchList($providerPayload['patch'] ?? []);
        $actions = is_array($providerPayload['actions'] ?? null)
            ? array_values(array_filter($providerPayload['actions'], static fn (mixed $action): bool => is_array($action)))
            : [];
        $boardSpec = is_array($providerPayload['board_spec'] ?? null) ? $providerPayload['board_spec'] : null;
        $canvasJson = is_array($providerPayload['canvas_json'] ?? null) ? $providerPayload['canvas_json'] : null;
        $resolvedTargets = $this->stringList($providerPayload['resolved_targets'] ?? []);

        if ($actions !== [] || is_array($providerPayload['plan'] ?? null) || is_array($providerPayload['board_plan'] ?? null)) {
            $legacyNormalized = $this->legacyActionNormalizer->normalize($providerPayload, $context);
            if (is_array($legacyNormalized['actions'] ?? null) && $legacyNormalized['actions'] !== []) {
                $actions = array_values(array_filter($legacyNormalized['actions'], static fn (mixed $action): bool => is_array($action)));
            }

            $warnings = array_values(array_unique(array_merge(
                $warnings,
                is_array($legacyNormalized['warnings'] ?? null) ? $legacyNormalized['warnings'] : [],
            )));
        }

        if ($responseType === '' && $canvasJson !== null) {
            $responseType = 'full_canvas_json';
        }

        if ($responseType === '' && $patch !== []) {
            $responseType = 'fabric_patch';
        }

        if ($responseType === '' && $questions !== [] && $actions === []) {
            $responseType = 'needs_clarification';
        }

        if ($responseType === '') {
            $responseType = $this->inferResponseTypeFromMode($mode, $actions, $selectors, $canvasJson, $providerPayload, $prompt);
        }

        if ($responseType === 'action_list' && $selectors !== [] && $actions !== []) {
            $responseType = 'selector_action_list';
        }

        if ($responseType === 'action_plan' && $selectors !== [] && $actions !== []) {
            $responseType = 'selector_action_list';
        }

        if ($mode === 'edit_canvas' && $responseType === 'replace_canvas') {
            $mode = 'replace_canvas';
        }

        if ($summary === '') {
            $summary = match ($responseType) {
                'needs_clarification' => 'I need one detail before changing the board.',
                'chat_answer' => 'I can answer the question without changing the board.',
                'fabric_patch' => 'Updated the board.',
                'action_plan' => 'Updated the board.',
                'full_canvas_json' => 'Replace the board with the provided canvas JSON.',
                default => 'Apply the requested board edits.',
            };
        }

        return [
            'contract_version' => self::VERSION,
            'mode' => $mode,
            'response_type' => $responseType,
            'summary' => $summary,
            'rejected_reason' => null,
            'requires_confirmation' => filter_var($providerPayload['requires_confirmation'] ?? null, FILTER_VALIDATE_BOOL, FILTER_NULL_ON_FAILURE),
            'risk_level' => $this->string($providerPayload['risk_level'] ?? ''),
            'confidence' => is_numeric($providerPayload['confidence'] ?? null) ? max(0, min(1, (float) $providerPayload['confidence'])) : null,
            'message' => $this->nullableString($providerPayload['message'] ?? null),
            'clarifying_questions' => $questions,
            'target_selectors' => $selectors,
            'resolved_targets' => $resolvedTargets,
            'board_spec' => $boardSpec,
            'canvas_json' => $canvasJson,
            'patch' => $patch,
            'actions' => $actions,
            'warnings' => $warnings,
            'diagnostics' => is_array($providerPayload['diagnostics'] ?? null) ? $providerPayload['diagnostics'] : [],
            'provider_used' => $providerPayload['provider_used'] ?? null,
            'provider_attempts' => $providerPayload['provider_attempts'] ?? [],
            'operation_mode' => $providerPayload['operation_mode'] ?? $mode,
            'mock_mode' => (bool) ($providerPayload['mock_mode'] ?? false),
        ];
    }

    /**
     * @return array<int, string>
     */
    public static function clarificationModes(): array
    {
        return TemplateAiActionSchema::clarificationModes();
    }

    public static function isClarificationMode(?string $mode): bool
    {
        $normalized = strtolower(trim((string) $mode));

        return in_array($normalized, self::clarificationModes(), true);
    }

    public static function version(): int
    {
        return self::VERSION;
    }

    /**
     * @param  array<string, mixed>  $providerPayload
     */
    protected function canonicalMode(mixed $mode, string $responseType, array $providerPayload, string $prompt): string
    {
        $mode = strtolower(trim((string) ($mode ?? '')));

        if ($mode !== '') {
            return self::MODE_ALIASES[$mode] ?? $mode;
        }

        $planMode = strtolower(trim((string) Arr::get($providerPayload, 'plan.mode', '')));

        if ($planMode !== '') {
            return self::MODE_ALIASES[$planMode] ?? $planMode;
        }

        if ($responseType !== '') {
            return self::MODE_ALIASES[$responseType] ?? $responseType;
        }

        return 'edit_canvas';
    }

    /**
     * @param  array<int, array<string, mixed>>  $actions
     * @param  array<int, array<string, mixed>>  $selectors
     */
    protected function inferResponseTypeFromMode(string $mode, array $actions, array $selectors, ?array $canvasJson, array $providerPayload, string $prompt): string
    {
        $mode = strtolower(trim($mode));

        if ($canvasJson !== null) {
            return 'full_canvas_json';
        }

        if ($this->patchList(Arr::get($providerPayload, 'patch', [])) !== []) {
            return 'fabric_patch';
        }

        if (in_array($mode, ['answer_question', 'chat_answer'], true)) {
            return 'chat_answer';
        }

        if (in_array($mode, ['needs_clarification', 'needs_help'], true)) {
            return 'needs_clarification';
        }

        if ($selectors !== [] && $actions !== []) {
            return 'selector_action_list';
        }

        if ($actions !== []) {
            return 'action_list';
        }

        if (Str::contains(Str::lower($prompt), ['what size', 'which size', 'size should i choose', 'can you recommend'])) {
            return 'chat_answer';
        }

        return 'action_list';
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    protected function selectorList(mixed $selectors): array
    {
        if (! is_array($selectors)) {
            return [];
        }

        return array_values(array_filter($selectors, static fn (mixed $selector): bool => is_array($selector)));
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    protected function patchList(mixed $patch): array
    {
        if (! is_array($patch)) {
            return [];
        }

        return array_values(array_filter($patch, static fn (mixed $item): bool => is_array($item)));
    }

    /**
     * @return array<int, string>
     */
    protected function stringList(mixed $values): array
    {
        if (! is_array($values)) {
            return [];
        }

        return array_values(array_filter(array_map(
            fn (mixed $value): string => $this->string($value),
            $values,
        )));
    }

    protected function string(mixed $value): string
    {
        return trim((string) $value);
    }

    protected function nullableString(mixed $value): ?string
    {
        $string = $this->string($value);

        return $string !== '' ? $string : null;
    }

    protected function responseType(array $providerPayload): string
    {
        $responseType = strtolower(trim((string) ($providerPayload['response_type'] ?? '')));

        if ($responseType !== '') {
            return $responseType;
        }

        $mode = strtolower(trim((string) ($providerPayload['mode'] ?? Arr::get($providerPayload, 'plan.mode', ''))));

        return self::MODE_ALIASES[$mode] ?? '';
    }
}
