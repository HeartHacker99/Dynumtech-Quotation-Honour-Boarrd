<?php

namespace App\Services\AI\Editor;

use Illuminate\Support\Arr;
use Illuminate\Support\Str;

class AiPlanValidator
{
    public function __construct(
        protected TargetSelectorResolver $selectorResolver,
    ) {}

    /**
     * @param  array<string, mixed>  $plan
     * @param  array<string, mixed>  $context
     * @return array{valid:bool,errors:array<int,string>,warnings:array<int,string>,resolution:array<string,mixed>}
     */
    public function validate(array $plan, array $context, string $prompt = ''): array
    {
        $errors = [];
        $warnings = [];
        $responseType = $this->responseType($plan);
        $mode = strtolower(trim((string) ($plan['mode'] ?? '')));
        $selectors = $this->selectors($plan);
        $actions = $this->actions($plan);
        $resolution = $selectors !== []
            ? $this->selectorResolver->resolve($selectors, $context)
            : [
                'resolved_targets' => [],
                'selector_results' => [],
                'ambiguous' => false,
                'missing' => false,
                'ok' => true,
            ];

        if ($responseType === '') {
            $errors[] = 'The AI response must include a response_type.';
        } elseif (! in_array($responseType, [
            'action_plan',
            'fabric_patch',
            'action_list',
            'selector_action_list',
            'full_canvas_json',
            'chat_answer',
            'needs_clarification',
        ], true)) {
            $errors[] = 'The AI response used an unsupported response_type.';
        }

        if (in_array($responseType, ['action_plan', 'fabric_patch', 'action_list'], true) && $actions === [] && $this->patches($plan) === []) {
            $errors[] = 'The AI response did not include any actions.';
        }

        if ($responseType === 'fabric_patch') {
            $patch = $this->patches($plan);

            if ($patch === []) {
                $errors[] = 'The AI response did not include any patch operations.';
            }

            foreach ($patch as $index => $operation) {
                if (! is_array($operation)) {
                    $errors[] = "Patch operation at index {$index} must be an object.";
                    continue;
                }

                $op = strtolower(trim((string) ($operation['op'] ?? '')));

                if ($op === '') {
                    $errors[] = "Patch operation at index {$index} is missing an op.";
                    continue;
                }

                match ($op) {
                    'set_props' => $this->validateSetPropsPatchOperation($operation, $index, $errors),
                    'set_props_by_selector' => $this->validateSetPropsBySelectorPatchOperation($operation, $index, $errors),
                    'add_object' => $this->validateAddObjectPatchOperation($operation, $index, $errors),
                    'remove_object' => $this->validateRemoveObjectPatchOperation($operation, $index, $errors),
                    'replace_canvas' => $this->validateReplaceCanvasPatchOperation($operation, $index, $errors),
                    default => $errors[] = "Patch operation at index {$index} used an unsupported op.",
                };
            }
        }

        if ($responseType === 'selector_action_list') {
            if ($selectors === []) {
                $errors[] = 'selector_action_list responses must include target selectors.';
            }

            if ($actions === []) {
                $errors[] = 'selector_action_list responses must include actions.';
            }
        }

        if ($responseType === 'full_canvas_json' && ! is_array(Arr::get($plan, 'canvas_json'))) {
            $errors[] = 'full_canvas_json responses must include a canvas_json object.';
        }

        if ($responseType === 'chat_answer' && trim((string) ($plan['message'] ?? '')) === '') {
            $errors[] = 'chat_answer responses must include a message.';
        }

        if ($responseType === 'needs_clarification') {
            if (trim((string) ($plan['message'] ?? '')) === '') {
                $errors[] = 'needs_clarification responses must include a message.';
            }

            if (! is_array($plan['clarifying_questions'] ?? null)) {
                $errors[] = 'needs_clarification responses must include clarifying_questions.';
            }
        }

        if (in_array($responseType, ['action_plan', 'action_list', 'selector_action_list'], true)) {
            foreach ($actions as $index => $action) {
                if (! is_array($action)) {
                    $errors[] = "Action at index {$index} must be an object.";
                    continue;
                }

                $type = strtolower(trim((string) ($action['type'] ?? '')));

                if ($type === '') {
                    $errors[] = "Action at index {$index} is missing a type.";
                    continue;
                }

                if (! in_array($type, TemplateAiActionSchema::allowedActions(), true)) {
                    $errors[] = "Action at index {$index} used an unsupported action type.";
                    continue;
                }

                $this->validateActionParameters($action, $type, $index, $errors);

                if ($this->actionRequiresTarget($type)) {
                    $hasExplicitTarget = $this->hasExplicitActionTarget($action);
                    $hasSelectors = $selectors !== [];
                    $hasResolvedTargets = $responseType === 'selector_action_list'
                        ? array_values(array_filter(
                            is_array($resolution['resolved_targets'] ?? null) ? $resolution['resolved_targets'] : [],
                            static fn (mixed $target): bool => is_string($target) && trim($target) !== '',
                        )) !== []
                        : false;

                    if (! $hasExplicitTarget && ! $hasSelectors) {
                        $errors[] = $this->missingTargetError($type);
                        continue;
                    }

                    if ($responseType === 'selector_action_list' && ! $hasExplicitTarget && ! $hasResolvedTargets) {
                        $errors[] = $this->missingTargetError($type);
                        continue;
                    }
                }
            }
        }

        if (in_array($mode, ['needs_clarification', 'chat_answer'], true) && $responseType === '') {
            $errors[] = 'The AI response must include a response_type.';
        }

        if ($responseType === 'full_canvas_json' || in_array($responseType, ['chat_answer', 'needs_clarification'], true)) {
            return [
                'valid' => $errors === [],
                'errors' => array_values(array_unique($errors)),
                'warnings' => array_values(array_unique($warnings)),
                'resolution' => $resolution,
            ];
        }

        if ($selectors !== [] && ($resolution['ambiguous'] ?? false)) {
            $warnings[] = 'One or more target selectors matched multiple objects.';
        }

        if ($selectors !== [] && ($resolution['missing'] ?? false)) {
            $warnings[] = 'One or more target selectors did not match any object.';
        }

        return [
            'valid' => $errors === [],
            'errors' => array_values(array_unique($errors)),
            'warnings' => array_values(array_unique($warnings)),
            'resolution' => $resolution,
        ];
    }

