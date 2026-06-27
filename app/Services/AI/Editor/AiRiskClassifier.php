<?php

namespace App\Services\AI\Editor;

use Illuminate\Support\Arr;

class AiRiskClassifier
{
    /**
     * @param  array<string, mixed>  $contract
     * @param  array<string, mixed>  $resolution
     * @param  array<int, array<string, mixed>>  $compiledActions
     * @return array{risk_level:string,requires_confirmation:bool,confidence:float}
     */
    public function classify(array $contract, array $resolution = [], array $compiledActions = []): array
    {
        $mode = strtolower(trim((string) Arr::get($contract, 'mode', 'unknown')));
        $actionCount = count($compiledActions);
        $targetCount = count(array_values(array_filter(Arr::get($resolution, 'resolved_targets', []), static fn (mixed $value): bool => is_string($value) && trim($value) !== '')));

        if (in_array($mode, ['answer_question', 'needs_clarification'], true)) {
            return [
                'risk_level' => 'low',
                'requires_confirmation' => false,
                'confidence' => 0.2,
            ];
        }

        if (in_array($mode, ['create_new_board', 'replace_board'], true)) {
            return [
                'risk_level' => 'high',
                'requires_confirmation' => true,
                'confidence' => $actionCount > 0 ? 1.0 : 0.4,
            ];
        }

        if ($mode === 'delete_objects') {
            return [
                'risk_level' => $actionCount > 1 || $targetCount > 1 ? 'high' : 'medium',
                'requires_confirmation' => true,
                'confidence' => $actionCount > 0 ? 0.8 : 0.4,
            ];
        }

        if ($mode === 'layout_change') {
            return [
                'risk_level' => 'medium',
                'requires_confirmation' => false,
                'confidence' => $actionCount > 0 ? 0.8 : 0.4,
            ];
        }

        $destructiveTypes = ['remove_object', 'remove_board_entries', 'replace_board_entries'];
        $hasDestructiveAction = collect($compiledActions)->contains(function (array $action) use ($destructiveTypes): bool {
            return in_array((string) ($action['type'] ?? ''), $destructiveTypes, true);
        });

        if ($hasDestructiveAction) {
            return [
                'risk_level' => $actionCount > 1 ? 'high' : 'medium',
                'requires_confirmation' => $actionCount > 1,
                'confidence' => $actionCount > 0 ? 0.7 : 0.4,
            ];
        }

        if ($actionCount > 3 || $targetCount > 3) {
            return [
                'risk_level' => 'medium',
                'requires_confirmation' => false,
                'confidence' => 0.8,
            ];
        }

        return [
            'risk_level' => 'low',
            'requires_confirmation' => false,
            'confidence' => $actionCount > 0 ? 1.0 : 0.4,
        ];
    }
}
