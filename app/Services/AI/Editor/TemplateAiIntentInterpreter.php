<?php

namespace App\Services\AI\Editor;

use App\Support\Boards\BoardProfileNormalizer;
use Illuminate\Support\Arr;
use Illuminate\Support\Str;

class TemplateAiIntentInterpreter
{
    /**
     * @param  array<string, mixed>  $context
     * @return array<string, mixed>
     */
    public function interpret(string $prompt, array $context): array
    {
        $normalizedPrompt = Str::of($prompt)->lower()->squish()->value();
        $selectedObject = Arr::get($context, 'current_state.selected_object', []);
        $textObjects = array_values(array_filter(
            Arr::get($context, 'current_state.text_objects', []),
            static fn (mixed $object): bool => is_array($object),
        ));
        $semanticObjects = array_values(array_filter(
            Arr::get($context, 'current_state.semantic_objects', []),
            static fn (mixed $object): bool => is_array($object),
        ));
        $allowedTargets = array_values(array_filter(
            Arr::get($context, 'allowed_values.targets', []),
            static fn (mixed $target): bool => is_string($target) && $target !== '',
        ));

        $intent = [
            'summary' => '',
            'warnings' => [],
            'actions' => [],
            'strategy' => 'provider_first',
            'operation' => null,
            'mode' => $this->detectMode($normalizedPrompt),
            'operation_mode' => $this->detectOperationMode($normalizedPrompt),
            'preserve_existing' => ! $this->looksLikeDestructiveDeleteRequest($normalizedPrompt),
            'resolved_targets' => [],
            'board_plan' => [
                'board_type' => $this->detectBoardType($normalizedPrompt),
                'board_profile' => $this->detectBoardProfile($normalizedPrompt),
                'board_finish' => $this->detectBoardFinish($normalizedPrompt, $context),
                'board_theme' => $this->detectBoardTheme($normalizedPrompt),
                'board_size' => $this->detectBoardSize($normalizedPrompt, $context),
                'columns' => $this->detectColumnCount($normalizedPrompt),
                'entries' => $this->extractNamedEntries($prompt),
                'title' => $this->extractTitle($prompt),
                'organization_name' => $this->extractOrganizationName($prompt),
            ],
        ];

        if ($this->looksLikeDummyDataRequest($normalizedPrompt)) {
            $actions = $this->buildDummyDataActions($allowedTargets);

            if ($actions !== []) {
                $intent['summary'] = 'Append sample names and years to the board columns.';
                $intent['actions'] = $actions;
                $intent['strategy'] = 'fallback_preferred';
                $intent['operation'] = 'append_entries';
                $intent['mode'] = 'add_entries';
                $intent['resolved_targets'] = array_values(array_unique(array_map(
                    static fn (array $action): string => (string) ($action['target'] ?? 'content'),
                    $actions,
                )));

                return $intent;
            }
        }

        $cleanupActions = $this->buildCleanupSampleTextActions($prompt, $normalizedPrompt, $context, $textObjects, $semanticObjects);
        $winnerActions = $this->buildWinnerActions($prompt, $normalizedPrompt, $context);

        if ($cleanupActions !== [] && $winnerActions !== []) {
            $combinedActions = array_values(array_merge($cleanupActions, $winnerActions));

            $intent['summary'] = 'Remove sample or placeholder text and add winner rows and years while preserving the board design.';
            $intent['actions'] = $combinedActions;
            $intent['strategy'] = 'fallback_preferred';
            $intent['operation'] = 'cleanup_and_append';
            $intent['mode'] = 'edit_existing_template';
            $intent['operation_mode'] = 'cleanup_and_append';
            $intent['resolved_targets'] = array_values(array_unique(array_map(
                static fn (array $action): string => (string) ($action['target'] ?? ''),
                $combinedActions,
            )));

            return $intent;
        }

        $boardProfileAction = $this->buildBoardProfileAction($prompt, $normalizedPrompt, $context);

        if ($boardProfileAction !== null) {
            $intent['summary'] = 'Update the board profile.';
            $intent['actions'] = [$boardProfileAction];
            $intent['strategy'] = 'fallback_preferred';
            $intent['operation'] = 'profile';
            $intent['mode'] = 'theme_change';

            return $intent;
        }

        $layoutColumnsActions = $this->buildLayoutColumnsAction($prompt, $normalizedPrompt, $context);

        if ($layoutColumnsActions !== []) {
            $firstLayoutAction = $layoutColumnsActions[0];
            $intent['summary'] = (int) ($firstLayoutAction['columns'] ?? 0) === 1
                ? 'Collapse the board into a single column.'
                : sprintf('Change the board layout to %d columns.', (int) $firstLayoutAction['columns']);
            $intent['actions'] = $layoutColumnsActions;
            $intent['strategy'] = 'fallback_preferred';
            $intent['operation'] = 'layout';
            $intent['mode'] = 'layout_change';
            $intent['resolved_targets'] = ['content'];

            return $intent;
        }

        $createBoardActions = $this->buildCreateHonourBoardActions($prompt, $normalizedPrompt, $context);

        if ($createBoardActions !== []) {
            $intent['summary'] = $this->looksLikeEntriesRequest($normalizedPrompt)
                ? 'Create a complete honour board layout and populate it with winner rows.'
                : 'Create a complete honour board layout with balanced columns and placeholders.';
            $intent['actions'] = $createBoardActions;
            $intent['strategy'] = 'fallback_preferred';
            $intent['operation'] = 'create_board';
            $intent['mode'] = 'create_new_template';
            $intent['resolved_targets'] = array_values(array_unique(array_map(
                static fn (array $action): string => (string) ($action['target'] ?? 'content'),
                $createBoardActions,
            )));

            return $intent;
        }

        $dividerActions = $this->buildDividerActions($prompt, $normalizedPrompt, $context);

        if ($dividerActions !== []) {
            $intent['summary'] = count($dividerActions) > 1
                ? 'Add divider lines to the board.'
                : 'Add a divider line to the board.';
            $intent['actions'] = $dividerActions;
            $intent['strategy'] = 'fallback_preferred';
            $intent['operation'] = 'add_divider';
            $intent['mode'] = 'content_patch';
            $intent['resolved_targets'] = array_values(array_unique(array_map(
                static fn (array $action): string => (string) ($action['target'] ?? 'content'),
                $dividerActions,
            )));

            return $intent;
        }

        if ($this->looksLikeBorderRequest($normalizedPrompt)) {
            $actions = $this->buildBorderActions($normalizedPrompt, $context);

            if ($actions !== []) {
                $intent['summary'] = str_contains($normalizedPrompt, 'double border')
                    ? 'Add a double border around the board.'
                    : 'Add a border around the board.';
                $intent['actions'] = $actions;
                $intent['strategy'] = 'fallback_preferred';
                $intent['operation'] = 'border';
                $intent['mode'] = 'layout_change';
                $intent['resolved_targets'] = ['board-background'];

                return $intent;
            }
        }

        $dividerColorAction = $this->buildDividerColorAction($prompt, $normalizedPrompt, $context);

        if ($dividerColorAction !== null) {
            $intent['summary'] = 'Update the divider line colour.';
            $intent['actions'] = [$dividerColorAction];
            $intent['strategy'] = 'fallback_preferred';
            $intent['operation'] = 'divider_style';
            $intent['mode'] = 'style_existing';
            $intent['resolved_targets'] = [(string) ($dividerColorAction['target'] ?? 'column-divider-1')];

            return $intent;
        }

        $logoAction = $this->buildLogoArrangementAction($prompt, $normalizedPrompt, $context);

        if (is_array($logoAction)) {
            if (($logoAction['response_type'] ?? null) === 'needs_clarification') {
                $intent['summary'] = (string) ($logoAction['message'] ?? 'Please upload or select a logo first.');
                $intent['actions'] = [];
                $intent['strategy'] = 'fallback_preferred';
                $intent['operation'] = 'logo_clarification';
                $intent['mode'] = 'answer_question';
                $intent['response_type'] = 'needs_clarification';
                $intent['requires_confirmation'] = false;
                $intent['message'] = (string) ($logoAction['message'] ?? 'Please upload or select a logo first.');

                return $intent;
            }

            $actions = is_array($logoAction['actions'] ?? null) ? $logoAction['actions'] : [];
            if ($actions !== []) {
                $intent['summary'] = (string) ($logoAction['summary'] ?? 'Arrange the logo on the board.');
                $intent['actions'] = $actions;
                $intent['strategy'] = 'fallback_preferred';
                $intent['operation'] = 'logo_arrangement';
                $intent['mode'] = 'layout_change';
                $intent['resolved_targets'] = array_values(array_unique(array_map(
                    static fn (array $action): string => (string) ($action['target'] ?? 'logo'),
                    $actions,
                )));

                return $intent;
            }
        }

        $explicitTextUpdateAction = $this->buildExplicitTextUpdateAction(
            prompt: $prompt,
            normalizedPrompt: $normalizedPrompt,
            allowedTargets: $allowedTargets,
        );

        if ($explicitTextUpdateAction !== null) {
            $intent['summary'] = 'Update the requested board text target.';
            $intent['actions'] = [$explicitTextUpdateAction];
            $intent['strategy'] = 'fallback_preferred';
            $intent['operation'] = 'text_replace';
            $intent['mode'] = 'text_edit';
            $intent['resolved_targets'] = [(string) ($explicitTextUpdateAction['target'] ?? '')];

            return $intent;
        }

        $backgroundFillAction = $this->buildBoardBackgroundFillAction($prompt, $normalizedPrompt, $context);

        if ($backgroundFillAction !== null) {
            $intent['summary'] = 'Update the board background fill.';
            $intent['actions'] = [$backgroundFillAction];
            $intent['strategy'] = 'fallback_preferred';
            $intent['operation'] = 'background_fill';
            $intent['mode'] = 'theme_change';

            return $intent;
        }

        $finishAction = $this->buildFinishAction($normalizedPrompt, $context);

        if ($finishAction !== null) {
            $intent['summary'] = 'Update the board finish.';
            $intent['actions'] = [$finishAction];
            $intent['strategy'] = 'fallback_when_empty';
            $intent['operation'] = 'finish';
            $intent['mode'] = 'theme_change';

            return $intent;
        }

        $textInsertAction = $this->buildTextInsertAction(
            prompt: $prompt,
            normalizedPrompt: $normalizedPrompt,
            allowedTargets: $allowedTargets,
        );

        if ($textInsertAction !== null) {
            $intent['summary'] = 'Add a new text line without replacing existing text.';
            $intent['actions'] = [$textInsertAction];
            $intent['strategy'] = 'fallback_preferred';
            $intent['operation'] = 'add_text';
            $intent['mode'] = 'text_edit';
            $intent['resolved_targets'] = [(string) ($textInsertAction['target'] ?? 'content')];

            return $intent;
        }

        $updateWinnerActions = $this->buildUpdateWinnerEntryActions($prompt, $normalizedPrompt, $context, $semanticObjects);

        if ($updateWinnerActions !== []) {
            $intent['summary'] = 'Update the requested winner entry.';
            $intent['actions'] = $updateWinnerActions;
            $intent['strategy'] = 'fallback_preferred';
            $intent['operation'] = 'update_entry';
            $intent['mode'] = 'edit_existing_template';
            $intent['resolved_targets'] = array_values(array_unique(array_map(
                static fn (array $action): string => (string) ($action['target'] ?? 'winner-entries'),
                $updateWinnerActions,
            )));

            return $intent;
        }

        if ($cleanupActions !== []) {
            $intent['summary'] = 'Remove sample or placeholder text while preserving the board design.';
            $intent['actions'] = $cleanupActions;
            $intent['strategy'] = 'fallback_preferred';
            $intent['operation'] = 'cleanup_sample_text';
            $intent['mode'] = 'edit_existing_template';
            $intent['resolved_targets'] = array_values(array_unique(array_map(
                static fn (array $action): string => (string) ($action['target'] ?? ''),
                $cleanupActions,
            )));

            return $intent;
        }

        $deleteWinnerActions = $this->buildDeleteWinnerActions($prompt, $normalizedPrompt, $context, $semanticObjects);

        if ($deleteWinnerActions !== []) {
            $intent['summary'] = 'Remove winner entries from the requested year range.';
            $intent['actions'] = $deleteWinnerActions;
            $intent['strategy'] = 'fallback_preferred';
            $intent['operation'] = 'delete_entries';
            $intent['mode'] = 'delete_existing';
            $intent['resolved_targets'] = array_values(array_unique(array_map(
                static fn (array $action): string => (string) ($action['target'] ?? 'winner-entries'),
                $deleteWinnerActions,
            )));

            return $intent;
        }

        if ($winnerActions !== []) {
            $intent['summary'] = $this->hasExistingBoardColumns($context)
                ? 'Add winner rows and years to the existing honour board layout.'
                : 'Create a clean winner list from the provided year range.';
            $intent['actions'] = $winnerActions;
            $intent['strategy'] = 'fallback_preferred';
            $intent['operation'] = 'append_entries';
            $intent['mode'] = 'add_entries';
            $intent['resolved_targets'] = array_values(array_unique(array_map(
                static fn (array $action): string => (string) ($action['target'] ?? 'content'),
                $winnerActions,
            )));

            return $intent;
        }

        $textColorActions = $this->buildTextColorActions(
            prompt: $prompt,
            normalizedPrompt: $normalizedPrompt,
            textObjects: $textObjects,
            selectedObject: is_array($selectedObject) ? $selectedObject : [],
            semanticObjects: $semanticObjects,
            allowedTargets: $allowedTargets,
        );
        $textStyleActions = $this->buildTextStyleActions(
            prompt: $prompt,
            normalizedPrompt: $normalizedPrompt,
            textObjects: $textObjects,
            selectedObject: is_array($selectedObject) ? $selectedObject : [],
            semanticObjects: $semanticObjects,
            allowedTargets: $allowedTargets,
        );

        if ($textColorActions !== [] || $textStyleActions !== []) {
            $actions = array_values(array_merge($textColorActions, $textStyleActions));
            $intent['summary'] = $this->summarizeTextStyleActions($actions, $normalizedPrompt, $semanticObjects);
            $intent['actions'] = $actions;
            $intent['strategy'] = 'fallback_preferred';
            $intent['operation'] = 'text_style';
            $intent['mode'] = 'text_edit';
            $intent['resolved_targets'] = array_values(array_unique(array_map(
                static fn (array $action): string => (string) ($action['target'] ?? ''),
                $actions,
            )));

            return $intent;
        }

        return $intent;
    }

