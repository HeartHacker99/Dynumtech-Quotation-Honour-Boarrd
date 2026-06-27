<?php

namespace App\Services\AI\Editor;

use Illuminate\Support\Arr;
use Illuminate\Support\Str;

class TemplateAiActionGuard
{
    /**
     * @param  array<int, array<string, mixed>>  $actions
     * @param  array<string, mixed>  $context
     * @return array{actions:array<int,array<string,mixed>>,warnings:array<int,string>,rejected_reason:?string,blocked_actions:array<int,string>,operation_mode:string}
     */
    public function guard(string $prompt, string $operationMode, array $actions, array $context = []): array
    {
        $normalizedPrompt = $this->normalizePrompt($prompt);
        $mode = $this->normalizeOperationMode($operationMode, $normalizedPrompt);
        $hasExistingCanvasContent = $this->hasExistingCanvasContent($context);
        $selectedObjectTarget = $this->selectedObjectTarget($context);

        $safeActions = [];
        $warnings = [];
        $blockedActions = [];

        foreach ($actions as $action) {
            if (! is_array($action)) {
                continue;
            }

            $type = (string) ($action['type'] ?? '');

            if ($type === '') {
                $blockedActions[] = 'unknown';

                continue;
            }

            if (! $this->isActionAllowedForMode($mode, $type, $normalizedPrompt, $action, $hasExistingCanvasContent, $selectedObjectTarget)) {
                $blockedActions[] = $type;

                continue;
            }

            $safeActions[] = $action;
        }

        $blockedActions = array_values(array_unique($blockedActions));

        if ($blockedActions !== []) {
            $warnings[] = 'Some AI actions were rejected during action validation.';
        }

        if ($safeActions === []) {
            return [
                'actions' => [],
                'warnings' => $warnings,
                'rejected_reason' => 'AI could not confidently apply that request. Please try a more specific instruction.',
                'blocked_actions' => $blockedActions,
                'operation_mode' => $mode,
            ];
        }

        return [
            'actions' => $safeActions,
            'warnings' => $warnings,
            'rejected_reason' => null,
            'blocked_actions' => $blockedActions,
            'operation_mode' => $mode,
        ];
    }

    protected function normalizePrompt(string $prompt): string
    {
        return Str::of($prompt)->lower()->squish()->value();
    }

    protected function normalizeOperationMode(string $operationMode, string $prompt): string
    {
        $mode = trim(strtolower($operationMode));

        if (in_array($mode, [
            'create_new',
            'edit_existing',
            'content_patch',
            'style_existing',
            'cleanup_and_append',
            'cleanup_placeholders',
            'delete_patch',
            'unknown',
        ], true)) {
            if ($mode === 'cleanup_and_append' && $this->looksLikeCleanupAndEntriesRequest($prompt)) {
                return 'cleanup_and_append';
            }

            if ($mode === 'delete_patch' && $this->looksLikeCleanupRequest($prompt)) {
                return 'cleanup_placeholders';
            }

            return $mode;
        }

        if ($this->looksLikeCleanupRequest($prompt)) {
            return 'cleanup_placeholders';
        }

        if ($this->looksLikeDestructiveDeleteRequest($prompt)) {
            return 'delete_patch';
        }

        if (Str::contains($prompt, ['create', 'build', 'design', 'generate', 'from scratch', 'new board', 'new honour board', 'new honor board'])) {
            return 'create_new';
        }

        if ($this->looksLikeContentPrompt($prompt)) {
            return 'content_patch';
        }

        if ($this->looksLikeStylePrompt($prompt)) {
            return 'style_existing';
        }

        if (Str::contains($prompt, ['change', 'update', 'edit', 'adjust', 'revise', 'modify', 'replace'])) {
            return 'edit_existing';
        }

        return 'unknown';
    }

    protected function hasExistingCanvasContent(array $context): bool
    {
        $textObjects = Arr::get($context, 'current_state.text_objects', []);
        $shapeObjects = Arr::get($context, 'current_state.shape_objects', []);
        $selectedObject = Arr::get($context, 'current_state.selected_object');

        return is_array($textObjects) && $textObjects !== []
            || is_array($shapeObjects) && $shapeObjects !== []
            || is_array($selectedObject);
    }

    protected function selectedObjectTarget(array $context): string
    {
        $target = Arr::get($context, 'current_state.selected_object.aiTarget')
            ?? Arr::get($context, 'current_state.selected_object.target');

        return is_string($target) ? trim($target) : '';
    }

