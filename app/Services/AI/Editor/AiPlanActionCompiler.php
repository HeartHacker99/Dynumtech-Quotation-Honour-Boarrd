<?php

namespace App\Services\AI\Editor;

use Illuminate\Support\Arr;

class AiPlanActionCompiler
{
    public function __construct(
        protected TargetSelectorResolver $selectorResolver,
    ) {}

    /**
     * @param  array<string, mixed>  $contract
     * @param  array<string, mixed>  $context
     * @param  array<string, mixed>  $resolution
     * @return array<int, array<string, mixed>>
     */
    public function compile(array $contract, array $context, array $resolution): array
    {
        $actions = array_values(array_filter(
            is_array($contract['actions'] ?? null) ? $contract['actions'] : [],
            static fn (mixed $action): bool => is_array($action),
        ));

        if ($actions === [] && ! in_array((string) ($contract['mode'] ?? ''), ['answer_question', 'needs_clarification', 'unsupported'], true)) {
            return [];
        }

        $resolvedTargets = array_values(array_filter(
            is_array($resolution['resolved_targets'] ?? null) ? $resolution['resolved_targets'] : [],
            static fn (mixed $target): bool => is_string($target) && trim($target) !== '',
        ));

        $compiled = [];

        foreach ($actions as $action) {
            $type = strtolower(trim((string) Arr::get($action, 'type', '')));

            if ($type === '') {
                continue;
            }

            $actionTargets = $this->extractActionTargets($action);

            if ($actionTargets === [] && $resolvedTargets !== [] && $this->actionRequiresTarget($type)) {
                $actionTargets = $resolvedTargets;
            }

            if ($actionTargets === [] || ! $this->actionSupportsFanOut($type)) {
                $compiled[] = $this->normalizeActionTarget($action, $actionTargets[0] ?? null);

                continue;
            }

            foreach ($actionTargets as $target) {
                $compiled[] = $this->normalizeActionTarget($action, $target);
            }
        }

        return array_values(array_filter($compiled, static fn (mixed $action): bool => is_array($action)));
    }

    /**
     * @param  array<string, mixed>  $action
     * @return array<int, string>
     */
    protected function extractActionTargets(array $action): array
    {
        $targets = [];

        foreach (['target', 'resolved_target', 'target_selector'] as $key) {
            if (! filled($action[$key] ?? null)) {
                continue;
            }

            $targets[] = trim((string) $action[$key]);
        }

        if (is_array($action['targets'] ?? null)) {
            foreach ($action['targets'] as $target) {
                if (filled($target)) {
                    $targets[] = trim((string) $target);
                }
            }
        }

        return array_values(array_unique(array_filter($targets)));
    }

    protected function actionRequiresTarget(string $type): bool
    {
        return in_array($type, [
            'set_fill',
            'set_stroke',
            'set_stroke_width',
            'set_opacity',
            'set_radius',
            'move_object',
            'set_layer_order',
            'update_text',
            'remove_object',
            'add_text',
        ], true);
    }

    protected function actionSupportsFanOut(string $type): bool
    {
        return in_array($type, [
            'set_fill',
            'set_stroke',
            'set_stroke_width',
            'set_opacity',
            'set_radius',
            'move_object',
            'set_layer_order',
            'update_text',
            'remove_object',
        ], true);
    }

    /**
     * @param  array<string, mixed>  $action
     * @return array<string, mixed>
     */
    protected function normalizeActionTarget(array $action, ?string $target): array
    {
        if ($target !== null && trim($target) !== '') {
            $action['target'] = trim($target);
        } else {
            unset($action['target']);
        }

        unset($action['target_selector'], $action['resolved_target']);

        return $action;
    }
}
