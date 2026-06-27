<?php

namespace App\Services\AI\Editor;

use Illuminate\Support\Arr;

class UniversalEditorAiPlanner
{
    public function __construct(
        protected UniversalAiPlanContract $contract,
        protected AiCapabilityManifestBuilder $manifestBuilder,
        protected AiPlanValidator $validator,
        protected AiPlanActionCompiler $actionCompiler,
    ) {}

    /**
     * @param  array<string, mixed>  $providerPayload
     * @param  array<string, mixed>  $context
     * @return array<string, mixed>
     */
    public function plan(string $prompt, array $context, array $providerPayload, array $metadata = []): array
    {
        $manifest = $this->manifestBuilder->build($context);
        $contract = $this->contract->normalize($providerPayload, $context, $prompt);
        $contract = array_merge($contract, array_filter([
            'provider_used' => $metadata['provider_used'] ?? $contract['provider_used'] ?? null,
            'provider_attempts' => $metadata['provider_attempts'] ?? $contract['provider_attempts'] ?? [],
            'provider_repair_used' => $metadata['provider_repair_used'] ?? false,
            'provider_output_coerced' => $metadata['provider_output_coerced'] ?? false,
            'coercion_reason' => $metadata['coercion_reason'] ?? null,
            'coerced_selector' => $metadata['coerced_selector'] ?? null,
            'skipped_providers' => $metadata['skipped_providers'] ?? [],
            'cooldown_reasons' => $metadata['cooldown_reasons'] ?? [],
            'validation_errors' => $metadata['validation_errors'] ?? [],
            'failure_category' => $metadata['failure_category'] ?? null,
            'ai_execution_source' => $metadata['ai_execution_source'] ?? 'provider',
            'mock_mode' => $metadata['mock_mode'] ?? $contract['mock_mode'] ?? false,
        ], static fn (mixed $value): bool => $value !== null));

        $validation = $this->validator->validate($contract, $context, $prompt);
        $responseType = (string) ($contract['response_type'] ?? 'action_list');
        $actions = is_array($contract['actions'] ?? null) ? $contract['actions'] : [];

        if ($responseType === 'fabric_patch') {
            $actions = [];
        } elseif ($responseType === 'selector_action_list') {
            $actions = $this->actionCompiler->compile($contract, $context, $validation['resolution']);
        } elseif (! in_array($responseType, ['chat_answer', 'needs_clarification', 'full_canvas_json'], true)) {
            $actions = $this->actionCompiler->compile($contract, $context, $validation['resolution']);
        }

        $resolvedTargets = array_values(array_filter(array_map(
            fn (mixed $target): string => trim((string) $target),
            Arr::get($validation, 'resolution.resolved_targets', []),
        )));

        $final = array_merge($contract, [
            'contract_version' => UniversalAiPlanContract::VERSION,
            'response_type' => $responseType,
            'mode' => (string) ($contract['mode'] ?? match ($responseType) {
                'full_canvas_json' => 'replace_canvas',
                'chat_answer' => 'answer_question',
                'needs_clarification' => 'needs_clarification',
                default => 'edit_canvas',
            }),
            'rejected_reason' => null,
            'requires_confirmation' => (bool) ($contract['requires_confirmation'] ?? false),
            'risk_level' => trim((string) ($contract['risk_level'] ?? '')) !== '' ? (string) $contract['risk_level'] : 'low',
            'confidence' => is_numeric($contract['confidence'] ?? null) ? (float) $contract['confidence'] : 1.0,
            'actions' => $actions,
            'resolved_targets' => $resolvedTargets,
            'warnings' => array_values(array_unique(array_merge(
                is_array($contract['warnings'] ?? null) ? $contract['warnings'] : [],
                $validation['warnings'],
            ))),
            'diagnostics' => array_merge($contract['diagnostics'] ?? [], [
                'capability_manifest' => $manifest,
                'validation_errors' => $validation['errors'],
                'validation_warnings' => $validation['warnings'],
                'selector_resolution' => $validation['resolution']['selector_results'] ?? [],
                'compiled_action_count' => count($actions),
            ]),
        ]);

        return $final;
    }
}