    protected function hasExplicitDestructiveVerb(string $prompt): bool
    {
        return $this->looksLikeDestructiveDeleteRequest($prompt);
    }

    protected function detectMode(string $prompt): string
    {
        if ($this->looksLikeCreationRequest($prompt)) {
            return 'create_new_template';
        }

        if ($this->looksLikeEntriesRequest($prompt)) {
            return 'add_entries';
        }

        if ($this->looksLikeTextReplacementRequest($prompt)) {
            return 'text_edit';
        }

        if ($this->looksLikeThemeRequest($prompt)) {
            return 'theme_change';
        }

        if ($this->looksLikeLayoutRequest($prompt)) {
            return 'layout_change';
        }

        if ($this->looksLikeBoardShapeRequest($prompt)) {
            return 'board_shape_change';
        }

        if ($this->looksLikeModifyRequest($prompt)) {
            return 'modify_existing_template';
        }

        return 'unknown';
    }

    protected function detectOperationMode(string $prompt): string
    {
        if ($this->looksLikeCleanupAndEntriesRequest($prompt)) {
            return 'cleanup_and_append';
        }

        if ($this->looksLikeCleanupRequest($prompt)) {
            return 'cleanup_placeholders';
        }

        if ($this->looksLikeDestructiveDeleteRequest($prompt)) {
            return 'delete_patch';
        }

        if ($this->looksLikeCreationRequest($prompt)) {
            return 'create_new';
        }

        if ($this->looksLikeLayoutRequest($prompt) || $this->looksLikeBoardShapeRequest($prompt)) {
            return 'layout_change';
        }

        if ($this->looksLikeDividerRequest($prompt)) {
            return 'content_patch';
        }

        if ($this->looksLikeContentPatchRequest($prompt)) {
            return 'content_patch';
        }

        if ($this->looksLikeStylePatchRequest($prompt)) {
            return 'style_existing';
        }

        if ($this->looksLikeGenericEditRequest($prompt)) {
            return 'edit_existing';
        }

        return 'unknown';
    }

    protected function looksLikeCreationRequest(string $prompt): bool
    {
        return (bool) preg_match('/\b(create|build|design|make|generate)\b.*\b(board|honour board|honor board|template)\b|\bfrom scratch\b|\bnew honour board\b|\bnew honor board\b|\bturn this into\b|\bturn it into\b|\byes please\b|\bgo ahead\b|\bdo it\b|\bgenerate it\b|\bjust generate it\b|\bwhatever looks best\b|\bmake something professional\b|\bneed something for awards\b|\bcreate something for school\b|\bturn this into a sports awards board\b|\buse placeholders\b|\buse dummy names\b/', $prompt);
    }

    protected function looksLikeModifyRequest(string $prompt): bool
    {
        return (bool) preg_match('/\b(change|update|edit|adjust|revise|make)\b/', $prompt)
            || str_contains($prompt, 'keep the existing')
            || str_contains($prompt, 'preserve the design')
            || str_contains($prompt, 'keep this design but change the names')
            || str_contains($prompt, 'keep the content but change the design')
            || str_contains($prompt, 'turn this into');
    }

    protected function looksLikeEntriesRequest(string $prompt): bool
    {
        return (bool) preg_match('/\b(name|names|winner|winners|winner list|honour roll|honor roll|champion|champions|year|years|award|awards|entry|entries|column|columns)\b/', $prompt)
            && (bool) preg_match('/\b(add|append|include|insert|replace|update|more|extra|additional)\b/', $prompt);
    }

    protected function looksLikeContentPatchRequest(string $prompt): bool
    {
        return $this->looksLikeWinnerAppendRequest($prompt)
            || $this->looksLikeDividerRequest($prompt)
            || $this->looksLikeTextInsertionRequest($prompt);
    }

    protected function looksLikeTextInsertionRequest(string $prompt): bool
    {
        if ($this->looksLikeDividerRequest($prompt)) {
            return false;
        }

        return (bool) preg_match('/\b(add|insert|include|append)\b.*\b(text|line|title|subtitle|footer)\b/', $prompt)
            || (bool) preg_match('/\b(under|below|underneath)\s+(?:the\s+)?title\b/', $prompt);
    }

    protected function looksLikeDividerRequest(string $prompt): bool
    {
        return (bool) preg_match('/\b(divider|dividing line|dividing lines|separator|separator line|separator lines|rule|column divider|row divider|line between columns|line between rows|between columns|between rows|under the heading|under heading|after the first section|after section|before section|between column \d+ and column \d+|between rows?)\b/', $prompt)
            || (bool) preg_match('/\b(add|insert|include|append|put|place)\b.*\b(line|lines)\b/', $prompt);
    }

    protected function looksLikeStylePatchRequest(string $prompt): bool
    {
        return (bool) preg_match('/\b(colour|color|font size|font-size|larger|bigger|smaller|centered|centred|center|align|bold|italic|gold|silver|navy|white|black|fill|stroke|move|layer)\b/', $prompt);
    }

    /**
     * @param  array<string, mixed>  $context
     * @return array<string, mixed>|null
     */
    protected function buildBoardProfileAction(string $prompt, string $normalizedPrompt, array $context): ?array
    {
        $existingObjects = (int) data_get($context, 'current_state.object_index_summary.total_objects', 0);

        if ($existingObjects <= 0) {
            return null;
        }

        if (! BoardProfileNormalizer::promptReferencesBoardProfile($normalizedPrompt)) {
            return null;
        }

        $profile = BoardProfileNormalizer::detectFromPrompt($normalizedPrompt);

        if (! is_string($profile) || $profile === '') {
            return null;
        }

        return [
            'type' => 'set_board_profile',
            'value' => $profile,
            'board_profile' => $profile,
        ];
    }

    /**
     * @param  array<string, mixed>  $context
     * @return array<string, mixed>|null
     */
    /**
     * @return array<int, array<string, mixed>>
     */
    protected function buildLayoutColumnsAction(string $prompt, string $normalizedPrompt, array $context): array
    {
        if (! $this->looksLikeLayoutRequest($normalizedPrompt)) {
            return [];
        }

        $columns = $this->detectColumnCount($normalizedPrompt);
        if (! is_int($columns) || $columns < 1) {
            return [];
        }

        $actions = [[
            'type' => 'change_layout_columns',
            'columns' => $columns,
            'preserve_existing_design' => true,
        ]];

        if (preg_match('/\bblack\b.*\b(divider|dividing line|separator|line)\b|\b(divider|dividing line|separator|line)\b.*\bblack\b/', $normalizedPrompt) === 1) {
            $actions[] = [
                'type' => 'set_stroke',
                'target' => 'column-divider-1',
                'value' => '#000000',
            ];
        } elseif (preg_match('/\bgold\b.*\b(divider|dividing line|separator|line)\b|\b(divider|dividing line|separator|line)\b.*\bgold\b/', $normalizedPrompt) === 1) {
            $actions[] = [
                'type' => 'set_stroke',
                'target' => 'column-divider-1',
                'value' => '#D4AF37',
            ];
        } elseif (preg_match('/\bblue\b.*\b(divider|dividing line|separator|line)\b|\b(divider|dividing line|separator|line)\b.*\bblue\b/', $normalizedPrompt) === 1) {
            $actions[] = [
                'type' => 'set_stroke',
                'target' => 'column-divider-1',
                'value' => '#2563EB',
            ];
        }

        return $actions;
    }

    protected function looksLikeCleanupRequest(string $prompt): bool
    {
        if (! preg_match('/\b(delete|remove|clear|clean up|cleanup)\b/', $prompt)) {
            return false;
        }

        return (bool) preg_match('/\b(sample text|placeholder text|dummy text|test text|new text|optional subtitle|optional subheader|optional school name|optional organization name|placeholder|sample|dummy|test)\b/', $prompt);
    }

    /**
     * @param  array<string, mixed>  $context
     * @return array<int, array<string, mixed>>
     */
    protected function buildDividerActions(string $prompt, string $normalizedPrompt, array $context): array
    {
        if (! $this->looksLikeDividerRequest($normalizedPrompt)) {
            return [];
        }

        $count = $this->detectDividerCount($normalizedPrompt);
        $orientation = $this->detectDividerOrientation($normalizedPrompt, $context);
        $placement = $this->detectDividerPlacement($prompt, $normalizedPrompt, $orientation);

        return [[
            'type' => 'add_dividing_line',
            'target' => 'content',
            'orientation' => $orientation,
            'count' => $count,
            'placement' => $placement,
        ]];
    }

    protected function detectDividerOrientation(string $normalizedPrompt, array $context = []): string
    {
        if (preg_match('/\b(horizontal|row divider|between rows|between these rows|separate these two rows|under the heading|under heading|after the first section|after section|below|under|before section)\b/', $normalizedPrompt) === 1) {
            return 'horizontal';
        }

        if (preg_match('/\b(vertical|column divider|between columns|between column \d+ and column \d+)\b/', $normalizedPrompt) === 1) {
            return 'vertical';
        }

        if (preg_match('/\b(line between rows|line under|line below|separator after|separator below|rule under)\b/', $normalizedPrompt) === 1) {
            return 'horizontal';
        }

        if (preg_match('/\b(line between columns|separate these two columns|column separator)\b/', $normalizedPrompt) === 1) {
            return 'vertical';
        }

        $existingColumns = (int) data_get($context, 'current_state.object_index_summary.column_count', 0);

        if ($existingColumns >= 2 && preg_match('/\b(divider|separator|rule|line)\b/', $normalizedPrompt) === 1) {
            return 'vertical';
        }

        return 'vertical';
    }

    protected function detectDividerCount(string $normalizedPrompt): int
    {
        if (preg_match('/\b(one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:divider|dividing|separator|rule|line)s?\b/', $normalizedPrompt, $matches) === 1) {
            return max(1, min(10, $this->wordNumberToInt($matches[1])));
        }

        if (preg_match('/\b(\d{1,2})\s+(?:divider|dividing|separator|rule|line)s?\b/', $normalizedPrompt, $matches) === 1) {
            return max(1, min(10, (int) $matches[1]));
        }

        return 1;
    }