    /**
     * @param  array<string, mixed>  $plan
     * @param  array<string, mixed>  $context
     * @return array<string, mixed>|null
     */
    public function coerceTargetlessStyleResponse(array $plan, array $context, string $prompt): ?array
    {
        $responseType = $this->responseType($plan);

        if (! in_array($responseType, ['action_plan', 'action_list', 'selector_action_list'], true)) {
            return null;
        }

        $actions = $this->actions($plan);
        if ($actions === []) {
            return null;
        }

        if ($this->containsDestructiveAction($actions)) {
            return null;
        }

        $hasTargetlessStyleAction = false;
        foreach ($actions as $action) {
            $type = strtolower(trim((string) ($action['type'] ?? '')));

            if ($type !== '' && $this->actionRequiresTarget($type) && ! $this->hasExplicitActionTarget($action)) {
                $hasTargetlessStyleAction = true;
                break;
            }
        }

        if (! $hasTargetlessStyleAction) {
            return null;
        }

        $selector = $this->safeStyleSelectorForPrompt($prompt, $plan, $context);

        if ($selector === null) {
            return null;
        }

        $coerced = $plan;
        $coerced['response_type'] = 'selector_action_list';
        $coerced['mode'] = 'edit_canvas';
        $coerced['target_selectors'] = [$selector];
        $coerced['warnings'] = array_values(array_unique(array_merge(
            is_array($coerced['warnings'] ?? null) ? $coerced['warnings'] : [],
            ['AI omitted targets; applied the style action only to the safely resolved target selector.'],
        )));
        $coerced['provider_output_coerced'] = true;
        $coerced['coercion_reason'] = 'targetless_style_selector_resolved';
        $coerced['coerced_selector'] = $selector['selector_type'] ?? null;
        $coerced['diagnostics'] = array_merge(
            is_array($coerced['diagnostics'] ?? null) ? $coerced['diagnostics'] : [],
            [
                'provider_output_coerced' => true,
                'coercion_reason' => $coerced['coercion_reason'],
                'coerced_selector' => $selector['selector_type'] ?? null,
            ],
        );

        return $coerced;
    }

