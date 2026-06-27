<?php

namespace App\Services\AI\Editor;

class AiClarificationResponseBuilder
{
    /**
     * @param  array<int, string>  $clarifyingQuestions
     * @param  array<int, string>  $warnings
     * @param  array<int, array<string, mixed>>  $targetSelectors
     * @param  array<int, string>  $resolvedTargets
     * @return array<string, mixed>
     */
    public function build(
        string $message,
        array $clarifyingQuestions = [],
        array $warnings = [],
        array $targetSelectors = [],
        array $resolvedTargets = [],
        array $diagnostics = [],
    ): array {
        return [
            'contract_version' => 2,
            'response_type' => 'needs_clarification',
            'mode' => 'needs_clarification',
            'summary' => $message,
            'rejected_reason' => null,
            'requires_confirmation' => false,
            'risk_level' => 'low',
            'confidence' => 0.1,
            'message' => $message,
            'clarifying_questions' => array_values(array_filter($clarifyingQuestions, static fn (mixed $question): bool => is_string($question) && trim($question) !== '')),
            'target_selectors' => array_values(array_filter($targetSelectors, static fn (mixed $selector): bool => is_array($selector))),
            'resolved_targets' => array_values(array_filter($resolvedTargets, static fn (mixed $target): bool => is_string($target) && trim($target) !== '')),
            'board_spec' => null,
            'patch' => [],
            'actions' => [],
            'warnings' => array_values(array_filter($warnings, static fn (mixed $warning): bool => is_string($warning) && trim($warning) !== '')),
            'diagnostics' => $diagnostics,
        ];
    }
}