    protected function isActionAllowedForMode(
        string $mode,
        string $actionType,
        string $prompt,
        array $action,
        bool $hasExistingCanvasContent,
        string $selectedObjectTarget,
    ): bool {
        if ($mode === 'unknown') {
            return false;
        }

        if (in_array($actionType, ['set_board_type', 'set_style'], true)) {
            return $mode !== 'delete_patch';
        }

        $unsafeCreateActions = [
            'create_template_from_scratch',
            'create_honour_board',
            'modify_honour_board',
            'replace_board_background_with_shape_system',
            'change_board_theme',
            'change_board_finish',
            'change_board_profile',
            'set_finish',
            'set_size',
            'set_board_profile',
        ];

        if (in_array($actionType, $unsafeCreateActions, true)) {
            if ($mode === 'create_new') {
                if ($actionType === 'modify_honour_board' && $hasExistingCanvasContent) {
                    return false;
                }

                if (in_array($actionType, ['set_finish', 'set_board_profile'], true)) {
                    return true;
                }
            } elseif (! $this->hasExplicitUnsafeOverride($prompt, $actionType)) {
                return false;
            }
        }

        if ($this->isShapeAction($actionType) && ! $this->allowsShapeAction($prompt, $mode)) {
            return false;
        }

        if ($mode === 'cleanup_placeholders') {
            if (in_array($actionType, ['cleanup_sample_text', 'remove_placeholder_text'], true)) {
                return true;
            }

            if ($actionType === 'remove_object') {
                return $this->isCleanupPlaceholderTarget($prompt, $action, $selectedObjectTarget);
            }

            return false;
        }

        if ($mode === 'cleanup_and_append') {
            if (in_array($actionType, ['cleanup_sample_text', 'remove_placeholder_text'], true)) {
                return true;
            }

            if ($actionType === 'remove_object') {
                return $this->isCleanupPlaceholderTarget($prompt, $action, $selectedObjectTarget);
            }

            if ($actionType === 'append_board_entries') {
                return $this->looksLikeEntriesPrompt($prompt);
            }

            return false;
        }

        if ($mode === 'delete_patch') {
            if (in_array($actionType, ['remove_object', 'remove_board_entries', 'replace_board_entries'], true)) {
                return $this->promptExplicitlyRequestsDestructiveDeletion($prompt);
            }

            return false;
        }

        if ($mode === 'content_patch') {
            if (in_array($actionType, ['append_board_entries', 'add_text', 'update_text'], true)) {
                if ($actionType === 'update_text') {
                    return $this->isSafeTargetedEdit($prompt, $action, $selectedObjectTarget);
                }

                return true;
            }

            if (in_array($actionType, ['change_layout_columns', 'add_dividing_line', 'arrange_logo'], true)) {
                return true;
            }

            return false;
        }

        if ($mode === 'style_existing') {
            if (in_array($actionType, ['update_text', 'set_fill', 'set_stroke', 'set_stroke_width', 'set_opacity', 'set_radius', 'move_object', 'set_layer_order'], true)) {
                if ($actionType === 'update_text') {
                    return $this->isSafeTargetedEdit($prompt, $action, $selectedObjectTarget);
                }

                if ($actionType === 'set_layer_order') {
                    return $this->promptExplicitlyRequestsLayerOrder($prompt);
                }

                return true;
            }

            if ($actionType === 'append_board_entries') {
                return $this->looksLikeEntriesPrompt($prompt);
            }

            return false;
        }

        if ($mode === 'edit_existing') {
            if (in_array($actionType, ['update_text', 'update_board_entry', 'add_text', 'set_fill', 'set_stroke', 'set_stroke_width', 'set_opacity', 'set_radius', 'move_object', 'set_layer_order', 'add_dividing_line', 'append_board_entries', 'change_layout_columns', 'arrange_logo'], true)) {
                if ($actionType === 'update_text') {
                    return $this->isSafeTargetedEdit($prompt, $action, $selectedObjectTarget);
                }

                if ($actionType === 'update_board_entry') {
                    return $this->looksLikeWinnerEntryPrompt($prompt);
                }

                if ($actionType === 'append_board_entries') {
                    return $this->looksLikeEntriesPrompt($prompt);
                }

                if ($actionType === 'set_layer_order') {
                    return $this->promptExplicitlyRequestsLayerOrder($prompt);
                }

                return true;
            }

            return false;
        }

        if ($mode === 'create_new') {
            if (in_array($actionType, ['create_template_from_scratch', 'create_honour_board', 'modify_honour_board', 'change_layout_columns', 'add_text', 'add_dividing_line', 'arrange_logo'], true)) {
                return true;
            }

            if (in_array($actionType, ['set_finish', 'set_board_profile', 'set_size'], true)) {
                return $this->hasExplicitUnsafeOverride($prompt, $actionType);
            }

            if (in_array($actionType, ['update_text', 'set_fill', 'set_stroke', 'set_stroke_width', 'set_opacity', 'set_radius', 'move_object', 'set_layer_order', 'arrange_logo'], true)) {
                return true;
            }
        }

        return false;
    }

    protected function isShapeAction(string $actionType): bool
    {
        return in_array($actionType, ['add_shape', 'add_logo_placeholder'], true);
    }

    protected function allowsShapeAction(string $prompt, string $mode): bool
    {
        if ($mode === 'create_new') {
            return true;
        }

        return (bool) preg_match('/\b(shape|box|rectangle|rect|circle|line|border|frame)\b/', $prompt);
    }

    protected function promptExplicitlyRequestsDestructiveDeletion(string $prompt): bool
    {
        if ($this->looksLikeCleanupRequest($prompt)) {
            return false;
        }

        return (bool) preg_match('/\b(delete|remove|clear|wipe|reset|start over|start from scratch|from scratch)\b/', $prompt);
    }