    /**
     * @param  array<string, mixed>  $plan
     * @param  array<string, mixed>  $context
     * @return array<string, mixed>|null
     */
    protected function safeStyleSelectorForPrompt(string $prompt, array $plan, array $context): ?array
    {
        $currentState = is_array($context['current_state'] ?? null) ? $context['current_state'] : [];
        $selectedObject = is_array($currentState['selected_object'] ?? null) ? $currentState['selected_object'] : null;
        $textObjects = array_values(array_filter(
            is_array($currentState['text_objects'] ?? null) ? $currentState['text_objects'] : [],
            static fn (mixed $object): bool => is_array($object),
        ));
        $normalizedPrompt = strtolower(trim($prompt.' '.(string) ($plan['summary'] ?? '')).' '.(string) ($plan['message'] ?? ''));

        if ($selectedObject !== null && $selectedObject !== [] && $this->promptRefersToSelection($normalizedPrompt)) {
            return ['selector_type' => 'selected_object'];
        }

        if ($this->promptExplicitlyBroadensTextScope($normalizedPrompt)) {
            return ['selector_type' => 'all_text'];
        }

        $columnIndex = $this->extractPromptColumnIndex($normalizedPrompt);
        if ($columnIndex !== null) {
            return [
                'selector_type' => 'by_column',
                'column_index' => $columnIndex,
            ];
        }

        $exactVisibleText = $this->extractExactVisibleTextMatch($normalizedPrompt, $textObjects);
        if ($exactVisibleText !== null) {
            return [
                'selector_type' => 'by_text',
                'match' => $exactVisibleText,
                'match_mode' => 'exact',
            ];
        }

        if ($this->promptLooksLikeTextStyleRequest($normalizedPrompt)) {
            if (preg_match('/\btitle\b|\bheader\b/', $normalizedPrompt)) {
                return ['selector_type' => 'title'];
            }

            if (preg_match('/\bsubtitle\b|\bsubheader\b/', $normalizedPrompt)) {
                return ['selector_type' => 'title'];
            }

            if (preg_match('/\bfooter\b/', $normalizedPrompt)) {
                return ['selector_type' => 'footer'];
            }
        }

        return null;
    }

    /**
     * @param  array<string, mixed>  $validation
     * @param  array<string, mixed>  $invalidPlan
     */
    public function buildRetryPrompt(string $prompt, array $validation, array $invalidPlan = [], array $context = []): string
    {
        $errors = array_values(array_filter(
            is_array($validation['errors'] ?? null) ? $validation['errors'] : [],
            static fn (mixed $error): bool => is_string($error) && trim($error) !== '',
        ));

        $contextSummary = $this->retryContextSummary($context);
        $correctionInstruction = in_array(
            'The action set_fill is missing target/targets and no target_selectors were provided.',
            $errors,
            true,
        )
            ? "Correction instruction: Return selector_action_list using the narrowest safe target_selectors available, or return explicit target actions only for the uniquely resolved editable text objects.\n"
            : '';

        $retryPrompt = trim($prompt)."\n\n";
        if ($contextSummary !== '') {
            $retryPrompt .= "Current editor snapshot/object targets:\n{$contextSummary}\n\n";
        }
        $retryPrompt .= "Your previous response cannot be applied to Fabric.js.\n";
        $retryPrompt .= "The user asked:\n{$prompt}\n\n";
        $retryPrompt .= "Current canvas snapshot:\n".json_encode($context, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES)."\n\n";
        $retryPrompt .= "Your previous response:\n".json_encode($invalidPlan, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES)."\n\n";
        $retryPrompt .= "Return only corrected JSON using one of:\n";
        $retryPrompt .= "- action_plan\n";
        $retryPrompt .= "- fabric_patch\n";
        $retryPrompt .= "- full_canvas_json\n";
        $retryPrompt .= "- needs_clarification\n";
        $retryPrompt .= "- chat_answer\n\n";
        $retryPrompt .= "If the user requested a board edit, do not return an empty patch.\n";
        $retryPrompt .= "If you cannot perform the edit safely, repair the JSON or return a deterministic action_plan/full_canvas_json fallback instead of clarification.\n";
        $retryPrompt .= "For \"Add winners from 2018 to 2024\", generate dummy winner names and return fabric_patch or full_canvas_json.\n";
        if ($correctionInstruction !== '') {
            $retryPrompt .= $correctionInstruction."\n";
        }
        $retryPrompt .= "Return only corrected JSON. Do not explain. Convert your previous response into one of the supported editor output formats.\n";

        return $retryPrompt;
    }