    protected function detectDividerPlacement(string $prompt, string $normalizedPrompt, string $orientation): array
    {
        $placement = [
            'mode' => 'auto',
            'fromColumn' => null,
            'toColumn' => null,
            'targetText' => null,
        ];

        if (preg_match('/\bbetween\s+column\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:and|to)\s+column\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\b/', $normalizedPrompt, $matches) === 1) {
            $placement['mode'] = 'between_columns';
            $placement['fromColumn'] = max(1, preg_match('/^\d+$/', $matches[1]) === 1 ? (int) $matches[1] : $this->wordNumberToInt($matches[1]));
            $placement['toColumn'] = max(1, preg_match('/^\d+$/', $matches[2]) === 1 ? (int) $matches[2] : $this->wordNumberToInt($matches[2]));
            return $placement;
        }

        if (preg_match('/\bbetween\s+rows?\b|\bbetween\s+these\s+rows\b|\bseparate\s+these\s+two\s+rows\b/', $normalizedPrompt) === 1) {
            $placement['mode'] = 'between_rows';
            return $placement;
        }

        if (preg_match('/\b(under|below|underneath|after|before)\s+(?:the\s+)?heading\b/', $normalizedPrompt) === 1 || preg_match('/\bunder\s+the\s+title\b/', $normalizedPrompt) === 1) {
            $placement['mode'] = 'under_heading';
            return $placement;
        }

        if (preg_match('/\bafter\s+the\s+first\s+section\b/', $normalizedPrompt) === 1) {
            $placement['mode'] = 'after_item';
            return $placement;
        }

        if (preg_match('/\bbefore\s+the\s+first\s+section\b/', $normalizedPrompt) === 1) {
            $placement['mode'] = 'before_item';
            return $placement;
        }

        if ($orientation === 'vertical' && preg_match('/\bcolumn divider\b|\bseparate\s+these\s+two\s+columns\b/', $prompt) === 1) {
            $placement['mode'] = 'between_columns';
            return $placement;
        }

        if ($orientation === 'horizontal' && preg_match('/\brow divider\b|\bseparate\s+these\s+two\s+rows\b/', $prompt) === 1) {
            $placement['mode'] = 'between_rows';
            return $placement;
        }

        return $placement;
    }

    protected function wordNumberToInt(string $value): int
    {
        return match (strtolower($value)) {
            'one' => 1,
            'two' => 2,
            'three' => 3,
            'four' => 4,
            'five' => 5,
            'six' => 6,
            'seven' => 7,
            'eight' => 8,
            'nine' => 9,
            'ten' => 10,
            default => 1,
        };
    }

    protected function looksLikeDestructiveDeleteRequest(string $prompt): bool
    {
        if ($this->looksLikeCleanupRequest($prompt)) {
            return false;
        }

        return (bool) preg_match('/\b(delete|remove|clear|wipe|reset|start over|start from scratch|from scratch)\b/', $prompt);
    }

    protected function looksLikeDeletePatchRequest(string $prompt): bool
    {
        return $this->looksLikeDestructiveDeleteRequest($prompt);
    }

    protected function looksLikeWinnerDeletionRequest(string $prompt): bool
    {
        return $this->looksLikeDestructiveDeleteRequest($prompt)
            && (bool) preg_match('/\b(winner|winners|year|years|entry|entries|row|rows)\b/', $prompt);
    }

    protected function looksLikeWinnerUpdateRequest(string $prompt): bool
    {
        return (bool) preg_match('/\b(replace|update|change)\b/', $prompt)
            && (bool) preg_match('/\b(winner|winners|year|years|entry|entries|row|rows)\b/', $prompt);
    }

    /**
     * @param  array<int, array<string, mixed>>  $textObjects
     * @param  array<int, array<string, mixed>>  $semanticObjects
     * @return array<int, string>
     */
    protected function collectCleanupPlaceholderTargets(array $textObjects, array $semanticObjects): array
    {
        $targets = [];

        foreach ([$textObjects, $semanticObjects] as $objectGroup) {
            foreach ($objectGroup as $object) {
                if (! is_array($object)) {
                    continue;
                }

                $target = $this->cleanupCandidateTarget($object);
                $text = $this->cleanupCandidateText($object);
                $placeholderFlag = filter_var(
                    $object['placeholder'] ?? ($object['sample'] ?? ($object['aiGenerated'] ?? ($object['generatedByAi'] ?? null))),
                    FILTER_VALIDATE_BOOL,
                    FILTER_NULL_ON_FAILURE,
                );

                if ($placeholderFlag !== true && ! $this->looksLikeCleanupPlaceholderValue($target, $text)) {
                    continue;
                }

                if ($target !== '') {
                    $targets[] = $target;
                    continue;
                }

                if ($text !== '') {
                    $targets[] = $text;
                }
            }
        }

        return array_values(array_unique(array_filter(array_map(
            static fn (string $value): string => trim($value),
            $targets,
        ))));
    }

    /**
     * @param  array<string, mixed>  $object
     */
    protected function cleanupCandidateTarget(array $object): string
    {
        return Str::of((string) ($object['aiTarget'] ?? $object['target'] ?? $object['name'] ?? $object['editorRole'] ?? ''))
            ->lower()
            ->squish()
            ->value();
    }

    /**
     * @param  array<string, mixed>  $object
     */
    protected function cleanupCandidateText(array $object): string
    {
        return Str::of((string) ($object['text'] ?? $object['value'] ?? $object['label'] ?? ''))
            ->lower()
            ->squish()
            ->value();
    }

    protected function looksLikeCleanupPlaceholderValue(string $target, string $text): bool
    {
        $candidate = trim($target.' '.$text);

        if ($candidate === '') {
            return false;
        }

        return (bool) preg_match('/\b(new text|optional subtitle|optional subheader|optional school name|optional organization name|sample text|placeholder text|winner name|award name|sample name|test name|placeholder|dummy|test)\b/', $candidate);
    }

    /**
     * @param  array<int, array<string, mixed>>  $semanticObjects
     */
    protected function hasWinnerSemanticContext(array $semanticObjects): bool
    {
        foreach ($semanticObjects as $object) {
            $target = Str::of((string) ($object['aiTarget'] ?? $object['target'] ?? $object['name'] ?? ''))->lower()->value();
            $role = Str::of((string) ($object['aiRole'] ?? $object['editorRole'] ?? ''))->lower()->value();
            $semanticType = Str::of((string) ($object['semanticType'] ?? ''))->lower()->value();

            if (
                str_contains($target, 'winner') ||
                str_contains($role, 'winner') ||
                str_contains($semanticType, 'winner')
            ) {
                return true;
            }
        }

        return false;
    }

    protected function extractSingleYear(string $prompt): ?int
    {
        if (preg_match('/\b(19\d{2}|20\d{2})\b/', $prompt, $matches) === 1) {
            return (int) $matches[1];
        }

        return null;
    }

    protected function extractWinnerReplacementName(string $prompt, ?int $year = null): string
    {
        $patterns = [];

        if (is_int($year)) {
            $patterns[] = '/\b(?:replace|update|change)\s+'.preg_quote((string) $year, '/').'\s+winner\s+(?:with|to)\s+(.+?)$/i';
            $patterns[] = '/\b'.preg_quote((string) $year, '/').'\s+winner\s+(?:with|to)\s+(.+?)$/i';
            $patterns[] = '/\b(?:replace|update|change)\s+(?:winner\s+)?'.preg_quote((string) $year, '/').'\s+(?:with|to)\s+(.+?)$/i';
            $patterns[] = '/\b'.preg_quote((string) $year, '/').'\s+(?:with|to)\s+(.+?)$/i';
        }

        $patterns[] = '/\b(?:replace|update|change)\s+(?:winner\s+)?(?:with|to)\s+(.+?)$/i';

        foreach ($patterns as $pattern) {
            if (preg_match($pattern, trim($prompt), $matches) === 1) {
                return trim((string) $matches[1]);
            }
        }

        return '';
    }