    protected function promptExplicitlyRequestsLayerOrder(string $prompt): bool
    {
        return (bool) preg_match('/\b(front|back|forward|backward|layer order|bring to front|send to back)\b/', $prompt);
    }

    protected function looksLikeEntriesPrompt(string $prompt): bool
    {
        return (bool) preg_match('/\b(name|names|winner|winners|year|years|award|awards|entry|entries|honour roll|honor roll)\b/', $prompt);
    }

    protected function looksLikeWinnerEntryPrompt(string $prompt): bool
    {
        return (bool) preg_match('/\b(winner|winners|year|years|name|names|award|awards|entry|entries)\b/', $prompt);
    }

    protected function looksLikeContentPrompt(string $prompt): bool
    {
        return $this->looksLikeEntriesPrompt($prompt)
            || (bool) preg_match('/\b(add|append|include|insert)\b.*\b(text|line|title|subtitle|footer)\b/', $prompt);
    }

    protected function looksLikeStylePrompt(string $prompt): bool
    {
        return (bool) preg_match('/\b(colour|color|font size|font-size|font family|typeface|font|larger|bigger|smaller|centered|centred|center|align|bold|italic|gold|silver|navy|white|black|fill|stroke)\b/', $prompt);
    }

    protected function looksLikeCleanupRequest(string $prompt): bool
    {
        if (! preg_match('/\b(delete|remove|clear|clean up|cleanup)\b/', $prompt)) {
            return false;
        }

        return (bool) preg_match('/\b(sample text|placeholder text|dummy text|test text|new text|optional subtitle|optional subheader|optional school name|optional organization name|placeholder|sample|dummy|test)\b/', $prompt);
    }

    protected function looksLikeCleanupAndEntriesRequest(string $prompt): bool
    {
        return $this->looksLikeCleanupRequest($prompt) && $this->looksLikeEntriesPrompt($prompt);
    }

    protected function isCleanupPlaceholderTarget(string $prompt, array $action, string $selectedObjectTarget): bool
    {
        $target = Str::of((string) ($action['target'] ?? ''))->lower()->squish()->value();
        $selectedValue = Str::of($selectedObjectTarget)->lower()->squish()->value();

        if ($target === '' && $selectedValue === '') {
            return false;
        }

        $placeholderTargetPattern = '/\b(new-text|sample-text|placeholder-text|optional-subtitle|optional-subheader|optional-school-name|optional-organization-name|sample|placeholder|dummy|test)\b/';

        if (preg_match($placeholderTargetPattern, $target) === 1 || preg_match($placeholderTargetPattern, $selectedValue) === 1) {
            return true;
        }

        return in_array($target, ['title-sub', 'title-organization', 'footer-copy'], true)
            && $this->looksLikeCleanupRequest($prompt);
    }

    protected function hasExplicitUnsafeOverride(string $prompt, string $actionType): bool
    {
        $normalizedPrompt = Str::of($prompt)->lower()->squish()->value();

        if (preg_match('/\b(create|build|design|make|generate)\b.*\b(board|honour board|honor board|template)\b|\bfrom scratch\b|\bnew honour board\b|\bnew honor board\b|\bturn this into\b|\bturn it into\b|\byes please\b|\bgo ahead\b|\bdo it\b|\bgenerate it\b|\bjust generate it\b|\bwhatever looks best\b|\bmake something professional\b|\bneed something for awards\b|\bcreate something for school\b|\buse placeholders\b|\buse dummy names\b|\brebuild\b|\breplace the whole board\b|\bstart over\b|\bcreate a new board\b|\bchange the background\b|\bchange the board finish\b|\bchange the board shape\b/', $normalizedPrompt) !== 1) {
            return false;
        }

        if (in_array($actionType, ['change_board_finish', 'set_finish'], true)) {
            return Str::contains($normalizedPrompt, ['change the board finish', 'replace the whole board', 'rebuild', 'start over']);
        }

        if (in_array($actionType, ['change_board_profile', 'set_board_profile', 'replace_board_background_with_shape_system'], true)) {
            return Str::contains($normalizedPrompt, ['change the board shape', 'change the background', 'replace the whole board', 'rebuild', 'start over']);
        }

        return true;
    }

    protected function isSafeTargetedEdit(string $prompt, array $action, string $selectedObjectTarget): bool
    {
        $target = Str::of((string) ($action['target'] ?? ''))->lower()->value();

        if ($selectedObjectTarget !== '' && $this->promptRefersToSelection($prompt)) {
            return true;
        }

        if (preg_match('/\b(title|subtitle|header|organization|footer|text|line|heading|winner|winners|name|names|year|years|entry|entries|row|rows)\b/', $prompt) === 1) {
            return true;
        }

        return (bool) preg_match('/^(names|years)-column-\d+$|^winner-(?:name|year|row|entries?)$|^winner-entries$|^winner-names$|^winner-years$/', $target);
    }

    protected function promptRefersToSelection(string $prompt): bool
    {
        return (bool) preg_match('/\b(this|selected|current|that|it)\b/', $prompt);
    }
}