    /**
     * @param  array<string, mixed>  $plan
     * @return array<int, array<string, mixed>>
     */
    protected function selectors(array $plan): array
    {
        return array_values(array_filter(
            is_array($plan['target_selectors'] ?? null) ? $plan['target_selectors'] : [],
            static fn (mixed $selector): bool => is_array($selector),
        ));
    }

    /**
     * @param  array<string, mixed>  $plan
     * @return array<int, array<string, mixed>>
     */
    protected function actions(array $plan): array
    {
        return array_values(array_filter(
            is_array($plan['actions'] ?? null) ? $plan['actions'] : [],
            static fn (mixed $action): bool => is_array($action),
        ));
    }

    /**
     * @param  array<string, mixed>  $action
     */
    protected function hasExplicitActionTarget(array $action): bool
    {
        if (filled($action['target'] ?? null)) {
            return true;
        }

        if (! is_array($action['targets'] ?? null)) {
            return false;
        }

        return array_values(array_filter(
            $action['targets'],
            static fn (mixed $target): bool => is_string($target) && trim($target) !== '',
        )) !== [];
    }

    protected function actionRequiresTarget(string $type): bool
    {
        return in_array($type, [
            'set_fill',
            'set_stroke',
            'set_stroke_width',
            'set_opacity',
            'set_radius',
            'update_text',
            'move_object',
            'remove_object',
            'set_layer_order',
        ], true);
    }