    protected function extractWinnerNameForAddition(string $prompt, ?int $year = null): string
    {
        $trimmed = trim($prompt);
        $patterns = [];

        if (is_int($year)) {
            $patterns[] = '/\b'.preg_quote((string) $year, '/').'\s+(?:winner|winners)\s+(.+?)$/i';
            $patterns[] = '/\b(?:winner|winners)\s+'.preg_quote((string) $year, '/').'\s+(.+?)$/i';
        }

        $patterns[] = '/\b(?:winner|winners)\s+(?:name\s+)?(.+?)$/i';

        foreach ($patterns as $pattern) {
            if (preg_match($pattern, $trimmed, $matches) === 1) {
                return trim((string) $matches[1]);
            }
        }

        return '';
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

    protected function looksLikeGenericEditRequest(string $prompt): bool
    {
        return (bool) preg_match('/\b(change|update|edit|adjust|revise|modify|replace|make)\b/', $prompt);
    }

    protected function looksLikeWinnerEntriesRequest(string $prompt): bool
    {
        return (bool) preg_match('/\b(winner|winners|winner list|champion|champions|award|awards|entry|entries|column|columns)\b/', $prompt);
    }

    protected function looksLikeTextReplacementRequest(string $prompt): bool
    {
        return (bool) preg_match('/\b(change|replace|update|set|make)\b.*\b(title|subtitle|header|text|name|organization)\b/', $prompt);
    }

    protected function looksLikeThemeRequest(string $prompt): bool
    {
        return (bool) preg_match('/\b(colour|color|theme|finish|wood|walnut|oak|mahogany|gold|navy|modern|premium)\b/', $prompt);
    }

    protected function looksLikeLayoutRequest(string $prompt): bool
    {
        return (bool) preg_match('/\b(columns?|layout|density|spacing|grid|table)\b/', $prompt);
    }

    protected function looksLikeBoardShapeRequest(string $prompt): bool
    {
        return BoardProfileNormalizer::promptReferencesBoardProfile($prompt);
    }

    /**
     * @param  array<string, mixed>  $context
     * @return array<int, array<string, mixed>>
     */
    protected function buildCreateHonourBoardActions(string $prompt, string $normalizedPrompt, array $context): array
    {
        if (! $this->looksLikeCreationRequest($normalizedPrompt)) {
            return [];
        }

        $years = $this->extractYearRange($prompt);
        if ($years === []) {
            $years = $this->extractYears($prompt);
        }
        $entries = $years !== []
            ? $this->buildWinnerEntries($years)
            : $this->defaultWinnerEntries();

        if ($entries === []) {
            return [];
        }

        $columns = $this->detectColumnCount($normalizedPrompt)
            ?? $this->detectColumnCountFromYears($years)
            ?? 3;

        $organizationName = $this->extractOrganizationName($prompt);
        if ($organizationName === null && str_contains($normalizedPrompt, 'school')) {
            $organizationName = 'School';
        }

        $title = $this->extractTitle($prompt);
        if ($title === null || trim($title) === '') {
            $title = str_contains($normalizedPrompt, 'school')
                ? 'Honour Board'
                : 'Honour Board';
        }

        $subtitle = null;
        if ($years !== []) {
            $subtitle = sprintf('Winners %d-%d', $years[0], $years[count($years) - 1]);
        } elseif (str_contains($normalizedPrompt, 'premium') || str_contains($normalizedPrompt, 'school')) {
            $subtitle = 'Winners and achievements';
        }

        $boardProfile = $this->detectBoardProfile($normalizedPrompt) ?? 'straight-top';
        $boardType = $this->detectBoardType($normalizedPrompt) ?? 'traditional-wooden';
        $boardFinish = $this->detectBoardFinish($normalizedPrompt, $context);

        if ($boardFinish === null && str_contains($normalizedPrompt, 'wood')) {
            $boardFinish = $this->firstAvailableFinish($context, ['jacobean-dark-oak', 'dark-walnut']);
        }

        $headings = $this->buildColumnHeadingsFromYears($years, $columns);

        return [[
            'type' => 'create_template_from_scratch',
            'board_profile' => $boardProfile,
            'board_type_key' => $boardType,
            'finish_key' => $boardFinish,
            'title' => $title,
            'subtitle' => $subtitle,
            'organization_name' => $organizationName,
            'columns' => $columns,
            'headings' => $headings,
            'entries' => $entries,
            'mode' => 'replace',
            'preserve_existing_design' => false,
        ]];
    }

    /**
     * @param  array<string, mixed>  $context
     * @return array<int, array<string, mixed>>
     */
    protected function buildWinnerActions(string $prompt, string $normalizedPrompt, array $context): array
    {
        if (
            ! $this->looksLikeWinnerAppendRequest($normalizedPrompt) ||
            $this->looksLikeWinnerDeletionRequest($normalizedPrompt) ||
            $this->looksLikeWinnerUpdateRequest($normalizedPrompt)
        ) {
            return [];
        }

        $explicitEntries = $this->extractExplicitWinnerEntriesFromPrompt($prompt);

        if ($explicitEntries !== []) {
            $explicitColumn = $this->extractExplicitColumnFromPrompt($prompt);

            if ($this->hasExistingBoardColumns($context)) {
                return [[
                    'type' => 'append_board_entries',
                    'target' => 'content',
                    'column' => $explicitColumn,
                    'value' => [
                        'entries' => $explicitEntries,
                        'column' => $explicitColumn,
                    ],
                ]];
            }

            return [[
                'type' => 'add_text',
                'target' => 'content',
                'text' => $this->buildWinnerBlockText($explicitEntries, str_contains($normalizedPrompt, 'school') ? 'School Winners' : 'Winners'),
                'style' => [
                    'align' => 'center',
                    'fontSize' => 24,
                    'fontWeight' => '600',
                ],
            ]];
        }

        $years = $this->extractYearRange($prompt);
        if ($years === []) {
            $years = $this->extractYears($prompt);
        }

        if ($years === []) {
            return [];
        }

        $entries = $this->buildWinnerEntries($years);

        if (count($entries) === 1) {
            $explicitName = $this->extractWinnerNameForAddition($prompt, (int) $years[0]);
            if ($explicitName !== '') {
                $entries[0]['name'] = $explicitName;
            }
        }

        if ($entries === []) {
            return [];
        }

        if ($this->hasExistingBoardColumns($context)) {
            return [[
                'type' => 'append_board_entries',
                'target' => 'content',
                'value' => [
                    'entries' => $entries,
                    'column' => null,
                ],
            ]];
        }

        return [[
            'type' => 'add_text',
            'target' => 'content',
            'text' => $this->buildWinnerBlockText($entries, str_contains($normalizedPrompt, 'school') ? 'School Winners' : 'Winners'),
            'style' => [
                'align' => 'center',
                'fontSize' => 24,
                'fontWeight' => '600',
            ],
        ]];
    }

    protected function looksLikeWinnerAppendRequest(string $prompt): bool
    {
        return $this->looksLikeEntriesRequest($prompt)
            && (bool) preg_match('/\b(add|append|include|insert|more|extra|additional)\b/', $prompt)
            && ! $this->looksLikeDestructiveDeleteRequest($prompt);
    }

    protected function looksLikeCleanupAndEntriesRequest(string $prompt): bool
    {
        return $this->looksLikeCleanupRequest($prompt) && $this->looksLikeWinnerAppendRequest($prompt);
    }

    /**
     * @param  array<int, array<string, mixed>>  $semanticObjects
     * @return array<int, array<string, mixed>>
     */
    protected function buildDeleteWinnerActions(string $prompt, string $normalizedPrompt, array $context, array $semanticObjects): array
    {
        if (! $this->looksLikeDeletePatchRequest($normalizedPrompt)) {
            return [];
        }

        $years = $this->extractYearRange($prompt);
        if ($years === []) {
            $years = $this->extractYears($prompt);
        }

        if ($years === []) {
            return [];
        }

        return [[
            'type' => 'remove_board_entries',
            'target' => 'winner-entries',
            'value' => [
                'years' => array_map(
                    static fn (int $year): string => (string) $year,
                    $years,
                ),
            ],
        ]];
    }

    /**
     * @param  array<int, array<string, mixed>>  $textObjects
     * @param  array<int, array<string, mixed>>  $semanticObjects
     * @return array<int, array<string, mixed>>
     */
    protected function buildCleanupSampleTextActions(string $prompt, string $normalizedPrompt, array $context, array $textObjects, array $semanticObjects): array
    {
        if (! $this->looksLikeCleanupRequest($normalizedPrompt)) {
            return [];
        }

        $targets = $this->collectCleanupPlaceholderTargets($textObjects, $semanticObjects);

        return [[
            'type' => 'cleanup_sample_text',
            'targets' => $targets !== [] ? $targets : null,
            'preserve_layout' => true,
        ]];
    }

    /**
     * @param  array<int, array<string, mixed>>  $semanticObjects
     * @return array<int, array<string, mixed>>
     */
    protected function buildUpdateWinnerEntryActions(string $prompt, string $normalizedPrompt, array $context, array $semanticObjects): array
    {
        if (! $this->looksLikeWinnerUpdateRequest($normalizedPrompt)) {
            return [];
        }

        $year = $this->extractSingleYear($prompt);
        $name = $this->extractWinnerReplacementName($prompt, $year);

        if ($year === null || $name === '') {
            return [];
        }

        return [[
            'type' => 'update_board_entry',
            'target' => 'winner-entries',
            'value' => [
                'year' => (string) $year,
                'name' => $name,
            ],
        ]];
    }

    protected function looksLikeDummyDataRequest(string $prompt): bool
    {
        if (! $this->looksLikeEntriesRequest($prompt)) {
            return false;
        }

        if ($this->looksLikeCleanupRequest($prompt) && ! preg_match('/\b(dummy data|sample data|placeholder data|test data|fake data|sample names|sample winners|sample winner|sample entries|test records|dummy entries)\b/', $prompt)) {
            return false;
        }

        return (bool) preg_match('/\b(dummy data|sample data|placeholder data|test data|fake data)\b/', $prompt)
            || (bool) preg_match('/\b(dummy|sample|placeholder|test|example)\b/', $prompt);
    }

    protected function looksLikeBorderRequest(string $prompt): bool
    {
        return (bool) preg_match('/\b(border|outline|frame|double border|border line)\b/', $prompt);
    }

    protected function detectBoardType(string $prompt): ?string
    {
        return $this->firstMatch($prompt, [
            'traditional-wooden' => ['wooden', 'wood', 'walnut', 'oak', 'mahogany', 'premium'],
            'modern-acrylic' => ['modern', 'acrylic', 'glass'],
            'budget-laminated' => ['budget', 'laminated'],
        ]);
    }

    protected function detectBoardProfile(string $prompt): ?string
    {
        return BoardProfileNormalizer::detectFromPrompt($prompt);
    }

    protected function detectBoardFinish(string $prompt, array $context): ?string
    {
        $availableFinishes = array_values(array_filter(
            Arr::get($context, 'allowed_values.finishes', []),
            static fn (mixed $value): bool => is_string($value) && $value !== '',
        ));

        foreach ($availableFinishes as $finish) {
            $needle = Str::of($finish)->lower()->replace(['_', '-'], ' ')->value();
            if ($needle !== '' && str_contains($prompt, $needle)) {
                return $finish;
            }
        }

        return $this->firstMatch($prompt, [
            'dark-walnut' => ['dark walnut', 'walnut'],
            'jacobean-dark-oak' => ['dark oak', 'dark wood', 'dark wooden', 'oak'],
        ]);
    }

    protected function detectBoardTheme(string $prompt): ?string
    {
        return $this->firstMatch($prompt, [
            'premium-wood' => ['premium wooden', 'premium wood', 'luxury wooden', 'wooden'],
            'modern-clean' => ['modern', 'minimal', 'clean'],
            'school-classic' => ['school', 'academy', 'honour board'],
            'club-classic' => ['club', 'league', 'sports'],
        ]);
    }

    protected function detectBoardSize(string $prompt, array $context): ?string
    {
        $availableSizes = array_values(array_filter(
            Arr::get($context, 'allowed_values.sizes', []),
            static fn (mixed $value): bool => is_string($value) && $value !== '',
        ));

        foreach ($availableSizes as $size) {
            $needle = Str::of($size)->lower()->replace(['x', '×'], ' ')->value();
            if ($needle !== '' && str_contains($prompt, $needle)) {
                return $size;
            }
        }

        return null;
    }

    protected function detectColumnCount(string $prompt): ?int
    {
        if (preg_match('/\b(1|one|single)\s+(?:new\s+)?column\b/', $prompt) === 1) {
            return 1;
        }

        if (preg_match('/\b([1-9])\s+(?:new\s+)?columns?\b/', $prompt, $matches) === 1) {
            return max(1, min(9, (int) $matches[1]));
        }

        if (str_contains($prompt, 'three columns') || str_contains($prompt, '3 columns')) {
            return 3;
        }

        if (str_contains($prompt, 'two columns') || str_contains($prompt, '2 columns')) {
            return 2;
        }

        return null;
    }

    protected function detectColumnCountFromYears(array $years): ?int
    {
        if ($years === []) {
            return null;
        }

        $count = count($years);

        if ($count <= 2) {
            return 2;
        }

        if ($count <= 4) {
            return 2;
        }

        return 3;
    }

    /**
     * @return array<int, array{name:string,year:string}>
     */
    protected function extractNamedEntries(string $prompt): array
    {
        $years = $this->extractYearRange($prompt);
        if ($years === []) {
            $years = $this->extractYears($prompt);
        }

        return $this->buildWinnerEntries($years);
    }

    protected function extractTitle(string $prompt): ?string
    {
        if (preg_match('/\b(?:title|heading)\s+(?:to|as|called)?\s*["\']?([^"\n]+?)["\']?(?:\s|$)/i', $prompt, $matches) === 1) {
            return trim($matches[1]);
        }

        if (preg_match('/\bcreate\b.*\bboard\b.*?\b(?:called|named)\s*["\']?([^"\n]+?)["\']?(?:\s|$)/i', $prompt, $matches) === 1) {
            return trim($matches[1]);
        }

        return null;
    }

    protected function extractOrganizationName(string $prompt): ?string
    {
        if (preg_match('/\b(?:school|college|club|organisation|organization)\s+name\s+is\s*["\']?([^"\n]+?)["\']?(?:\s|$)/i', $prompt, $matches) === 1) {
            return trim($matches[1]);
        }

        return null;
    }

    /**
     * @return array<int, int>
     */
    protected function extractYearRange(string $prompt): array
    {
        $normalized = Str::of($prompt)->lower()->replace(['–', '—'], '-')->squish()->value();
        $patterns = [
            '/\b(?:from|between)\s*(19\d{2}|20\d{2})\s*(?:to|through|till|until|and|-)\s*(19\d{2}|20\d{2})\b/i',
            '/\b(19\d{2}|20\d{2})\s*(?:to|through|till|until|and|-)\s*(19\d{2}|20\d{2})\b/i',
        ];

        foreach ($patterns as $pattern) {
            if (preg_match($pattern, $normalized, $matches) !== 1) {
                continue;
            }

            $start = (int) $matches[1];
            $end = (int) $matches[2];

            if ($start > $end) {
                return [];
            }

            if (($end - $start + 1) > 16) {
                return [];
            }

            return range($start, $end);
        }

        return [];
    }

    /**
     * @return array<int, int>
     */
    protected function extractYears(string $prompt): array
    {
        if (preg_match_all('/\b(19\d{2}|20\d{2})\b/', $prompt, $matches) < 1) {
            return [];
        }

        $years = array_values(array_unique(array_map('intval', $matches[1])));
        sort($years);

        if ($years === []) {
            return [];
        }

        if (count($years) > 16) {
            return [];
        }

        return $years;
    }

    /**
     * @param  array<int, int>  $years
     * @return array<int, array{name:string,year:string}>
     */
    protected function buildWinnerEntries(array $years): array
    {
        $entries = [];

        foreach ($years as $year) {
            if (! is_int($year) || $year < 1900 || $year > 2099) {
                continue;
            }

            $entries[] = [
                'year' => (string) $year,
                'name' => 'Winner Name',
            ];
        }

        return $entries;
    }

    /**
     * @return array<int, array{name:string,year:string}>
     */
    protected function defaultWinnerEntries(): array
    {
        return $this->buildWinnerEntries(range(2018, 2024));
    }

    /**
     * @param  array<int, array{name:string,year:string}>  $entries
     */
    protected function buildWinnerBlockText(array $entries, string $title): string
    {
        $lines = [trim($title) !== '' ? trim($title) : 'Winners'];

        foreach ($entries as $entry) {
            $year = trim((string) ($entry['year'] ?? ''));
            $name = trim((string) ($entry['name'] ?? ''));

            if ($year === '' || $name === '') {
                continue;
            }

            $lines[] = $year.' — '.$name;
        }

        return implode("\n", $lines);
    }

    /**
     * @param  array<string, mixed>  $context
     */
    protected function hasExistingBoardColumns(array $context): bool
    {
        $textObjects = array_values(array_filter(
            Arr::get($context, 'current_state.text_objects', []),
            static fn (mixed $object): bool => is_array($object),
        ));

        foreach ($textObjects as $object) {
            $target = Str::of((string) ($object['target'] ?? ''))->lower()->value();

            if (
                preg_match('/^(names|years)-column-\d+$/', $target) === 1
                || preg_match('/^column-heading-\d+$/', $target) === 1
            ) {
                return true;
            }
        }

        return false;
    }

    /**
     * @param  array<string, mixed>  $context
     * @param  array<int, string>  $preferred
     */
    protected function firstAvailableFinish(array $context, array $preferred): ?string
    {
        $availableFinishes = array_values(array_filter(
            Arr::get($context, 'allowed_values.finishes', []),
            static fn (mixed $value): bool => is_string($value) && $value !== '',
        ));

        foreach ($preferred as $candidate) {
            if (in_array($candidate, $availableFinishes, true)) {
                return $candidate;
            }
        }

        return $availableFinishes[0] ?? null;
    }

    /**
     * @param  array<int, int>  $years
     * @return array<int, string>
     */
    protected function buildColumnHeadingsFromYears(array $years, int $columns): array
    {
        if ($years === [] || $columns < 2) {
            return [];
        }

        $columnCount = max(2, min(6, $columns));
        $labels = [];

        $baseSize = intdiv(count($years), $columnCount);
        $remainder = count($years) % $columnCount;
        $offset = 0;

        for ($index = 0; $index < $columnCount; $index++) {
            $chunkSize = $baseSize + ($index < $remainder ? 1 : 0);
            $chunk = array_slice($years, $offset, $chunkSize);
            $offset += $chunkSize;

            if ($chunk === []) {
                continue;
            }

            $first = (int) $chunk[0];
            $last = (int) $chunk[count($chunk) - 1];
            $labels[] = $first === $last ? (string) $first : "{$first}-{$last}";
        }

        while (count($labels) < $columnCount) {
            $labels[] = 'Winners';
        }

        return array_slice($labels, 0, $columnCount);
    }

    /**
     * @param  array<string, array<int, string>>  $options
     */
    protected function firstMatch(string $prompt, array $options): ?string
    {
        foreach ($options as $value => $needles) {
            foreach ($needles as $needle) {
                if ($needle !== '' && str_contains($prompt, $needle)) {
                    return (string) $value;
                }
            }
        }

        return null;
    }

    /**
     * @param  array<int, string>  $allowedTargets
     * @return array<int, array<string, mixed>>
     */
    protected function buildDummyDataActions(array $allowedTargets): array
    {
        $columnTargets = array_values(array_filter(
            $allowedTargets,
            static fn (string $target): bool => preg_match('/^names-column-\d+$/', $target) === 1,
        ));

        sort($columnTargets);

        if ($columnTargets === []) {
            return [[
                'type' => 'append_board_entries',
                'target' => 'content',
                'value' => [
                    'entries' => $this->dummyEntries(),
                    'column' => null,
                ],
            ]];
        }

        $columnCount = count($columnTargets);
        $actions = [];

        foreach (array_chunk($this->dummyEntries(), (int) ceil(count($this->dummyEntries()) / $columnCount)) as $index => $entries) {
            $columnNumber = $index + 1;
            $target = "names-column-{$columnNumber}";

            $actions[] = [
                'type' => 'append_board_entries',
                'target' => $target,
                'column' => $columnNumber,
                'value' => [
                    'entries' => array_values($entries),
                    'column' => $columnNumber,
                ],
            ];
        }

        return $actions;
    }

    /**
     * @param  array<string, mixed>  $context
     * @return array<int, array<string, mixed>>
     */
    protected function buildBorderActions(string $prompt, array $context): array
    {
        $normalizedPrompt = Str::of($prompt)->lower()->value();

        if (preg_match('/\b(remove|delete|clear|no)\b.*\bborder\b|\bborder\b.*\b(remove|delete|clear|no)\b/', $normalizedPrompt) === 1) {
            return [[
                'type' => 'toggle_extra',
                'key' => 'border',
                'enabled' => false,
            ], [
                'type' => 'toggle_extra',
                'key' => 'pinstripeBorder',
                'enabled' => false,
            ]];
        }

        $color = $this->detectTextColorValue($normalizedPrompt)
            ?? $this->detectBackgroundColorValue($normalizedPrompt)
            ?? '#3F2A17';

        $actions = [
            [
                'type' => 'toggle_extra',
                'key' => 'border',
                'enabled' => true,
            ],
            [
                'type' => 'set_stroke',
                'target' => 'board-border',
                'value' => $color,
            ],
            [
                'type' => 'set_stroke_width',
                'target' => 'board-border',
                'value' => str_contains($normalizedPrompt, 'double border') ? 8 : 4,
            ],
        ];

        $allowedExtras = Arr::get($context, 'allowed_values.extras', []);

        if (str_contains($normalizedPrompt, 'double border') && in_array('pinstripeBorder', $allowedExtras, true)) {
            $actions[] = [
                'type' => 'toggle_extra',
                'key' => 'pinstripeBorder',
                'enabled' => true,
            ];
        }

        return $actions;
    }

    /**
     * @param  array<string, mixed>  $context
     * @return array<string, mixed>|null
     */
    protected function buildDividerColorAction(string $prompt, string $normalizedPrompt, array $context): ?array
    {
        if (! preg_match('/\b(divider|dividing line|separator|line)\b/', $normalizedPrompt)) {
            return null;
        }

        $color = str_contains($normalizedPrompt, 'black')
            ? '#000000'
            : $this->detectTextColorValue($normalizedPrompt);
        if ($color === null) {
            return null;
        }

        $target = 'column-divider-1';
        $columnCount = (int) data_get($context, 'current_state.object_index_summary.column_count', 0);
        if ($columnCount < 2) {
            $target = 'board-divider';
        }

        return [
            'type' => 'set_stroke',
            'target' => $target,
            'value' => $color,
        ];
    }

    /**
     * @param  array<string, mixed>  $context
     * @return array<string, mixed>|null
     */
    protected function buildLogoArrangementAction(string $prompt, string $normalizedPrompt, array $context): ?array
    {
        if (! preg_match('/\blogo\b/', $normalizedPrompt)) {
            return null;
        }

        $requestsPlacement = preg_match('/\b(either side|either-side|either sides|top centre|top center|top of board|move logo|place logo|add logo|logo smaller|logo larger|make logo|resize logo)\b/', $normalizedPrompt) === 1;
        if (! $requestsPlacement) {
            return null;
        }

        $hasLogo = filter_var(data_get($context, 'current_state.has_logo', false), FILTER_VALIDATE_BOOL);
        if (! $hasLogo) {
            return [
                'response_type' => 'needs_clarification',
                'message' => 'Please upload or select a logo first.',
            ];
        }

        if (preg_match('/\b(either side|either-side|either sides)\b/', $normalizedPrompt) === 1) {
            return [
                'summary' => 'Place the logo on both sides of the title.',
                'actions' => [[
                    'type' => 'add_logo_placeholder',
                    'mode' => 'either_side_of_title',
                    'target' => 'logo',
                ]],
            ];
        }

        if (preg_match('/\b(top centre|top center|top of board|move logo to top|logo to top)\b/', $normalizedPrompt) === 1) {
            return [
                'summary' => 'Move the logo to the top centre of the board.',
                'actions' => [[
                    'type' => 'add_logo_placeholder',
                    'mode' => 'top_centre',
                    'target' => 'logo',
                ]],
            ];
        }

        if (preg_match('/\b(smaller|shrink|reduce|make logo smaller)\b/', $normalizedPrompt) === 1) {
            return [
                'summary' => 'Make the logo smaller.',
                'actions' => [[
                    'type' => 'add_logo_placeholder',
                    'mode' => 'scale',
                    'direction' => 'smaller',
                    'target' => 'logo',
                ]],
            ];
        }

        if (preg_match('/\b(larger|bigger|enlarge|grow|make logo larger|make logo bigger|20% larger)\b/', $normalizedPrompt) === 1) {
            return [
                'summary' => 'Make the logo larger.',
                'actions' => [[
                    'type' => 'add_logo_placeholder',
                    'mode' => 'scale',
                    'direction' => 'larger',
                    'target' => 'logo',
                ]],
            ];
        }

        if (preg_match('/\b(top of board)\b/', $normalizedPrompt) === 1) {
            return [
                'summary' => 'Move the logo to the top of the board.',
                'actions' => [[
                    'type' => 'add_logo_placeholder',
                    'mode' => 'top_of_board',
                    'target' => 'logo',
                ]],
            ];
        }

        return null;
    }

    /**
     * @param  array<string, mixed>  $context
     * @return array<string, mixed>|null
     */
    protected function buildFinishAction(string $prompt, array $context): ?array
    {
        if (! preg_match('/\b(change|set|switch|update)\b.*\b(finish|wood|oak|grain|stain|colour|color)\b|\bfinish\s+to\b|\bwood finish\b/', $prompt)) {
            return null;
        }

        $allowedFinishes = array_values(array_filter(
            Arr::get($context, 'allowed_values.finishes', []),
            static fn (mixed $value): bool => is_string($value) && $value !== '',
        ));

        if ($allowedFinishes === []) {
            return null;
        }

        $synonyms = [
            'dark wood' => ['dark', 'wood'],
            'dark wooden' => ['dark', 'wood'],
            'dark oak' => ['dark', 'oak'],
            'oak' => ['oak'],
            'walnut' => ['walnut'],
            'mahogany' => ['mahogany'],
            'black' => ['black'],
            'white' => ['white'],
            'natural' => ['natural'],
            'light wood' => ['light', 'wood'],
        ];

        $bestMatch = null;
        $bestScore = 0;

        foreach ($allowedFinishes as $finish) {
            $haystack = Str::of($finish)->lower()->replace(['_', '-'], ' ')->value();
            $score = 0;

            foreach ($synonyms as $phrase => $keywords) {
                if (! str_contains($prompt, $phrase)) {
                    continue;
                }

                foreach ($keywords as $keyword) {
                    if (str_contains($haystack, $keyword)) {
                        $score += 2;
                    }
                }
            }

            foreach (preg_split('/\s+/', $prompt) ?: [] as $word) {
                $word = preg_replace('/[^a-z0-9-]/i', '', (string) $word);
                if ($word === 'wooden') {
                    $word = 'wood';
                }
                if (strlen($word) >= 4 && str_contains($haystack, $word)) {
                    $score += 1;
                }
            }

            if ($score > $bestScore) {
                $bestScore = $score;
                $bestMatch = $finish;
            }
        }

        if (! is_string($bestMatch) || $bestScore <= 0) {
            return null;
        }

        return [
            'type' => 'set_finish',
            'value' => $bestMatch,
        ];
    }

    /**
     * @param  array<string, mixed>  $context
     * @return array<string, mixed>|null
     */
    protected function buildBoardBackgroundFillAction(string $prompt, string $normalizedPrompt, array $context): ?array
    {
        if (
            ! preg_match('/\b(background|fill|theme)\b/', $normalizedPrompt) ||
            ! preg_match('/\b(gradient|solid|plain|pattern|wood|oak|grain|stain)\b/', $normalizedPrompt)
        ) {
            return null;
        }

        $fillMode = null;
        $gradientType = null;

        if (str_contains($normalizedPrompt, 'gradient')) {
            $fillMode = 'gradient';
            $gradientType = str_contains($normalizedPrompt, 'radial') ? 'radial' : 'linear';
        } elseif (preg_match('/\b(wood|oak|grain|stain)\b/', $normalizedPrompt) === 1) {
            $fillMode = 'pattern';
        } elseif (str_contains($normalizedPrompt, 'pattern')) {
            $fillMode = 'pattern';
        } elseif (str_contains($normalizedPrompt, 'solid') || str_contains($normalizedPrompt, 'plain')) {
            $fillMode = 'solid';
        }

        if (! is_string($fillMode)) {
            return null;
        }

        $color = $this->detectBackgroundColorValue($normalizedPrompt)
            ?? $this->detectTextColorValue($normalizedPrompt)
            ?? ($fillMode === 'gradient' ? '#4F84D8' : '#F4D3A7');

        $action = [
            'type' => 'set_fill',
            'target' => 'board-background',
            'value' => $color,
            'fill_mode' => $fillMode,
            'background_base_color' => $color,
        ];

        if ($fillMode === 'solid') {
            $action['solid_color'] = $color;
        }

        if ($fillMode === 'gradient') {
            $action['gradient_type'] = $gradientType;
            $action['gradient_angle'] = str_contains($normalizedPrompt, 'vertical') ? 90 : 45;
            $action['gradient_stops'] = $this->buildGradientStopsForColor($color, $gradientType);
        }

        if ($fillMode === 'pattern') {
            $patternPreset = match (true) {
                preg_match('/\b(dark|jacobean)\s*oak\b/', $normalizedPrompt) === 1 => 'dark-oak',
                preg_match('/\b(mid|medium)\s*oak\b/', $normalizedPrompt) === 1 => 'mid-oak',
                preg_match('/\b(light|natural)\s*oak\b/', $normalizedPrompt) === 1 => 'light-oak',
                preg_match('/\b(dark|jacobean)\b/', $normalizedPrompt) === 1 => 'dark-oak',
                preg_match('/\b(mid|medium)\b/', $normalizedPrompt) === 1 => 'mid-oak',
                preg_match('/\b(light|natural)\b/', $normalizedPrompt) === 1 => 'light-oak',
                default => $this->firstAvailableFinish($context, ['light-oak', 'mid-oak', 'dark-oak']) ?? 'light-oak',
            };

            $action['pattern_preset'] = $patternPreset;
            $action['value'] = match ($patternPreset) {
                'dark-oak' => '#6C4529',
                'mid-oak' => '#C28B55',
                default => '#D8B07F',
            };
            $action['background_base_color'] = $action['value'];
        }

        return $action;
    }

    /**
     * @return array<int, array{offset:int,color:string}>
     */
    protected function buildGradientStopsForColor(string $color, string $gradientType): array
    {
        $base = $this->normalizeColorValue($color) ?? '#4F84D8';
        $light = $this->mixHexColors($base, '#FFFFFF', $gradientType === 'radial' ? 0.44 : 0.32);
        $dark = $this->mixHexColors($base, '#111111', $gradientType === 'radial' ? 0.22 : 0.14);

        return [
            ['offset' => 0, 'color' => $light],
            ['offset' => 50, 'color' => $base],
            ['offset' => 100, 'color' => $dark],
        ];
    }

    /**
     * @param  array<int, string>  $allowedTargets
     * @return array<string, mixed>|null
     */
    protected function buildTextInsertAction(string $prompt, string $normalizedPrompt, array $allowedTargets): ?array
    {
        if (! $this->looksLikeTextInsertionRequest($normalizedPrompt)) {
            return null;
        }

        if ($this->isTitleRequest($normalizedPrompt)) {
            $titleText = $this->extractRequestedTitleText($prompt);

            if ($titleText !== '') {
                return [
                    'type' => 'update_text',
                    'target' => $this->resolveSingleTarget($allowedTargets, 'title-main'),
                    'text' => $titleText,
                ];
            }
        }

        $target = $this->resolveSingleTarget(
            $allowedTargets,
            $this->looksLikeUnderTitlePlacement($normalizedPrompt)
                ? 'title-sub'
                : 'content',
        );

        $text = $this->extractRequestedText($prompt);

        return [
            'type' => 'add_text',
            'target' => $target,
            'text' => $text !== '' ? $text : 'Sample Text',
            'style' => [
                'align' => $target === 'title-sub' ? 'center' : 'left',
            ],
        ];
    }

    /**
     * @param  array<int, string>  $allowedTargets
     * @return array<string, mixed>|null
     */
    protected function buildExplicitTextUpdateAction(string $prompt, string $normalizedPrompt, array $allowedTargets): ?array
    {
        if ($this->isColumnDataRequest($normalizedPrompt)) {
            return null;
        }

        if (preg_match('/\b(colour|color|font|typeface|font size|font-size|bold|italic|fill|stroke|gold|silver|navy|white|black|blue|red|green|orange|purple)\b/', $normalizedPrompt) === 1) {
            return null;
        }

        $target = $this->inferPrimaryTextTarget($normalizedPrompt, $allowedTargets);

        if ($target === null) {
            return null;
        }

        if (! preg_match('/\b(change|update|replace|set)\b/', $normalizedPrompt)) {
            return null;
        }

        $text = $this->extractReplacementText($prompt, $target);

        if ($text === '') {
            return null;
        }

        return [
            'type' => 'update_text',
            'target' => $target,
            'text' => $text,
        ];
    }

    /**
     * @param  array<int, array<string, mixed>>  $textObjects
     * @param  array<int, string>  $allowedTargets
     * @return array<int, array<string, mixed>>
     */
    protected function buildTextStyleActions(string $prompt, string $normalizedPrompt, array $textObjects, array $selectedObject, array $semanticObjects, array $allowedTargets): array
    {
        if (
            ! preg_match('/\b(text|title|header|subtitle|subheader|names|years|font|typeface|font family)\b/', $normalizedPrompt)
            && ! $this->looksLikeSelectionReference($normalizedPrompt)
        ) {
            return [];
        }

        $wantsLarger = (bool) preg_match('/\b(larger|bigger|increase|grow|bump up)\b/', $normalizedPrompt);
        $wantsSmaller = (bool) preg_match('/\b(smaller|decrease|reduce|shrink|bump down|make it smaller)\b/', $normalizedPrompt);
        $wantsCenter = (bool) preg_match('/\b(center|centre|centered|centred)\b/', $normalizedPrompt);
        $wantsBold = (bool) preg_match('/\bbold\b/', $normalizedPrompt);
        $fontFamily = $this->extractRequestedFontFamily($prompt);

        if (! $wantsLarger && ! $wantsSmaller && ! $wantsCenter && ! $wantsBold && $fontFamily === '') {
            return [];
        }

        $semanticFocus = preg_match('/\byears\b/', $normalizedPrompt)
            ? 'years'
            : (preg_match('/\bnames\b/', $normalizedPrompt) ? 'names' : null);
        $targets = $this->resolveTextTargets($prompt, $normalizedPrompt, $textObjects, $selectedObject, $semanticObjects, $allowedTargets, $semanticFocus);

        if ($fontFamily !== '') {
            $preferredTarget = $this->resolveSingleTarget($allowedTargets, 'title-main');
            $preferredTargets = array_values(array_filter($targets, static fn (array $object): bool => (string) ($object['target'] ?? '') === $preferredTarget));

            if ($preferredTargets !== []) {
                $targets = $preferredTargets;
            }
        }

        return array_values(array_filter(array_map(function (array $object) use ($wantsCenter, $wantsLarger, $wantsSmaller, $wantsBold, $fontFamily): ?array {
            $target = (string) ($object['target'] ?? '');
            $text = (string) ($object['text'] ?? '');

            if ($target === '' || $text === '') {
                return null;
            }

            $style = [];

            if ($wantsLarger) {
                $currentSize = is_numeric($object['font_size'] ?? null) ? (int) $object['font_size'] : 32;
                $style['fontSize'] = max(12, min(160, $currentSize + max(6, (int) round($currentSize * 0.18))));
            } elseif ($wantsSmaller) {
                $currentSize = is_numeric($object['font_size'] ?? null) ? (int) $object['font_size'] : 32;
                $style['fontSize'] = max(12, min(160, $currentSize - max(4, (int) round($currentSize * 0.15))));
            }

            if ($wantsCenter) {
                $style['align'] = 'center';
            }

            if ($wantsBold) {
                $style['fontWeight'] = 'bold';
            }

            if ($fontFamily !== '') {
                $style['fontFamily'] = $fontFamily;
            }

            return [
                'type' => 'update_text',
                'target' => $target,
                'text' => $text,
                'style' => $style,
            ];
        }, $targets)));
    }

    protected function extractRequestedFontFamily(string $prompt): string
    {
        $normalized = Str::of($prompt)->lower()->squish()->value();

        $fonts = [
            'arial' => 'Arial',
            'helvetica' => 'Helvetica',
            'times new roman' => 'Times New Roman',
            'georgia' => 'Georgia',
            'inter' => 'Inter',
            'roboto' => 'Roboto',
            'montserrat' => 'Montserrat',
            'open sans' => 'Open Sans',
            'poppins' => 'Poppins',
            'verdana' => 'Verdana',
            'calibri' => 'Calibri',
            'cambria' => 'Cambria',
            'courier new' => 'Courier New',
            'futura' => 'Futura',
            'garamond' => 'Garamond',
            'baskerville' => 'Baskerville',
            'didot' => 'Didot',
            'trebuchet ms' => 'Trebuchet MS',
            'comic sans ms' => 'Comic Sans MS',
        ];

        foreach ($fonts as $needle => $canonical) {
            if (preg_match('/\b'.preg_quote($needle, '/').'\b/i', $normalized) === 1) {
                return $canonical;
            }
        }

        if (preg_match('/\bfont(?:\s+family)?\s*(?:to|as|is|=|:)?\s*([a-z][a-z0-9\s-]{1,40})\b/i', $normalized, $matches) === 1) {
            $candidate = trim((string) ($matches[1] ?? ''));
            foreach ($fonts as $needle => $canonical) {
                if (Str::of($candidate)->lower()->squish()->value() === $needle) {
                    return $canonical;
                }
            }
        }

        return '';
    }

    /**
     * @param  array<int, array<string, mixed>>  $textObjects
     * @param  array<string, mixed>  $selectedObject
     * @param  array<int, string>  $allowedTargets
     * @return array<int, array<string, mixed>>
     */
    protected function buildTextColorActions(string $prompt, string $normalizedPrompt, array $textObjects, array $selectedObject, array $semanticObjects, array $allowedTargets): array
    {
        if (! preg_match('/\b(colour|color|fill|font color|text color|title color|gold|white|black|silver|navy|blue|red|green|orange|purple)\b/', $normalizedPrompt)) {
            return [];
        }

        $color = $this->detectTextColorValue($normalizedPrompt);

        if ($color === null) {
            return [];
        }

        $target = $this->inferPrimaryTextTarget($normalizedPrompt, $allowedTargets, $selectedObject);

        if ($target === null) {
            $semanticFocus = preg_match('/\bnames\b/', $normalizedPrompt)
                ? 'names'
                : (preg_match('/\byears\b/', $normalizedPrompt) ? 'years' : null);
            $targets = $this->resolveTextTargets($prompt, $normalizedPrompt, $textObjects, $selectedObject, $semanticObjects, $allowedTargets, $semanticFocus);
        } else {
            $targets = [[
                'target' => $target,
                'text' => $this->extractTextForTargetFromSemanticObjects($target, $semanticObjects) ?? $target,
            ]];
        }

        if ($target === null && $targets === []) {
            return [];
        }

        if ($target !== null && $targets === []) {
            $targets = [[
                'target' => $target,
                'text' => $target,
            ]];
        }

        return array_values(array_filter(array_map(
            static fn (array $object): array => [
                'type' => 'set_fill',
                'target' => (string) ($object['target'] ?? ''),
                'value' => $color,
            ],
            $targets,
        )));
    }

    /**
     * @param  array<int, array<string, mixed>>  $textObjects
     * @param  array<int, string>  $allowedTargets
     * @return array<int, array<string, mixed>>
     */
    protected function resolveTextTargets(string $prompt, string $normalizedPrompt, array $textObjects, array $selectedObject, array $semanticObjects, array $allowedTargets, ?string $semanticFocus = null): array
    {
        $index = [];

        foreach ($textObjects as $object) {
            $target = (string) ($object['target'] ?? '');

            if ($target !== '') {
                $index[$target] = $object;
            }
        }

        if (preg_match('/\btitle\b|\bheader\b/', $normalizedPrompt)) {
            $target = $this->resolveSingleTarget($allowedTargets, 'title-main');

            return isset($index[$target]) ? [$index[$target]] : [];
        }

        if (preg_match('/\bsubtitle\b|\bsubheader\b/', $normalizedPrompt)) {
            $target = $this->resolveSingleTarget($allowedTargets, 'title-sub');

            return isset($index[$target]) ? [$index[$target]] : [];
        }

        $exactVisibleTextTargets = $this->resolveExactVisibleTextTargets($normalizedPrompt, $textObjects, $semanticObjects, $allowedTargets);
        if ($exactVisibleTextTargets !== []) {
            return $exactVisibleTextTargets;
        }

        $columnScopedTargets = $this->resolveColumnScopedTextTargets($normalizedPrompt, $textObjects, $semanticObjects, $allowedTargets, $semanticFocus);
        if ($columnScopedTargets !== []) {
            return $columnScopedTargets;
        }

        if (
            preg_match('/\ball text\b/', $normalizedPrompt) ||
            (
                preg_match('/\btext\b/', $normalizedPrompt) &&
                ! preg_match('/\b(title|subtitle|header|footer|names?|years?)\b/', $normalizedPrompt)
            )
        ) {
            return $textObjects;
        }

        if (preg_match('/\bnames\b/', $normalizedPrompt) && ($semanticFocus === 'names' || $semanticFocus === null)) {
            return array_values(array_filter($textObjects, static fn (array $object): bool => str_starts_with((string) ($object['target'] ?? ''), 'names-column-')));
        }

        if (preg_match('/\byears\b/', $normalizedPrompt) && ($semanticFocus === 'years' || $semanticFocus === null)) {
            return array_values(array_filter($textObjects, static fn (array $object): bool => str_starts_with((string) ($object['target'] ?? ''), 'years-column-')));
        }

        $semanticMatches = $this->resolveSemanticTextTargets($normalizedPrompt, $semanticObjects, $allowedTargets, $semanticFocus);
        if ($semanticMatches !== []) {
            return $semanticMatches;
        }

        $selectedTarget = (string) ($selectedObject['aiTarget'] ?? $selectedObject['target'] ?? '');
        if ($selectedTarget !== '' && $this->looksLikeSelectionReference($normalizedPrompt) && isset($index[$selectedTarget])) {
            return [$index[$selectedTarget]];
        }

        if (count($textObjects) === 1) {
            return $textObjects;
        }

        return [];
    }

    /**
     * @param  array<int, array<string, mixed>>  $semanticObjects
     * @param  array<int, string>  $allowedTargets
     * @return array<int, array<string, mixed>>
     */
    protected function resolveSemanticTextTargets(string $normalizedPrompt, array $semanticObjects, array $allowedTargets, ?string $semanticFocus = null): array
    {
        if ($semanticObjects === []) {
            return [];
        }

        $matches = [];

        foreach ($semanticObjects as $object) {
            $target = (string) ($object['aiTarget'] ?? $object['target'] ?? $object['name'] ?? '');
            $role = Str::of((string) ($object['aiRole'] ?? $object['editorRole'] ?? ''))->lower()->value();
            $semanticType = Str::of((string) ($object['semanticType'] ?? ''))->lower()->value();
            $text = trim((string) ($object['text'] ?? ''));

            if ($target === '' && $role === '' && $semanticType === '') {
                continue;
            }

            $isWinnerNames = str_contains($target, 'name')
                || str_contains($target, 'names-column')
                || str_contains($role, 'winner-name');
            $isWinnerYears = str_contains($target, 'year')
                || str_contains($target, 'years-column')
                || str_contains($role, 'winner-year');

            if ($semanticFocus === 'names' && ! $isWinnerNames) {
                continue;
            }

            if ($semanticFocus === 'years' && ! $isWinnerYears) {
                continue;
            }

            if (
                preg_match('/\btitle\b|\bheader\b/', $normalizedPrompt) &&
                ! in_array(Str::of($target)->lower()->value(), ['title-main', 'header', 'title'], true)
            ) {
                continue;
            }

            if (
                preg_match('/\bsubtitle\b|\bsubheader\b/', $normalizedPrompt) &&
                ! in_array(Str::of($target)->lower()->value(), ['title-sub', 'subtitle', 'subheader'], true)
            ) {
                continue;
            }

            if (
                preg_match('/\bfooter\b/', $normalizedPrompt) &&
                ! in_array(Str::of($target)->lower()->value(), ['footer', 'footer-copy'], true)
            ) {
                continue;
            }

            $resolvedTarget = $this->resolveSingleTarget($allowedTargets, $target !== '' ? $target : 'content');

            $matches[] = array_filter([
                'target' => $resolvedTarget,
                'text' => $text !== '' ? $text : $resolvedTarget,
                'font_size' => is_numeric($object['fontSize'] ?? null) ? (int) $object['fontSize'] : null,
                'font_weight' => $this->normalizeOptionalString($object['fontWeight'] ?? null) ?: null,
                'text_align' => $this->normalizeOptionalString($object['textAlign'] ?? null) ?: null,
                'semantic_type' => $semanticType ?: null,
                'ai_role' => $role ?: null,
            ], static fn (mixed $value): bool => $value !== null && $value !== '');
        }

        return $matches;
    }

    /**
     * @param  array<int, array<string, mixed>>  $textObjects
     * @param  array<int, array<string, mixed>>  $semanticObjects
     * @param  array<int, string>  $allowedTargets
     * @return array<int, array<string, mixed>>
     */
    protected function resolveExactVisibleTextTargets(string $normalizedPrompt, array $textObjects, array $semanticObjects, array $allowedTargets): array
    {
        $promptText = $this->normalizePromptText($normalizedPrompt);
        if ($promptText === '') {
            return [];
        }

        $quotedTexts = [];
        if (preg_match_all('/["\x{201C}](.+?)["\x{201D}]/u', $normalizedPrompt, $matches) > 0) {
            foreach ($matches[1] ?? [] as $match) {
                $quoted = $this->normalizePromptText((string) $match);
                if ($quoted !== '') {
                    $quotedTexts[] = $quoted;
                }
            }
        }

        $candidates = [];

        foreach ($textObjects as $object) {
            $text = $this->normalizePromptText((string) ($object['text'] ?? ''));
            if ($text === '') {
                continue;
            }

            if (in_array($text, $quotedTexts, true) || $this->promptContainsExactText($promptText, $text)) {
                $target = (string) ($object['target'] ?? '');
                if ($target !== '' && isset($object['target'])) {
                    $candidates[$target] = $object;
                }
            }
        }

        if ($candidates === []) {
            foreach ($semanticObjects as $object) {
                $text = $this->normalizePromptText((string) ($object['text'] ?? ''));
                $target = (string) ($object['aiTarget'] ?? $object['target'] ?? $object['name'] ?? '');

                if ($text === '' || $target === '') {
                    continue;
                }

                if (in_array($text, $quotedTexts, true) || $this->promptContainsExactText($promptText, $text)) {
                    $resolvedTarget = $this->resolveSingleTarget($allowedTargets, $target);
                    $candidates[$resolvedTarget] = array_filter([
                        'target' => $resolvedTarget,
                        'text' => $text,
                        'semantic_type' => $this->normalizeOptionalString($object['semanticType'] ?? null) ?: null,
                        'ai_role' => $this->normalizeOptionalString($object['aiRole'] ?? null) ?: null,
                    ], static fn (mixed $value): bool => $value !== null && $value !== '');
                }
            }
        }

        if (count($candidates) === 1) {
            return array_values($candidates);
        }

        return [];
    }

    /**
     * @param  array<int, array<string, mixed>>  $textObjects
     * @param  array<int, array<string, mixed>>  $semanticObjects
     * @param  array<int, string>  $allowedTargets
     * @return array<int, array<string, mixed>>
     */
    protected function resolveColumnScopedTextTargets(string $normalizedPrompt, array $textObjects, array $semanticObjects, array $allowedTargets, ?string $semanticFocus = null): array
    {
        $columnIndex = $this->extractPromptColumnIndex($normalizedPrompt);

        if ($columnIndex === null) {
            return [];
        }

        $matches = [];

        foreach (array_merge($textObjects, $semanticObjects) as $object) {
            $target = (string) ($object['target'] ?? $object['aiTarget'] ?? $object['name'] ?? '');
            $column = is_numeric($object['columnIndex'] ?? null)
                ? (int) $object['columnIndex']
                : (is_numeric($object['column_index'] ?? null) ? (int) $object['column_index'] : null);
            $text = trim((string) ($object['text'] ?? ''));
            $aiRole = Str::of((string) ($object['aiRole'] ?? $object['editorRole'] ?? ''))->lower()->value();

            if ($semanticFocus === 'names' && ! (str_contains($target, 'names-column-') || str_contains($aiRole, 'winner-name'))) {
                continue;
            }

            if ($semanticFocus === 'years' && ! (str_contains($target, 'years-column-') || str_contains($aiRole, 'winner-year'))) {
                continue;
            }

            if ($column !== $columnIndex) {
                if (! preg_match('/(?:^|[-_])(?:column-heading|years-column|names-column|winner-name-column|winner-year-column)-'.$columnIndex.'$/', strtolower($target))) {
                    continue;
                }
            }

            if ($target === '') {
                continue;
            }

            $resolvedTarget = $this->resolveSingleTarget($allowedTargets, $target);
            $matches[$resolvedTarget] = array_filter([
                'target' => $resolvedTarget,
                'text' => $text !== '' ? $text : $resolvedTarget,
                'columnIndex' => $columnIndex,
            ], static fn (mixed $value): bool => $value !== null && $value !== '');
        }

        if ($matches === []) {
            return [];
        }

        $orderedTargets = [];
        foreach (['column-heading-', 'years-column-', 'names-column-'] as $prefix) {
            $target = $prefix.$columnIndex;
            if (isset($matches[$target])) {
                $orderedTargets[$target] = $matches[$target];
            }
        }

        foreach ($matches as $target => $object) {
            if (! isset($orderedTargets[$target])) {
                $orderedTargets[$target] = $object;
            }
        }

        return array_values($orderedTargets);
    }

    protected function extractTextForTargetFromSemanticObjects(string $target, array $semanticObjects): ?string
    {
        foreach ($semanticObjects as $object) {
            $candidate = Str::of((string) ($object['aiTarget'] ?? $object['target'] ?? $object['name'] ?? ''))->lower()->value();
            if ($candidate !== '' && $candidate === Str::of($target)->lower()->value()) {
                $text = trim((string) ($object['text'] ?? ''));
                return $text !== '' ? $text : null;
            }
        }

        return null;
    }

    protected function normalizePromptText(string $text): string
    {
        return trim(preg_replace('/\s+/', ' ', Str::of($text)->lower()->squish()->value()) ?: '');
    }

    protected function promptContainsExactText(string $promptText, string $text): bool
    {
        $needle = $this->normalizePromptText($text);

        if ($needle === '' || $promptText === '') {
            return false;
        }

        return preg_match('/\b'.preg_quote($needle, '/').'\b/u', $promptText) === 1;
    }

    protected function extractPromptColumnIndex(string $prompt): ?int
    {
        if (preg_match('/\b(column|col)\s*(1|2|3|4|5|6|7|8|9|10)\b/', $prompt, $matches) === 1) {
            $column = (int) ($matches[2] ?? 0);
            return $column > 0 ? $column : null;
        }

        if (preg_match('/\b(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth)\s+column\b/', $prompt, $matches) === 1) {
            return match ($matches[1]) {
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
                default => null,
            };
        }

        return null;
    }

    /**
     * @param  array<int, array<string, mixed>>  $actions
     * @param  array<int, array<string, mixed>>  $semanticObjects
     */
    protected function summarizeTextStyleActions(array $actions, string $normalizedPrompt, array $semanticObjects): string
    {
        $color = '';
        foreach ($actions as $action) {
            $color = $this->describeColorValue((string) ($action['value'] ?? ''));
            if ($color !== '') {
                break;
            }
        }

        $targets = array_values(array_filter(array_map(
            static fn (array $action): string => trim((string) ($action['target'] ?? '')),
            $actions,
        )));

        if ($targets === []) {
            return 'Adjusted the requested text styling while preserving existing content.';
        }

        $columnIndex = $this->extractPromptColumnIndex($normalizedPrompt);
        if ($columnIndex !== null) {
            return sprintf(
                'Changed Column %d text%s.',
                $columnIndex,
                $color !== '' ? ' to '.$color : '',
            );
        }

        if (count($targets) === 1) {
            $target = $targets[0];
            $visibleText = $this->extractVisibleTextForTarget($target, $semanticObjects);

            if ($visibleText !== null) {
                return sprintf(
                    "Changed '%s' text%s.",
                    $visibleText,
                    $color !== '' ? ' to '.$color : '',
                );
            }

            return sprintf(
                'Changed %s%s.',
                $this->humanizeTargetLabel($target),
                $color !== '' ? ' to '.$color : '',
            );
        }

        return sprintf(
            'Changed %s text%s.',
            $this->humanizeColumnScopeLabel($targets[0] ?? ''),
            $color !== '' ? ' to '.$color : '',
        );
    }

    protected function describeColorValue(string $hex): string
    {
        $normalized = Str::of($hex)->lower()->value();

        return match ($normalized) {
            '#2563eb' => 'blue',
            '#dc2626' => 'red',
            '#16a34a' => 'green',
            '#f97316' => 'orange',
            '#7c3aed' => 'purple',
            '#d4af37' => 'gold',
            '#ffffff' => 'white',
            '#000000' => 'black',
            '#0f172a' => 'navy',
            '#c0c0c0' => 'silver',
            default => $normalized !== '' ? $normalized : '',
        };
    }

    protected function humanizeTargetLabel(string $target): string
    {
        $target = trim($target);

        return match (true) {
            preg_match('/^column-heading-(\d+)$/', $target, $matches) === 1 => 'Column '.$matches[1].' heading',
            preg_match('/^years-column-(\d+)$/', $target, $matches) === 1 => 'Column '.$matches[1].' years',
            preg_match('/^names-column-(\d+)$/', $target, $matches) === 1 => 'Column '.$matches[1].' names',
            preg_match('/^title-main$/', $target) === 1 => 'board title',
            preg_match('/^title-sub$/', $target) === 1 => 'subtitle',
            preg_match('/^title-organization$/', $target) === 1 => 'organization name',
            preg_match('/^footer-copy$/', $target) === 1 => 'footer text',
            default => str_replace(['-', '_'], ' ', $target),
        };
    }

    /**
     * @param  array<int, array<string, mixed>>  $semanticObjects
     */
    protected function extractVisibleTextForTarget(string $target, array $semanticObjects): ?string
    {
        foreach ($semanticObjects as $object) {
            $candidate = Str::of((string) ($object['aiTarget'] ?? $object['target'] ?? $object['name'] ?? ''))->lower()->value();
            if ($candidate !== '' && $candidate === Str::of($target)->lower()->value()) {
                $text = trim((string) ($object['text'] ?? ''));
                return $text !== '' ? $text : null;
            }
        }

        return null;
    }

    protected function humanizeColumnScopeLabel(string $target): string
    {
        if (preg_match('/^(column-heading|years-column|names-column)-(\d+)$/', $target, $matches) === 1) {
            return 'Column '.$matches[2];
        }

        return $this->humanizeTargetLabel($target);
    }

    protected function normalizeOptionalString(mixed $value): string
    {
        if (is_array($value)) {
            $value = Arr::get($value, 'value', Arr::get($value, 'text', Arr::get($value, 'summary', '')));
        }

        if (is_bool($value) || $value === null) {
            return '';
        }

        if (is_scalar($value)) {
            return trim(strip_tags((string) $value));
        }

        return '';
    }

    protected function inferPrimaryTextTarget(string $prompt, array $allowedTargets, array $selectedObject = []): ?string
    {
        if ($this->isTitleRequest($prompt)) {
            return $this->resolveSingleTarget($allowedTargets, 'title-main');
        }

        if (preg_match('/\bsubtitle\b|\bsubheader\b/', $prompt)) {
            return $this->resolveSingleTarget($allowedTargets, 'title-sub');
        }

        if (preg_match('/\borganization\b|\borg\b/', $prompt)) {
            return $this->resolveSingleTarget($allowedTargets, 'title-organization');
        }

        if (preg_match('/\bfooter\b/', $prompt)) {
            return $this->resolveSingleTarget($allowedTargets, 'footer');
        }

        $selectedTarget = (string) ($selectedObject['aiTarget'] ?? $selectedObject['target'] ?? '');
        if ($selectedTarget !== '' && $this->looksLikeSelectionReference($prompt) && in_array($selectedTarget, $allowedTargets, true)) {
            return $selectedTarget;
        }

        return null;
    }

    protected function isTitleRequest(string $prompt): bool
    {
        return (bool) preg_match('/\b(title|board title|main title|header)\b/', $prompt);
    }

    protected function isColumnDataRequest(string $prompt): bool
    {
        return (bool) preg_match('/\b(names?|years?|entries?|columns?|awards?|winners?|people|dates?)\b/', $prompt);
    }

    /**
     * @param  array<int, string>  $allowedTargets
     */
    protected function resolveSingleTarget(array $allowedTargets, string $preferred): string
    {
        $aliases = [
            'title-main' => ['title-main', 'header', 'title'],
            'title-sub' => ['title-sub', 'subtitle', 'subheader'],
            'title-organization' => ['title-organization', 'organization', 'header-organization', 'org'],
            'footer' => ['footer', 'footer-copy'],
            'content' => ['content', 'body', 'maincontent'],
        ];

        foreach ($aliases[$preferred] ?? [$preferred] as $candidate) {
            if (in_array($candidate, $allowedTargets, true)) {
                return $candidate;
            }
        }

        return $preferred;
    }

    protected function extractRequestedText(string $prompt): string
    {
        if (preg_match('/["\x{201C}](.+?)["\x{201D}]/u', $prompt, $matches) === 1) {
            $candidate = trim((string) ($matches[1] ?? ''));

            return $this->looksLikeInstructionalBoardText($candidate) ? '' : $candidate;
        }

        if (preg_match('/\badd(?:\s+a|\s+an|\s+the|\s+new|\s+another|\s+additional)?\s+text(?:\s+line)?(?:\s+that says)?\s+(.+?)(?:\s+(?:under|below|underneath)\s+(?:the\s+)?title|\s*$)/iu', $prompt, $matches) === 1) {
            $candidate = trim((string) ($matches[1] ?? ''));

            return $this->looksLikeInstructionalBoardText($candidate) ? '' : $candidate;
        }

        return '';
    }

    protected function extractRequestedTitleText(string $prompt): string
    {
        $patterns = [
            '/\b(?:please\s+)?add(?:\s+(?:a|an|the|new|another|additional))?\s+(.+?)\s+(?:to|onto|into)\s+(?:the\s+)?title(?:\s+(?:of\s+)?board)?\b/iu',
            '/\b(?:please\s+)?(?:change|update|replace|set)\s+(?:the\s+)?title(?:\s+(?:of\s+)?board)?\s+(?:to|with)\s+(.+?)\s*$/iu',
        ];

        foreach ($patterns as $pattern) {
            if (preg_match($pattern, $prompt, $matches) === 1) {
                $candidate = trim((string) ($matches[1] ?? ''));

                if ($candidate !== '' && ! $this->looksLikeInstructionalBoardText($candidate)) {
                    return $candidate;
                }
            }
        }

        return '';
    }

    protected function looksLikeInstructionalBoardText(string $text): bool
    {
        $normalized = Str::of($text)->lower()->squish()->value();

        if ($normalized === '') {
            return false;
        }

        return (bool) preg_match('/\b(remove|delete|clear|keep|change|make|update|preserve|align|distribute|move|rearrange|replace)\b.*\b(text|template|board|layout|design|column|columns|winner|winners|title|subtitle|organization|organisation|content)\b/i', $normalized)
            || (bool) preg_match('/^\s*(remove|delete|clear|keep|change|make|update|preserve|align|distribute|move|rearrange|replace)\b/i', $normalized);
    }

    protected function looksLikeUnderTitlePlacement(string $prompt): bool
    {
        return (bool) preg_match('/\b(?:under|below|underneath)\s+(?:the\s+)?title\b/', $prompt);
    }

    protected function looksLikeSelectionReference(string $prompt): bool
    {
        return (bool) preg_match('/\b(this|selected|current|that|it)\b/', $prompt);
    }

    protected function detectTextColorValue(string $prompt): ?string
    {
        return match (true) {
            str_contains($prompt, 'blue') => '#2563EB',
            str_contains($prompt, 'red') => '#DC2626',
            str_contains($prompt, 'green') => '#16A34A',
            str_contains($prompt, 'orange') => '#F97316',
            str_contains($prompt, 'purple') => '#7C3AED',
            str_contains($prompt, 'gold') => '#D4AF37',
            str_contains($prompt, 'white') => '#FFFFFF',
            str_contains($prompt, 'black') => '#000000',
            str_contains($prompt, 'navy') => '#0F172A',
            str_contains($prompt, 'silver') => '#C0C0C0',
            default => null,
        };
    }

    protected function detectBackgroundColorValue(string $prompt): ?string
    {
        return match (true) {
            str_contains($prompt, 'cream') => '#F5E6C8',
            str_contains($prompt, 'ivory') => '#FFFFF0',
            str_contains($prompt, 'beige') => '#F5F5DC',
            str_contains($prompt, 'white') => '#FFFFFF',
            str_contains($prompt, 'black') => '#111111',
            str_contains($prompt, 'navy') => '#0F172A',
            str_contains($prompt, 'blue') => '#2563EB',
            str_contains($prompt, 'red') => '#DC2626',
            str_contains($prompt, 'green') => '#16A34A',
            str_contains($prompt, 'orange') => '#F97316',
            str_contains($prompt, 'purple') => '#7C3AED',
            str_contains($prompt, 'gold') => '#D4AF37',
            str_contains($prompt, 'silver') => '#C0C0C0',
            str_contains($prompt, 'black') => '#000000',
            default => null,
        };
    }

    protected function normalizeColorValue(?string $value): ?string
    {
        $candidate = trim((string) $value);
        if ($candidate === '') {
            return null;
        }

        if (preg_match('/^#?[0-9a-f]{6}$/i', $candidate) === 1) {
            return str_starts_with($candidate, '#')
                ? Str::of($candidate)->upper()->value()
                : '#'.Str::of($candidate)->upper()->value();
        }

        $mapped = $this->detectBackgroundColorValue(Str::of($candidate)->lower()->value())
            ?? $this->detectTextColorValue(Str::of($candidate)->lower()->value());

        return $mapped ? Str::of($mapped)->upper()->value() : null;
    }

    protected function mixHexColors(string $left, string $right, float $ratio = 0.5): string
    {
        $left = $this->normalizeColorValue($left) ?? '#000000';
        $right = $this->normalizeColorValue($right) ?? '#000000';
        $weight = max(0.0, min(1.0, $ratio));

        $toRgb = static function (string $hex): array {
            $hex = ltrim($hex, '#');

            return [
                hexdec(substr($hex, 0, 2)),
                hexdec(substr($hex, 2, 2)),
                hexdec(substr($hex, 4, 2)),
            ];
        };

        [$lr, $lg, $lb] = $toRgb($left);
        [$rr, $rg, $rb] = $toRgb($right);

        $mix = static fn (int $a, int $b): int => (int) round($a * (1 - $weight) + $b * $weight);

        return sprintf('#%02X%02X%02X', $mix($lr, $rr), $mix($lg, $rg), $mix($lb, $rb));
    }

    protected function extractReplacementText(string $prompt, string $target): string
    {
        $targetPattern = match ($target) {
            'title-main' => '(?:board\s+title|main\s+title|title|header)',
            'title-sub' => '(?:subtitle|subheader)',
            'title-organization' => '(?:organization|organisation|org)',
            'footer', 'footer-copy' => '(?:footer|footer\s+text)',
            default => '(?:text)',
        };

        $patterns = [
            '/\b(?:change|update|replace|set)\b(?:\s+the|\s+board)?\s+'.$targetPattern.'(?:\s+text)?\s+(?:to|with)\s+["\x{201C}]?(.+?)["\x{201D}]?\s*$/iu',
            '/\b'.$targetPattern.'\s+(?:to|with)\s+["\x{201C}]?(.+?)["\x{201D}]?\s*$/iu',
        ];

        foreach ($patterns as $pattern) {
            if (preg_match($pattern, $prompt, $matches) === 1) {
                return trim((string) ($matches[1] ?? ''));
            }
        }

        return '';
    }

    /**
     * @return array<int, array{name:string,year:string}>
     */
    protected function dummyEntries(): array
    {
        return [
            ['name' => 'Alex Morgan', 'year' => '2018'],
            ['name' => 'Taylor Singh', 'year' => '2019'],
            ['name' => 'Jordan Lee', 'year' => '2020'],
            ['name' => 'Casey Bennett', 'year' => '2021'],
            ['name' => 'Riley Carter', 'year' => '2022'],
            ['name' => 'Jamie Foster', 'year' => '2023'],
        ];
    }
}