    protected function missingTargetError(string $type): string
    {
        return "The action {$type} is missing target/targets and no target_selectors were provided.";
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    protected function patches(array $plan): array
    {
        if (! is_array($plan['patch'] ?? null)) {
            return [];
        }

        return array_values(array_filter(
            $plan['patch'],
            static fn (mixed $patch): bool => is_array($patch),
        ));
    }

    /**
     * @param  array<string, mixed>  $operation
     * @param  array<int, string>  $errors
     */
    protected function validateSetPropsPatchOperation(array $operation, int $index, array &$errors): void
    {
        if (! filled($operation['target'] ?? null)) {
            $errors[] = "Patch operation at index {$index} is missing a target.";
        }

        if (! is_array($operation['props'] ?? null) || $operation['props'] === []) {
            $errors[] = "Patch operation at index {$index} must include a props object.";
        }
    }

    /**
     * @param  array<string, mixed>  $operation
     * @param  array<int, string>  $errors
     */
    protected function validateSetPropsBySelectorPatchOperation(array $operation, int $index, array &$errors): void
    {
        if (! is_array($operation['selector'] ?? null)) {
            $errors[] = "Patch operation at index {$index} must include a selector object.";
        }

        if (! is_array($operation['props'] ?? null) || $operation['props'] === []) {
            $errors[] = "Patch operation at index {$index} must include a props object.";
        }
    }

    /**
     * @param  array<string, mixed>  $operation
     * @param  array<int, string>  $errors
     */
    protected function validateAddObjectPatchOperation(array $operation, int $index, array &$errors): void
    {
        if (! is_array($operation['object'] ?? null)) {
            $errors[] = "Patch operation at index {$index} must include an object payload.";
        }
    }

    /**
     * @param  array<string, mixed>  $operation
     * @param  array<int, string>  $errors
     */
    protected function validateRemoveObjectPatchOperation(array $operation, int $index, array &$errors): void
    {
        if (! filled($operation['target'] ?? null)) {
            $errors[] = "Patch operation at index {$index} is missing a target.";
        }
    }

    /**
     * @param  array<string, mixed>  $operation
     * @param  array<int, string>  $errors
     */
    protected function validateReplaceCanvasPatchOperation(array $operation, int $index, array &$errors): void
    {
        if (! is_array($operation['canvas_json'] ?? null)) {
            $errors[] = "Patch operation at index {$index} must include a canvas_json object.";
        }
    }

    /**
     * @param  array<int, array<string, mixed>>  $actions
     */
    protected function containsDestructiveAction(array $actions): bool
    {
        foreach ($actions as $action) {
            $type = strtolower(trim((string) ($action['type'] ?? '')));
            if (in_array($type, ['remove_object', 'remove_board_entries', 'replace_board_entries'], true)) {
                return true;
            }
        }

        return false;
    }

    /**
     * @param  array<string, mixed>  $action
     * @param  array<int, string>  $errors
     */
    protected function validateActionParameters(array $action, string $type, int $index, array &$errors): void
    {
        $value = $action['value'] ?? null;

        if (in_array($type, ['set_fill', 'set_stroke'], true) && ! filled($value)) {
            $errors[] = "Action at index {$index} must include a color value.";
        }

        if (in_array($type, ['set_stroke_width', 'set_opacity', 'set_radius'], true) && ! is_numeric($value)) {
            $errors[] = "Action at index {$index} must include a numeric value.";
        }

        if ($type === 'set_layer_order' && ! in_array(strtolower(trim((string) $value)), ['front', 'back', 'forward', 'backward'], true)) {
            $errors[] = "Action at index {$index} must include a valid layer order value.";
        }

        if (in_array($type, ['set_board_type', 'set_board_profile', 'set_style', 'set_finish', 'set_size', 'change_board_profile', 'change_board_finish'], true) && ! filled($value)) {
            $errors[] = "Action at index {$index} must include a value.";
        }

        if ($type === 'change_board_theme' && ! (
            filled($action['board_profile'] ?? $action['value'] ?? null)
            || filled($action['finish_key'] ?? $action['value'] ?? null)
            || filled($action['board_type_key'] ?? null)
        )) {
            $errors[] = "Action at index {$index} must include a board profile, finish, or board type.";
        }

        if ($type === 'toggle_extra' && ! filled($action['key'] ?? $action['value'] ?? null)) {
            $errors[] = "Action at index {$index} must include an extra key.";
        }

        if ($type === 'set_delivery_option' && ! filled($value)) {
            $errors[] = "Action at index {$index} must include a delivery option value.";
        }

        if (in_array($type, ['append_board_entries', 'replace_board_entries'], true) && ! $this->hasBoardEntriesPayload($action)) {
            $errors[] = "Action at index {$index} must include entries.";
        }

        if ($type === 'update_board_entry' && ! $this->hasBoardEntryUpdatePayload($action)) {
            $errors[] = "Action at index {$index} must include a year and a name.";
        }

        if ($type === 'remove_board_entries' && ! $this->hasBoardEntryRemovalPayload($action)) {
            $errors[] = "Action at index {$index} must include years to remove.";
        }

        if ($type === 'cleanup_sample_text' && ! filled($action['target'] ?? null) && ! filled($action['targets'] ?? null)) {
            $errors[] = "Action at index {$index} must include a target or targets list.";
        }

        if ($type === 'move_object' && ! $this->hasMovePayload($action)) {
            $errors[] = "Action at index {$index} must include position coordinates.";
        }

        if (
            $type === 'add_dividing_line' &&
            ! filled($action['orientation'] ?? null) &&
            ! filled(data_get($action, 'placement.mode'))
        ) {
            $errors[] = "Action at index {$index} must include an orientation or placement mode.";
        }

        if ($type === 'add_shape' && ! filled($action['shape_type'] ?? null)) {
            $errors[] = "Action at index {$index} must include a shape_type.";
        }

        if (in_array($type, ['create_template_from_scratch', 'create_honour_board', 'modify_honour_board'], true) && ! $this->hasCreateTemplatePayload($action)) {
            $errors[] = "Action at index {$index} must include template creation details.";
        }
    }

    /**
     * @param  array<string, mixed>  $action
     */
    protected function hasBoardEntriesPayload(array $action): bool
    {
        $entries = $action['entries'] ?? data_get($action, 'value.entries');

        return is_array($entries) && array_values(array_filter($entries, static fn (mixed $entry): bool => is_array($entry))) !== [];
    }

    /**
     * @param  array<string, mixed>  $action
     */
    protected function hasBoardEntryUpdatePayload(array $action): bool
    {
        $value = is_array($action['value'] ?? null) ? $action['value'] : [];

        return filled($action['year'] ?? $value['year'] ?? null)
            && filled($action['name'] ?? $value['name'] ?? null);
    }

    /**
     * @param  array<string, mixed>  $action
     */
    protected function hasBoardEntryRemovalPayload(array $action): bool
    {
        $value = is_array($action['value'] ?? null) ? $action['value'] : [];
        $years = $action['years'] ?? ($value['years'] ?? null);

        if (is_array($years)) {
            return array_values(array_filter($years, static fn (mixed $year): bool => is_string($year) && trim($year) !== '')) !== [];
        }

        return filled($years);
    }

    /**
     * @param  array<string, mixed>  $action
     */
    protected function hasMovePayload(array $action): bool
    {
        $position = is_array($action['position'] ?? null) ? $action['position'] : [];

        return (is_numeric($action['x'] ?? null) && is_numeric($action['y'] ?? null))
            || (is_numeric($position['x'] ?? null) && is_numeric($position['y'] ?? null));
    }

    /**
     * @param  array<string, mixed>  $action
     */
    protected function hasCreateTemplatePayload(array $action): bool
    {
        foreach (['board_profile', 'board_type_key', 'board_type', 'finish_key', 'size_key', 'title', 'subtitle', 'organization_name', 'entries', 'headings'] as $key) {
            if (filled(data_get($action, $key))) {
                return true;
            }
        }

        return false;
    }

    /**
     * @param  array<int, array<string, mixed>>  $textObjects
     * @param  array<int, array<string, mixed>>  $shapeObjects
     */
    protected function looksLikeTextStylePromptText(string $prompt): bool
    {
        return Str::contains($prompt, [
            'text',
            'colour',
            'color',
            'all text',
            'the text',
            'title',
            'footer',
            'heading',
            'headings',
            'name',
            'names',
            'year',
            'years',
        ]);
    }

    protected function promptSelectorType(string $prompt): string
    {
        if (preg_match('/\bselected object\b|\bselected\b|\bcurrent\b/', $prompt)) {
            return 'selected_object';
        }

        if (preg_match('/\bfooter\b/', $prompt)) {
            return 'footer';
        }

        if (preg_match('/\bheadings?\b/', $prompt)) {
            return 'headings';
        }

        if (preg_match('/\bnames?\b/', $prompt)) {
            return 'winner_names';
        }

        if (preg_match('/\byears?\b/', $prompt)) {
            return 'winner_years';
        }

        if (preg_match('/\btitle\b/', $prompt)) {
            return 'title';
        }

        return 'all_text';
    }

    protected function retryContextSummary(array $context): string
    {
        if ($context === []) {
            return '';
        }

        $currentState = is_array($context['current_state'] ?? null) ? $context['current_state'] : [];
        $textObjects = array_values(array_filter(
            is_array($currentState['text_objects'] ?? null) ? $currentState['text_objects'] : [],
            static fn (mixed $object): bool => is_array($object),
        ));
        $shapeObjects = array_values(array_filter(
            is_array($currentState['shape_objects'] ?? null) ? $currentState['shape_objects'] : [],
            static fn (mixed $object): bool => is_array($object),
        ));
        $selectedObject = is_array($currentState['selected_object'] ?? null) ? $currentState['selected_object'] : null;
        $summary = [
            'selected_object' => $selectedObject,
            'text_targets' => array_values(array_filter(array_map(
                static fn (array $object): string => trim((string) ($object['aiTarget'] ?? $object['target'] ?? $object['name'] ?? '')),
                $textObjects,
            ))),
            'shape_targets' => array_values(array_filter(array_map(
                static fn (array $object): string => trim((string) ($object['aiTarget'] ?? $object['target'] ?? $object['name'] ?? '')),
                $shapeObjects,
            ))),
        ];

        return json_encode($summary, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES) ?: '';
    }

    protected function responseType(array $plan): string
    {
        return strtolower(trim((string) ($plan['response_type'] ?? $plan['mode'] ?? '')));
    }

    protected function promptRefersToSelection(string $prompt): bool
    {
        return (bool) preg_match('/\b(this|selected|current|that|it)\b/', $prompt);
    }

    protected function promptExplicitlyBroadensTextScope(string $prompt): bool
    {
        return (bool) preg_match('/\b(all text|every text|all editable text|entire board|whole board|all objects|all items)\b/', $prompt);
    }

    protected function promptLooksLikeTextStyleRequest(string $prompt): bool
    {
        return (bool) preg_match('/\b(colour|color|fill|font color|text color|title color|gold|white|black|silver|navy|blue|red|green|orange|purple)\b/', $prompt);
    }

    protected function extractPromptColumnIndex(string $prompt): ?int
    {
        if (preg_match('/\b(column|col)\s*(1|2|3|4|5|6|7|8|9|10)\b/', $prompt, $matches) === 1) {
            $column = (int) ($matches[2] ?? 0);

            return $column > 0 ? $column : null;
        }

        if (preg_match('/\b(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth)\s+column\b/', $prompt, $matches) === 1) {
            $ordinalMap = [
                'first' => 1,
                'second' => 2,
                'third' => 3,
                'fourth' => 4,
                'fifth' => 5,
                'sixth' => 6,
                'seventh' => 7,
                'eighth' => 8,
                'ninth' => 9,
                'tenth' => 10,
            ];

            return $ordinalMap[$matches[1]] ?? null;
        }

        return null;
    }

    /**
     * @param  array<int, array<string, mixed>>  $textObjects
     */
    protected function extractExactVisibleTextMatch(string $prompt, array $textObjects): ?string
    {
        $promptTexts = [];

        if (preg_match_all('/["\x{201C}](.+?)["\x{201D}]/u', $prompt, $matches) > 0) {
            foreach ($matches[1] ?? [] as $match) {
                $text = trim((string) $match);
                if ($text !== '') {
                    $promptTexts[] = $text;
                }
            }
        }

        $normalizedPrompt = $this->normalizeComparableText($prompt);

        foreach ($textObjects as $object) {
            $text = trim((string) ($object['text'] ?? ''));
            if ($text === '') {
                continue;
            }

            $normalizedText = $this->normalizeComparableText($text);

            if (in_array($text, $promptTexts, true)) {
                return $text;
            }

            if ($normalizedText !== '' && $normalizedText === $normalizedPrompt) {
                return $text;
            }

            if ($normalizedText !== '' && preg_match('/\b'.preg_quote($normalizedText, '/').'\b/i', $normalizedPrompt) === 1) {
                return $text;
            }
        }

        return null;
    }

    protected function normalizeComparableText(string $value): string
    {
        $text = strtolower(trim($value));

        if ($text === '') {
            return '';
        }

        $text = preg_replace('/[\x{2013}\x{2014}]/u', '-', $text) ?: $text;
        $text = preg_replace('/[^\pL\pN]+/u', ' ', $text) ?: $text;

        return trim(preg_replace('/\s+/', ' ', $text) ?: $text);
    }
}
