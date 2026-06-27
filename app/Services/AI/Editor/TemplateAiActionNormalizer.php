<?php

namespace App\Services\AI\Editor;

use App\Support\Boards\BoardProfileNormalizer;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class TemplateAiActionNormalizer
{
    protected string $selectedObjectTarget = '';

    /**
     * @param  array<string, mixed>  $providerPayload
     * @param  array<string, mixed>  $context
     * @return array<string, mixed>
     */
    public function normalize(array $providerPayload, array $context): array
    {
        $this->selectedObjectTarget = $this->extractScalarString(
            Arr::get($context, 'current_state.selected_object.aiTarget')
                ?? Arr::get($context, 'current_state.selected_object.target'),
            ['aiTarget', 'target', 'value', 'key', 'name'],
        );
        $plan = $this->normalizePlan(
            is_array($providerPayload['plan'] ?? null)
                ? $providerPayload['plan']
                : (is_array($providerPayload['board_plan'] ?? null) ? $providerPayload['board_plan'] : []),
            $context,
        );
        $warnings = collect(is_array($providerPayload['warnings'] ?? null) ? $providerPayload['warnings'] : [])
            ->filter(fn (mixed $warning): bool => is_string($warning) && trim($warning) !== '')
            ->map(fn (string $warning): string => trim($warning))
            ->values()
            ->all();

        $actions = [];
        $providerActions = is_array($providerPayload['actions'] ?? null) ? $providerPayload['actions'] : [];

        foreach ($providerActions as $index => $action) {
            $normalized = $this->normalizeAction($action, $context);

            if ($normalized === null) {
                $warnings[] = "Rejected AI action at index {$index} because it did not match the allowed schema.";

                continue;
            }

            $actions[] = $normalized;
        }

        if ($actions === [] && $plan !== []) {
            $compiledActions = $this->compilePlanActions($plan, $context);
            $actions = array_values(array_filter($compiledActions, static fn (mixed $action): bool => is_array($action)));
        }

        return [
            'summary' => $this->normalizeOptionalString($providerPayload['summary'] ?? null),
            'actions' => $actions,
            'warnings' => array_values(array_unique($warnings)),
            'plan' => $plan !== [] ? $plan : null,
            'rejected_reason' => $actions === [] ? 'No valid AI actions were returned for this prompt.' : null,
            'contract_version' => is_numeric($providerPayload['contract_version'] ?? null)
                ? (int) $providerPayload['contract_version']
                : null,
            'mode' => $this->normalizeOptionalString($providerPayload['mode'] ?? null) ?: null,
            'requires_confirmation' => is_bool($providerPayload['requires_confirmation'] ?? null)
                ? $providerPayload['requires_confirmation']
                : null,
            'risk_level' => $this->normalizeOptionalString($providerPayload['risk_level'] ?? null) ?: null,
            'confidence' => is_numeric($providerPayload['confidence'] ?? null)
                ? (float) $providerPayload['confidence']
                : null,
            'message' => $this->normalizeOptionalString($providerPayload['message'] ?? null) ?: null,
            'clarifying_questions' => is_array($providerPayload['clarifying_questions'] ?? null)
                ? array_values(array_filter(array_map(
                    fn (mixed $question): string => $this->normalizeOptionalString($question),
                    $providerPayload['clarifying_questions'],
                )))
                : null,
            'target_selectors' => is_array($providerPayload['target_selectors'] ?? null)
                ? array_values(array_filter($providerPayload['target_selectors'], static fn (mixed $selector): bool => is_array($selector)))
                : null,
            'resolved_targets' => is_array($providerPayload['resolved_targets'] ?? null)
                ? array_values(array_filter(array_map(
                    fn (mixed $target): string => $this->normalizeOptionalString($target),
                    $providerPayload['resolved_targets'],
                )))
                : null,
            'board_spec' => is_array($providerPayload['board_spec'] ?? null)
                ? $providerPayload['board_spec']
                : null,
            'diagnostics' => is_array($providerPayload['diagnostics'] ?? null)
                ? $providerPayload['diagnostics']
                : null,
        ];
    }

    /**
     * @param  array<string, mixed>  $context
     * @return array<string, mixed>|null
     */
    protected function normalizeAction(mixed $action, array $context): ?array
    {
        if (! is_array($action)) {
            $this->logRejectedAction(
                type: null,
                reason: 'Action payload was not an array.',
                action: $action,
            );

            return null;
        }

        $type = $this->extractScalarString($action['type'] ?? null, ['type']);

        if (! in_array($type, TemplateAiActionSchema::allowedActions(), true)) {
            $this->logRejectedAction(
                type: $type,
                reason: 'Action type was missing or not allowed.',
                action: $action,
            );

            return null;
        }

        return match ($type) {
            'create_honour_board' => $this->normalizeCreateHonourBoardAction($action, $context),
            'modify_honour_board' => $this->normalizeModifyHonourBoardAction($action, $context),
            'create_template_from_scratch' => $this->normalizeCreateTemplateAction($action, $context),
            'set_board_type' => $this->normalizeEnumAction($type, $action, Arr::get($context, 'allowed_values.board_types', [])),
            'set_style' => $this->normalizeEnumAction($type, $action, Arr::get($context, 'allowed_values.styles', [])),
            'set_finish' => $this->normalizeEnumAction($type, $action, Arr::get($context, 'allowed_values.finishes', [])),
            'set_size' => $this->normalizeEnumAction($type, $action, Arr::get($context, 'allowed_values.sizes', [])),
            'set_board_profile' => $this->normalizeBoardProfileAction($action, Arr::get($context, 'allowed_values.styles', [])),
            'change_board_theme' => $this->normalizeThemeAction($action, Arr::get($context, 'allowed_values.styles', []), Arr::get($context, 'allowed_values.finishes', [])),
            'change_board_finish' => $this->normalizeEnumAction('set_finish', $action, Arr::get($context, 'allowed_values.finishes', [])),
            'change_board_profile' => $this->normalizeBoardProfileAction($action, Arr::get($context, 'allowed_values.styles', [])),
            'change_layout_columns' => $this->normalizeLayoutColumnsAction($action, $context),
            'update_board_text' => $this->normalizeTextAction('update_text', $action, Arr::get($context, 'allowed_values.targets', [])),
            'set_delivery_option' => $this->normalizeDeliveryAction($action, Arr::get($context, 'allowed_values.delivery_options', [])),
            'toggle_extra' => $this->normalizeToggleExtraAction($action, Arr::get($context, 'allowed_values.extras', [])),
            'add_text', 'update_text' => $this->normalizeTextAction($type, $action, Arr::get($context, 'allowed_values.targets', [])),
            'remove_object' => $this->normalizeTargetOnlyAction($type, $action, Arr::get($context, 'allowed_values.targets', [])),
            'remove_board_entries' => $this->normalizeRemoveBoardEntriesAction($action, Arr::get($context, 'allowed_values.targets', [])),
            'cleanup_sample_text', 'remove_placeholder_text' => $this->normalizeCleanupSampleTextAction($action, Arr::get($context, 'allowed_values.targets', [])),
            'move_object' => $this->normalizeMoveAction($action, Arr::get($context, 'allowed_values.targets', [])),
            'add_dividing_line' => $this->normalizeDividingLineAction($action, Arr::get($context, 'allowed_values.targets', [])),
            'append_board_entries' => $this->normalizeAppendBoardEntriesAction($action, Arr::get($context, 'allowed_values.targets', [])),
            'replace_board_entries' => $this->normalizeReplaceBoardEntriesAction($action, Arr::get($context, 'allowed_values.targets', [])),
            'update_board_entry' => $this->normalizeUpdateBoardEntryAction($action, Arr::get($context, 'allowed_values.targets', [])),
            'set_fill', 'set_stroke', 'set_stroke_width', 'set_opacity', 'set_radius' => $this->normalizeVisualStyleAction($type, $action, Arr::get($context, 'allowed_values.targets', [])),
            'set_layer_order' => $this->normalizeLayerOrderAction($action, Arr::get($context, 'allowed_values.targets', [])),
            'add_shape' => $this->normalizeAddShapeAction($action, Arr::get($context, 'allowed_values.targets', [])),
            'add_logo_placeholder' => $this->normalizeLogoPlaceholderAction($action, Arr::get($context, 'allowed_values.targets', [])),
            'arrange_logo' => $this->normalizeArrangeLogoAction($action, Arr::get($context, 'allowed_values.targets', [])),
            'replace_board_background_with_shape_system' => [
                'type' => 'replace_board_background_with_shape_system',
            ],
            default => null,
        };
    }

    /**
     * @param  array<string, mixed>  $action
     * @param  array<string, mixed>  $context
     * @return array<string, mixed>|null
     */
    protected function normalizeCreateHonourBoardAction(array $action, array $context): ?array
    {
        return $this->normalizeCreateTemplateAction($action, $context);
    }

    /**
     * @param  array<string, mixed>  $action
     * @param  array<string, mixed>  $context
     * @return array<string, mixed>|null
     */
    protected function normalizeModifyHonourBoardAction(array $action, array $context): ?array
    {
        return $this->normalizeCreateTemplateAction($action, $context);
    }

    /**
     * @param  array<string, mixed>  $action
     * @param  array<string, mixed>  $context
     * @return array<string, mixed>|null
     */
    protected function normalizeCreateTemplateAction(array $action, array $context): ?array
    {
        $profile = $this->extractScalarString(
            $action['board_profile'] ?? ($action['profile'] ?? ($action['board_style_key'] ?? ($action['style'] ?? ($action['shape'] ?? ($action['top_style'] ?? ($action['value'] ?? null)))))),
            ['board_profile', 'profile', 'board_style_key', 'style', 'shape', 'top_style', 'value', 'key', 'name'],
        );
        $boardType = $this->extractScalarString($action['board_type_key'] ?? ($action['board_type'] ?? null), ['board_type_key', 'board_type', 'value', 'key', 'name']);
        $finish = $this->extractScalarString($action['finish_key'] ?? ($action['board_finish'] ?? ($action['value'] ?? null)), ['finish_key', 'board_finish', 'value', 'key', 'name']);
        $size = $this->resolveCanonicalSizeKey($action['size_key'] ?? ($action['board_size'] ?? null), $context);
        $mode = $this->extractScalarString($action['mode'] ?? null, ['mode', 'value']);
        $columns = is_numeric($action['columns'] ?? null) ? max(1, min(12, (int) $action['columns'])) : null;
        $headings = array_values(array_filter(array_map(
            fn (mixed $heading): string => trim(strip_tags((string) $heading)),
            is_array($action['headings'] ?? null) ? $action['headings'] : [],
        )));
        $entries = $this->normalizePlanEntries($action['entries'] ?? []);

        return array_filter([
            'type' => 'create_template_from_scratch',
            'board_profile' => $profile !== '' ? $profile : null,
            'board_type_key' => $boardType !== '' ? $boardType : null,
            'finish_key' => $finish !== '' ? $finish : null,
            'size_key' => $size !== '' ? $size : null,
            'fill_mode' => $this->normalizeOptionalString($action['fill_mode'] ?? null) ?: null,
            'pattern_preset' => $this->normalizeOptionalString($action['pattern_preset'] ?? null) ?: null,
            'solid_color' => $this->normalizeOptionalColorValue($action['solid_color'] ?? null),
            'gradient_stops' => is_array($action['gradient_stops'] ?? null) ? $action['gradient_stops'] : null,
            'gradient_angle' => is_numeric($action['gradient_angle'] ?? null) ? (int) $action['gradient_angle'] : null,
            'background_base_color' => $this->normalizeOptionalColorValue($action['background_base_color'] ?? null),
            'recommended_text_palette' => is_array($action['recommended_text_palette'] ?? null) ? $action['recommended_text_palette'] : null,
            'theme_name' => $this->normalizeOptionalString($action['theme_name'] ?? null) ?: null,
            'title' => $this->normalizeOptionalString($action['title'] ?? null),
            'subtitle' => $this->normalizeOptionalString($action['subtitle'] ?? null),
            'organization_name' => $this->normalizeOptionalString($action['organization_name'] ?? null),
            'columns' => $columns,
            'headings' => $headings !== [] ? $headings : null,
            'entries' => $entries !== [] ? $entries : null,
            'background_style' => $this->normalizeOptionalString($action['background_style'] ?? null) ?: null,
            'border_style' => $this->normalizeOptionalString($action['border_style'] ?? null) ?: null,
            'typography' => is_array($action['typography'] ?? null) ? $action['typography'] : null,
            'palette' => is_array($action['palette'] ?? null) ? $action['palette'] : null,
            'decorations' => is_array($action['decorations'] ?? null) ? $action['decorations'] : null,
            'logo' => is_array($action['logo'] ?? null) ? $action['logo'] : null,
            'mode' => in_array($mode, ['preserve', 'append', 'replace'], true) ? $mode : null,
            'preserve_existing_design' => filter_var($action['preserve_existing_design'] ?? null, FILTER_VALIDATE_BOOL, FILTER_NULL_ON_FAILURE),
        ], static fn (mixed $value): bool => $value !== null && $value !== '');
    }

    /**
     * @param  array<string, mixed>  $action
     * @param  array<int, string>  $allowedProfiles
     * @param  array<int, string>  $allowedFinishes
     * @return array<string, mixed>|null
     */
    protected function normalizeThemeAction(array $action, array $allowedProfiles, array $allowedFinishes): ?array
    {
        $profile = $this->extractScalarString(
            $action['board_profile'] ?? ($action['profile'] ?? ($action['board_style_key'] ?? ($action['style'] ?? ($action['shape'] ?? ($action['top_style'] ?? null))))),
            ['board_profile', 'profile', 'board_style_key', 'style', 'shape', 'top_style', 'value', 'key', 'name'],
        );
        $finish = $this->extractScalarString($action['finish_key'] ?? ($action['board_finish'] ?? null), ['finish_key', 'board_finish', 'value', 'key', 'name']);
        $fillMode = $this->normalizeOptionalString($action['fill_mode'] ?? null) ?: null;
        $patternPreset = $this->normalizeOptionalString($action['pattern_preset'] ?? null) ?: null;
        $solidColor = $this->normalizeOptionalColorValue($action['solid_color'] ?? null);
        $gradientType = $this->normalizeOptionalString($action['gradient_type'] ?? null) ?: null;
        $gradientAngle = is_numeric($action['gradient_angle'] ?? null) ? (int) $action['gradient_angle'] : null;
        $gradientStops = is_array($action['gradient_stops'] ?? null) ? $action['gradient_stops'] : null;
        $backgroundBaseColor = $this->normalizeOptionalColorValue($action['background_base_color'] ?? null);

        if ($profile !== '' && in_array($profile, $allowedProfiles, true)) {
            return [
                'type' => 'set_board_profile',
                'value' => $profile,
                'board_profile' => $profile,
            ];
        }

        if ($finish !== '' && in_array($finish, $allowedFinishes, true)) {
            return [
                'type' => 'set_finish',
                'value' => $finish,
            ];
        }

        if ($fillMode !== null || $patternPreset !== null || $solidColor !== null || $gradientType !== null || $gradientAngle !== null || $gradientStops !== null || $backgroundBaseColor !== null) {
            $fallbackColor = $solidColor ?? $backgroundBaseColor ?? ($fillMode === 'gradient' ? '#4F84D8' : '#F4D3A7');

            return array_filter([
                'type' => 'set_fill',
                'target' => 'board-background',
                'value' => $fallbackColor,
                'fill_mode' => in_array($fillMode, ['solid', 'gradient', 'pattern'], true) ? $fillMode : null,
                'pattern_preset' => $patternPreset,
                'solid_color' => $solidColor,
                'gradient_type' => in_array($gradientType, ['linear', 'radial'], true) ? $gradientType : null,
                'gradient_angle' => $gradientAngle,
                'gradient_stops' => $gradientStops,
                'background_base_color' => $backgroundBaseColor,
            ], static fn (mixed $value): bool => $value !== null && $value !== '');
        }

        return null;
    }

    /**
     * @param  array<int, mixed>  $allowed
     * @param  array<string, mixed>  $action
     * @return array<string, mixed>|null
     */
    protected function normalizeEnumAction(string $type, array $action, array $allowed): ?array
    {
        $value = $this->extractScalarString($action['value'] ?? null);

        if ($value === '' || ! in_array($value, $allowed, true)) {
            $this->logRejectedAction(
                type: $type,
                reason: 'Enum action value was missing or not in the allowed list.',
                action: $action,
                fields: ['value' => $action['value'] ?? null],
            );

            return null;
        }

        return [
            'type' => $type,
            'value' => $value,
        ];
    }

    /**
     * @param  array<string, mixed>  $action
     * @param  array<int, array<string, mixed>>  $allowed
     * @return array<string, mixed>|null
     */
    protected function normalizeDeliveryAction(array $action, array $allowed): ?array
    {
        $value = $action['value'] ?? null;
        $valueString = $this->extractScalarString($value, ['value', 'name', 'id']);
        $resolved = collect($allowed)->first(function (array $option) use ($value): bool {
            if (is_numeric($value) && (int) $value === (int) ($option['id'] ?? 0)) {
                return true;
            }

            return is_string($value)
                && trim($value) !== ''
                && strcasecmp(trim($value), (string) ($option['name'] ?? '')) === 0;
        });

        if (! is_array($resolved) && $valueString !== '') {
            $resolved = collect($allowed)->first(function (array $option) use ($valueString): bool {
                if (is_numeric($valueString) && (int) $valueString === (int) ($option['id'] ?? 0)) {
                    return true;
                }

                return trim($valueString) !== ''
                    && strcasecmp(trim($valueString), (string) ($option['name'] ?? '')) === 0;
            });
        }

        if (! is_array($resolved)) {
            $this->logRejectedAction(
                type: 'set_delivery_option',
                reason: 'Delivery option value could not be resolved.',
                action: $action,
                fields: ['value' => $value],
            );

            return null;
        }

        return [
            'type' => 'set_delivery_option',
            'value' => (int) $resolved['id'],
            'label' => (string) $resolved['name'],
        ];
    }

    /**
     * @param  array<string, mixed>  $action
     * @param  array<int, string>  $allowed
     * @return array<string, mixed>|null
     */
    protected function normalizeBoardProfileAction(array $action, array $allowed): ?array
    {
        $value = $this->extractScalarString(
            $action['board_profile'] ?? ($action['profile'] ?? ($action['board_style_key'] ?? ($action['style'] ?? ($action['shape'] ?? ($action['top_style'] ?? ($action['value'] ?? null)))))),
            ['board_profile', 'profile', 'board_style_key', 'style', 'shape', 'top_style', 'value', 'key', 'name'],
        );
        $canonical = BoardProfileNormalizer::normalize($value);

        if ($canonical === null || ! in_array($canonical, $allowed, true)) {
            $this->logRejectedAction(
                type: 'set_board_profile',
                reason: 'Board profile was missing or not allowed.',
                action: $action,
                fields: [
                    'board_profile' => $action['board_profile'] ?? null,
                    'value' => $action['value'] ?? null,
                ],
            );

            return null;
        }

        return [
            'type' => 'set_board_profile',
            'value' => $canonical,
            'board_profile' => $canonical,
        ];
    }

    /**
     * @param  array<string, mixed>  $action
     * @param  array<int, string>  $allowed
     * @return array<string, mixed>|null
     */
    protected function normalizeToggleExtraAction(array $action, array $allowed): ?array
    {
        $key = $this->extractScalarString($action['key'] ?? ($action['value'] ?? null), ['key', 'value', 'name']);

        if ($key === '' || ! in_array($key, $allowed, true)) {
            $this->logRejectedAction(
                type: 'toggle_extra',
                reason: 'Extra key was missing or not allowed.',
                action: $action,
                fields: [
                    'key' => $action['key'] ?? null,
                    'value' => $action['value'] ?? null,
                ],
            );

            return null;
        }

        $quantity = is_numeric($action['quantity'] ?? null) ? max(0, (int) $action['quantity']) : null;
        $enabled = filter_var($action['enabled'] ?? ($quantity !== null ? $quantity > 0 : true), FILTER_VALIDATE_BOOL, FILTER_NULL_ON_FAILURE);

        return array_filter([
            'type' => 'toggle_extra',
            'key' => $key,
            'enabled' => $enabled ?? true,
            'quantity' => $quantity,
        ], static fn (mixed $value): bool => $value !== null);
    }

    /**
     * @param  array<string, mixed>  $action
     * @param  array<int, string>  $allowedTargets
     * @return array<string, mixed>|null
     */
    protected function normalizeTextAction(string $type, array $action, array $allowedTargets): ?array
    {
        $target = $this->normalizeTarget($action['target'] ?? null, $allowedTargets);
        $text = $this->normalizeRequiredText($action['text'] ?? null);

        if ($target === null || $text === '') {
            $this->logRejectedAction(
                type: $type,
                reason: 'Text action target or text was invalid.',
                action: $action,
                fields: [
                    'target' => $action['target'] ?? null,
                    'text' => $action['text'] ?? null,
                ],
            );

            return null;
        }

        $style = is_array($action['style'] ?? null) ? $action['style'] : [];
        $fontSize = is_numeric($style['fontSize'] ?? null) ? max(10, min(160, (int) $style['fontSize'])) : null;
        $fontWeight = $this->extractScalarString($style['fontWeight'] ?? null, ['fontWeight', 'value']);
        $align = $this->extractScalarString($style['align'] ?? null, ['align', 'value']);
        $fontFamily = $this->extractScalarString($style['fontFamily'] ?? null, ['fontFamily', 'font_family', 'value']);

        if ($fontWeight !== '' && ! in_array($fontWeight, ['normal', 'bold', '400', '500', '600', '700'], true)) {
            $fontWeight = '';
        }

        if ($align !== '' && ! in_array($align, ['left', 'center', 'right'], true)) {
            $align = '';
        }

        return array_filter([
            'type' => $type,
            'target' => $target,
            'text' => mb_substr($text, 0, 280),
            'style' => array_filter([
                'fontSize' => $fontSize,
                'fontWeight' => $fontWeight !== '' ? $fontWeight : null,
                'align' => $align !== '' ? $align : null,
                'fontFamily' => $fontFamily !== '' ? $fontFamily : null,
            ], static fn (mixed $value): bool => $value !== null),
        ], static fn (mixed $value): bool => $value !== null);
    }

    /**
     * @param  array<string, mixed>  $action
     * @param  array<int, string>  $allowedTargets
     * @return array<string, mixed>|null
     */
    protected function normalizeTargetOnlyAction(string $type, array $action, array $allowedTargets): ?array
    {
        $target = $this->normalizeTarget($action['target'] ?? null, $allowedTargets);

        if ($target === null) {
            return null;
        }

        return [
            'type' => $type,
            'target' => $target,
        ];
    }

    /**
     * @param  array<string, mixed>  $action
     * @param  array<int, string>  $allowedTargets
     * @return array<string, mixed>|null
     */
    protected function normalizeMoveAction(array $action, array $allowedTargets): ?array
    {
        $target = $this->normalizeTarget($action['target'] ?? null, $allowedTargets);
        $x = $action['x'] ?? data_get($action, 'position.x');
        $y = $action['y'] ?? data_get($action, 'position.y');

        if ($target === null || ! is_numeric($x) || ! is_numeric($y)) {
            return null;
        }

        return [
            'type' => 'move_object',
            'target' => $target,
            'position' => [
                'x' => round((float) $x, 2),
                'y' => round((float) $y, 2),
            ],
        ];
    }

    /**
     * @param  array<string, mixed>  $action
     * @param  array<int, string>  $allowedTargets
     * @return array<string, mixed>|null
     */
    protected function normalizeDividingLineAction(array $action, array $allowedTargets): ?array
    {
        $target = $this->normalizeTarget($action['target'] ?? 'content', $allowedTargets);
        $placement = $this->normalizeDividerPlacement($action);
        $orientation = $this->extractScalarString($action['orientation'] ?? null, ['orientation', 'value']);
        $normalizedOrientation = in_array($orientation, ['horizontal', 'vertical'], true)
            ? $orientation
            : ($placement['mode'] === 'between_rows' || $placement['mode'] === 'under_heading' ? 'horizontal' : 'vertical');
        $count = $this->normalizeDividerCount($action);

        if ($target === null) {
            $this->logRejectedAction(
                type: 'add_dividing_line',
                reason: 'Dividing line target was invalid.',
                action: $action,
                fields: [
                    'target' => $action['target'] ?? null,
                    'orientation' => $action['orientation'] ?? null,
                ],
            );

            return null;
        }

        return [
            'type' => 'add_dividing_line',
            'target' => $target,
            'orientation' => $normalizedOrientation,
            'count' => $count,
            'placement' => $placement,
        ];
    }

    /**
     * @param  array<string, mixed>  $action
     * @return array<string, mixed>
     */
    protected function normalizeDividerPlacement(array $action): array
    {
        $placement = is_array($action['placement'] ?? null) ? $action['placement'] : [];
        $mode = $this->extractScalarString($placement['mode'] ?? null, ['mode', 'placement_mode']);
        $normalizedMode = in_array($mode, ['between_columns', 'between_rows', 'after_item', 'before_item', 'under_heading', 'auto'], true)
            ? $mode
            : 'auto';

        $fromColumn = is_numeric($placement['fromColumn'] ?? $placement['from_column'] ?? null)
            ? max(1, (int) round((float) ($placement['fromColumn'] ?? $placement['from_column'])))
            : null;
        $toColumn = is_numeric($placement['toColumn'] ?? $placement['to_column'] ?? null)
            ? max(1, (int) round((float) ($placement['toColumn'] ?? $placement['to_column'])))
            : null;
        $targetText = $this->normalizeOptionalString($placement['targetText'] ?? $placement['target_text'] ?? null) ?: null;

        if ($normalizedMode === 'between_columns' && ($fromColumn === null || $toColumn === null)) {
            $normalizedMode = 'auto';
        }

        if ($normalizedMode !== 'between_columns') {
            $fromColumn = null;
            $toColumn = null;
        }

        return array_filter([
            'mode' => $normalizedMode,
            'fromColumn' => $fromColumn,
            'toColumn' => $toColumn,
            'targetText' => $targetText,
        ], static fn (mixed $value): bool => $value !== null && $value !== '');
    }

    /**
     * @param  array<string, mixed>  $action
     */
    protected function normalizeDividerCount(array $action): int
    {
        $rawCount = $action['count'] ?? $action['quantity'] ?? data_get($action, 'value.count') ?? 1;
        $count = is_numeric($rawCount) ? (int) round((float) $rawCount) : 1;

        if ($count < 1) {
            return 1;
        }

        return min(10, $count);
    }

    /**
     * @param  array<string, mixed>  $action
     * @param  array<int, string>  $allowedTargets
     * @return array<string, mixed>|null
     */
    protected function normalizeAppendBoardEntriesAction(array $action, array $allowedTargets): ?array
    {
        $payload = $action['value'] ?? null;

        if (is_string($payload)) {
            $decoded = json_decode($payload, true);
            $payload = is_array($decoded) ? $decoded : null;
        }

        if (! is_array($payload)) {
            $this->logRejectedAction(
                type: 'append_board_entries',
                reason: 'Append entries payload was missing or invalid.',
                action: $action,
                fields: ['value' => $action['value'] ?? null],
            );

            return null;
        }

        $entries = collect($payload['entries'] ?? [])
            ->flatMap(function (mixed $entry): array {
                if (! is_array($entry)) {
                    return [];
                }

                $name = $this->normalizeRequiredText($entry['name'] ?? null);
                $years = $this->normalizeYearValues($entry['year'] ?? ($entry['years'] ?? null));

                if ($name === '' || $years === []) {
                    return [];
                }

                $award = $this->normalizeOptionalString($entry['award'] ?? null) ?: null;
                $category = $this->normalizeOptionalString($entry['category'] ?? null) ?: null;

                return array_map(function (string $year) use ($name, $award, $category): array {
                    return array_filter([
                        'name' => mb_substr($name, 0, 120),
                        'year' => $year,
                        'award' => $award,
                        'category' => $category,
                    ], static fn (mixed $value): bool => $value !== null && $value !== '');
                }, $years);
            })
            ->filter()
            ->values()
            ->all();

        if ($entries === []) {
            return null;
        }

        $column = is_numeric($payload['column'] ?? null) ? max(1, (int) $payload['column']) : null;
        $target = $this->normalizeTarget($action['target'] ?? null, $allowedTargets);

        return array_filter([
            'type' => 'append_board_entries',
            'target' => $target,
            'column' => $column,
            'value' => [
                'entries' => $entries,
                'column' => $column,
            ],
        ], static fn (mixed $value): bool => $value !== null);
    }

    /**
     * @param  array<string, mixed>  $action
     * @param  array<int, string>  $allowedTargets
     * @return array<string, mixed>|null
     */
    protected function normalizeReplaceBoardEntriesAction(array $action, array $allowedTargets): ?array
    {
        $normalized = $this->normalizeAppendBoardEntriesAction($action, $allowedTargets);

        if ($normalized === null) {
            return null;
        }

        $normalized['type'] = 'replace_board_entries';
        $normalized['replace_existing'] = true;

        return $normalized;
    }

    /**
     * @param  array<string, mixed>  $action
     * @param  array<int, string>  $allowedTargets
     * @return array<string, mixed>|null
     */
    protected function normalizeRemoveBoardEntriesAction(array $action, array $allowedTargets): ?array
    {
        $value = is_array($action['value'] ?? null) ? $action['value'] : [];
        $years = $this->normalizeYearValues($action['years'] ?? ($value['years'] ?? ($action['year'] ?? null)));

        if ($years === []) {
            $entries = $this->normalizePlanEntries($action['entries'] ?? ($value['entries'] ?? []));
            $years = array_values(array_unique(array_map(
                static fn (array $entry): string => (string) ($entry['year'] ?? ''),
                $entries,
            )));
        }

        if ($years === []) {
            return null;
        }

        $target = $this->normalizeTarget($action['target'] ?? 'winner-entries', $allowedTargets) ?? 'winner-entries';

        return [
            'type' => 'remove_board_entries',
            'target' => $target,
            'value' => [
                'years' => $years,
            ],
        ];
    }

    /**
     * @param  array<string, mixed>  $action
     * @param  array<int, string>  $allowedTargets
     * @return array<string, mixed>|null
     */
    protected function normalizeCleanupSampleTextAction(array $action, array $allowedTargets): ?array
    {
        $value = is_array($action['value'] ?? null) ? $action['value'] : [];
        $rawTargets = $action['targets'] ?? ($action['target'] ?? ($value['targets'] ?? null));
        $targets = [];

        if (is_string($rawTargets)) {
            $targets = array_values(array_filter(array_map(
                static fn (string $target): string => trim($target),
                preg_split('/[,\n;]/', $rawTargets) ?: [],
            )));
        } elseif (is_array($rawTargets)) {
            $targets = array_values(array_filter(array_map(
                fn (mixed $target): string => $this->normalizeOptionalString($target),
                $rawTargets,
            )));
        }

        $targets = array_values(array_unique(array_filter(array_map(
            fn (string $target): string => $this->normalizeTarget($target, $allowedTargets) ?? $target,
            $targets,
        ))));

        return array_filter([
            'type' => 'cleanup_sample_text',
            'targets' => $targets !== [] ? $targets : null,
            'target' => $targets[0] ?? ($this->normalizeOptionalString($action['target'] ?? null) ?: null),
            'preserve_layout' => true,
        ], static fn (mixed $value): bool => $value !== null && $value !== '');
    }

    /**
     * @param  array<string, mixed>  $action
     * @param  array<int, string>  $allowedTargets
     * @return array<string, mixed>|null
     */
    protected function normalizeUpdateBoardEntryAction(array $action, array $allowedTargets): ?array
    {
        $value = is_array($action['value'] ?? null) ? $action['value'] : [];
        $year = $this->normalizeYearValues($action['year'] ?? ($value['year'] ?? null));
        $yearValue = $year[0] ?? null;
        $name = $this->normalizeOptionalString($action['name'] ?? ($value['name'] ?? null));

        if (! is_string($yearValue) || $yearValue === '' || $name === '') {
            return null;
        }

        $target = $this->normalizeTarget($action['target'] ?? 'winner-entries', $allowedTargets) ?? 'winner-entries';

        return [
            'type' => 'update_board_entry',
            'target' => $target,
            'value' => [
                'year' => $yearValue,
                'name' => mb_substr($name, 0, 120),
            ],
        ];
    }

    /**
     * @param  array<string, mixed>  $action
     * @param  array<int, string>  $allowedTargets
     * @return array<string, mixed>|null
     */
    protected function normalizeVisualStyleAction(string $type, array $action, array $allowedTargets): ?array
    {
        $target = $this->normalizeTarget($action['target'] ?? null, $allowedTargets);

        $value = $action['value'] ?? null;

        if ($type === 'set_stroke_width' || $type === 'set_radius') {
            if (! is_numeric($value)) {
                return null;
            }

            return array_filter([
                'type' => $type,
                'target' => $target,
                'value' => $type === 'set_radius'
                    ? max(0, min(400, (int) $value))
                    : max(0, min(24, (int) $value)),
            ], static fn (mixed $item): bool => $item !== null);
        }

        if ($type === 'set_opacity') {
            if (! is_numeric($value)) {
                return null;
            }

            return array_filter([
                'type' => $type,
                'target' => $target,
                'value' => max(0, min(100, (int) $value)),
            ], static fn (mixed $item): bool => $item !== null);
        }

        $color = $this->extractScalarString($value, ['value', 'color']);

        if (preg_match('/^#?[0-9a-f]{6}$/i', $color) !== 1) {
            return null;
        }

        return array_filter([
            'type' => $type,
            'target' => $target,
            'value' => str_starts_with($color, '#') ? $color : '#'.$color,
            'fill_mode' => $this->normalizeOptionalString($action['fill_mode'] ?? null) ?: null,
            'pattern_preset' => $this->normalizeOptionalString($action['pattern_preset'] ?? null) ?: null,
            'solid_color' => $this->normalizeOptionalColorValue($action['solid_color'] ?? null),
            'gradient_type' => $this->normalizeOptionalString($action['gradient_type'] ?? null) ?: null,
            'gradient_angle' => is_numeric($action['gradient_angle'] ?? null) ? (int) $action['gradient_angle'] : null,
            'gradient_stops' => is_array($action['gradient_stops'] ?? null) ? $action['gradient_stops'] : null,
            'background_base_color' => $this->normalizeOptionalColorValue($action['background_base_color'] ?? null),
        ], static fn (mixed $item): bool => $item !== null);
    }

    /**
     * @param  array<string, mixed>  $action
     * @param  array<int, string>  $allowedTargets
     * @return array<string, mixed>|null
     */
    protected function normalizeLayerOrderAction(array $action, array $allowedTargets): ?array
    {
        $target = $this->normalizeTarget($action['target'] ?? null, $allowedTargets);
        $value = $this->extractScalarString($action['value'] ?? null, ['value', 'position', 'order']);

        if ($target === null || ! in_array($value, ['front', 'back', 'forward', 'backward'], true)) {
            return null;
        }

        return [
            'type' => 'set_layer_order',
            'target' => $target,
            'value' => $value,
        ];
    }

    /**
     * @param  array<string, mixed>  $action
     * @param  array<int, string>  $allowedTargets
     * @return array<string, mixed>|null
     */
    protected function normalizeAddShapeAction(array $action, array $allowedTargets): ?array
    {
        $shapeType = $this->extractScalarString($action['shape_type'] ?? ($action['value'] ?? null), ['shape_type', 'value', 'type', 'name']);
        $allowedShapeTypes = ['rect', 'circle', 'triangle', 'trapezoid', 'gable-panel', 'hill-panel', 'line', 'modular-shape', 'polygon', 'path'];

        if ($shapeType === '' || ! in_array($shapeType, $allowedShapeTypes, true)) {
            return null;
        }

        $target = $this->normalizeTarget($action['target'] ?? 'content', $allowedTargets) ?? 'content';

        return array_filter([
            'type' => 'add_shape',
            'target' => $target,
            'shape_type' => $shapeType,
            'fill' => $this->normalizeOptionalString($action['fill'] ?? null) ?: null,
            'stroke' => $this->normalizeOptionalString($action['stroke'] ?? null) ?: null,
            'stroke_width' => is_numeric($action['stroke_width'] ?? null) ? max(0, min(24, (int) $action['stroke_width'])) : null,
            'radius' => is_numeric($action['radius'] ?? null) ? max(0, min(400, (int) $action['radius'])) : null,
            'opacity' => is_numeric($action['opacity'] ?? null) ? max(0, min(100, (int) $action['opacity'])) : null,
            'width' => is_numeric($action['width'] ?? null) ? max(1, (int) $action['width']) : null,
            'height' => is_numeric($action['height'] ?? null) ? max(1, (int) $action['height']) : null,
        ], static fn (mixed $value): bool => $value !== null && $value !== '');
    }

    /**
     * @param  array<string, mixed>  $action
     * @param  array<int, string>  $allowedTargets
     * @return array<string, mixed>|null
     */
    protected function normalizeLogoPlaceholderAction(array $action, array $allowedTargets): ?array
    {
        $target = $this->normalizeTarget($action['target'] ?? 'printed-logo', $allowedTargets) ?? 'printed-logo';
        $mode = $this->normalizeOptionalString($action['mode'] ?? null);
        $direction = $this->normalizeOptionalString($action['direction'] ?? null);

        if ($mode !== '') {
            return array_filter([
                'type' => 'add_logo_placeholder',
                'target' => $target,
                'mode' => $mode,
                'direction' => $direction !== '' ? $direction : null,
            ], static fn (mixed $value): bool => $value !== null && $value !== '');
        }

        return [
            'type' => 'add_logo_placeholder',
            'target' => $target,
            'shape_type' => 'rect',
            'fill' => '#F2F2F2',
            'stroke' => '#A3A3A3',
            'stroke_width' => 2,
            'radius' => 8,
            'width' => 220,
            'height' => 120,
            'opacity' => 100,
        ];
    }

    /**
     * @param  array<string, mixed>  $action
     * @param  array<int, string>  $allowedTargets
     * @return array<string, mixed>|null
     */
    protected function normalizeArrangeLogoAction(array $action, array $allowedTargets): ?array
    {
        $target = $this->normalizeTarget($action['target'] ?? 'logo', $allowedTargets) ?? 'logo';
        $mode = $this->normalizeOptionalString($action['mode'] ?? null);

        if ($mode === '') {
            return null;
        }

        return array_filter([
            'type' => 'arrange_logo',
            'target' => $target,
            'mode' => $mode,
            'direction' => $this->normalizeOptionalString($action['direction'] ?? null) ?: null,
        ], static fn (mixed $value): bool => $value !== null && $value !== '');
    }

    /**
     * @param  array<string, mixed>  $action
     * @param  array<string, mixed>  $context
     * @return array<string, mixed>|null
     */
    protected function normalizeLayoutColumnsAction(array $action, array $context): ?array
    {
        $columns = is_numeric($action['columns'] ?? null)
            ? max(1, min(12, (int) $action['columns']))
            : null;

        if (! $columns) {
            $columns = is_numeric(data_get($action, 'value.columns'))
                ? max(1, min(12, (int) data_get($action, 'value.columns')))
                : null;
        }

        if (! $columns) {
            return null;
        }

        $headings = array_values(array_filter(array_map(
            fn (mixed $heading): string => trim(strip_tags((string) $heading)),
            is_array($action['headings'] ?? null) ? $action['headings'] : [],
        )));

        $entries = $this->normalizePlanEntries($action['entries'] ?? []);

        return array_filter([
            'type' => 'change_layout_columns',
            'columns' => $columns,
            'headings' => $headings !== [] ? $headings : null,
            'entries' => $entries !== [] ? $entries : null,
            'column' => is_numeric($action['column'] ?? null) ? max(1, (int) $action['column']) : null,
            'preserve_existing_design' => filter_var($action['preserve_existing_design'] ?? null, FILTER_VALIDATE_BOOL, FILTER_NULL_ON_FAILURE),
        ], static fn (mixed $value): bool => $value !== null && $value !== '');
    }

    /**
     * @param  array<int, string>  $allowedTargets
     */
    protected function normalizeTarget(mixed $target, array $allowedTargets): ?string
    {
        $value = $this->extractScalarString($target, ['target', 'value', 'key', 'name']);

        if ($value === '') {
            return null;
        }

        $selectedAliases = ['this', 'selected', 'selected-object', 'selected_object', 'selectedobject', 'current', 'current-object', 'current_object', 'currentobject', 'active', 'active-object', 'active_object', 'activeobject'];
        $normalizedValue = Str::of($value)->lower()->replace('_', '-')->replace(' ', '-')->value();

        if ($this->selectedObjectTarget !== '' && in_array($normalizedValue, $selectedAliases, true)) {
            return in_array($this->selectedObjectTarget, $allowedTargets, true)
                ? $this->selectedObjectTarget
                : $this->selectedObjectTarget;
        }

        $normalized = preg_replace('/[^a-zA-Z0-9:_-]/', '', $normalizedValue);

        if (! is_string($normalized) || $normalized === '') {
            return null;
        }

        $allowedNormalized = array_map(
            static fn (string $target): string => Str::of($target)->lower()->replace('_', '-')->replace(' ', '-')->value(),
            $allowedTargets,
        );

        $allowedIndex = array_search($normalized, $allowedNormalized, true);

        if ($allowedIndex === false) {
            return null;
        }

        return $allowedTargets[$allowedIndex] ?? $normalized;
    }

    protected function normalizeRequiredText(mixed $value): string
    {
        $text = $this->extractScalarString($value, ['text', 'value']);
        $normalized = trim(strip_tags($text));

        return $this->looksLikeInstructionalBoardText($normalized) ? '' : $normalized;
    }

    protected function normalizeOptionalString(mixed $value): string
    {
        $normalized = $this->extractScalarString($value, ['summary', 'value', 'text']);

        return trim(strip_tags($normalized));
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

    /**
     * @param  array<string, mixed>  $plan
     * @return array<string, mixed>
     */
    protected function normalizePlan(array $plan, array $context = []): array
    {
        $sizeInput = Arr::get($plan, 'size_key');
        $boardProfileInput = Arr::get($plan, 'board_profile');

        if ($sizeInput === null && array_key_exists('board_size', $plan)) {
            $sizeInput = Arr::get($plan, 'board_size');
        }

        if ($boardProfileInput === null) {
            foreach (['profile', 'board_style_key', 'style', 'shape', 'top_style'] as $alias) {
                if (array_key_exists($alias, $plan)) {
                    $boardProfileInput = Arr::get($plan, $alias);
                    break;
                }
            }
        }

        $sizeKey = filled($sizeInput)
            ? $this->resolveCanonicalSizeKey($sizeInput, $context)
            : '';
        $boardProfile = $this->normalizeProfileValue($boardProfileInput, Arr::get($context, 'allowed_values.styles', []));

        return array_filter([
            'mode' => $this->normalizeOptionalString($plan['mode'] ?? null) ?: null,
            'preserve_existing_design' => filter_var($plan['preserve_existing_design'] ?? null, FILTER_VALIDATE_BOOL, FILTER_NULL_ON_FAILURE),
            'cleanup_targets' => array_values(array_filter(array_map(
                fn (mixed $target): string => $this->normalizeOptionalString($target),
                is_array($plan['cleanup_targets'] ?? null) ? $plan['cleanup_targets'] : [],
            ))),
            'board_type' => $this->normalizeOptionalString($plan['board_type'] ?? null) ?: null,
            'board_profile' => $boardProfile,
            'board_finish' => $this->normalizeOptionalString($plan['board_finish'] ?? null) ?: null,
            'board_theme' => $this->normalizeOptionalString($plan['board_theme'] ?? null) ?: null,
            'board_size' => $sizeKey !== '' ? $sizeKey : null,
            'size_key' => $sizeKey !== '' ? $sizeKey : null,
            'background_style' => $this->normalizeOptionalString($plan['background_style'] ?? null) ?: null,
            'border_style' => $this->normalizeOptionalString($plan['border_style'] ?? null) ?: null,
            'fill_mode' => $this->normalizeOptionalString($plan['fill_mode'] ?? null) ?: null,
            'pattern_preset' => $this->normalizeOptionalString($plan['pattern_preset'] ?? null) ?: null,
            'solid_color' => $this->normalizeOptionalColorValue($plan['solid_color'] ?? null),
            'gradient_stops' => is_array($plan['gradient_stops'] ?? null) ? $plan['gradient_stops'] : null,
            'gradient_angle' => is_numeric($plan['gradient_angle'] ?? null) ? (int) $plan['gradient_angle'] : null,
            'background_base_color' => $this->normalizeOptionalColorValue($plan['background_base_color'] ?? null),
            'recommended_text_palette' => is_array($plan['recommended_text_palette'] ?? null) ? $plan['recommended_text_palette'] : null,
            'theme_name' => $this->normalizeOptionalString($plan['theme_name'] ?? null) ?: null,
            'title' => $this->normalizeOptionalString($plan['title'] ?? null) ?: null,
            'subtitle' => $this->normalizeOptionalString($plan['subtitle'] ?? null) ?: null,
            'organization_name' => $this->normalizeOptionalString($plan['organization_name'] ?? null) ?: null,
            'columns' => is_numeric($plan['columns'] ?? null) ? max(1, min(12, (int) $plan['columns'])) : null,
            'headings' => array_values(array_filter(array_map(
                fn (mixed $heading): string => trim(strip_tags((string) $heading)),
                is_array($plan['headings'] ?? null) ? $plan['headings'] : [],
            ))),
            'entries' => $this->normalizePlanEntries($plan['entries'] ?? []),
            'typography' => is_array($plan['typography'] ?? null) ? $plan['typography'] : [],
            'palette' => is_array($plan['palette'] ?? null) ? $plan['palette'] : [],
            'spacing' => is_array($plan['spacing'] ?? null) ? $plan['spacing'] : [],
            'logo' => is_array($plan['logo'] ?? null) ? $plan['logo'] : [],
            'decorations' => array_values(array_filter(array_map(
                fn (mixed $item): string => $this->normalizeOptionalString($item),
                is_array($plan['decorations'] ?? null) ? $plan['decorations'] : [],
            ))),
        ], static fn (mixed $value): bool => $value !== null && $value !== [] && $value !== '');
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    protected function normalizePlanEntries(mixed $entries): array
    {
        if (! is_array($entries)) {
            return [];
        }

        $normalizedEntries = [];

        foreach ($entries as $entry) {
            if (! is_array($entry)) {
                continue;
            }

            $name = $this->normalizeOptionalString($entry['name'] ?? null);
            $years = $this->normalizeYearValues($entry['year'] ?? ($entry['years'] ?? null));

            if ($name === '' || $years === []) {
                continue;
            }

            $award = $this->normalizeOptionalString($entry['award'] ?? null) ?: null;
            $category = $this->normalizeOptionalString($entry['category'] ?? null) ?: null;

            foreach ($years as $year) {
                $normalizedEntries[] = array_filter([
                    'name' => mb_substr($name, 0, 120),
                    'year' => $year,
                    'award' => $award,
                    'category' => $category,
                ], static fn (mixed $value): bool => $value !== null && $value !== '');
            }
        }

        return array_values($normalizedEntries);
    }

    /**
     * @param  array<string, mixed>  $plan
     * @param  array<string, mixed>  $context
     * @return array<int, array<string, mixed>>
     */
    protected function compilePlanActions(array $plan, array $context): array
    {
        $actions = [];
        $allowedTargets = Arr::get($context, 'allowed_values.targets', []);
        $allowedProfiles = Arr::get($context, 'allowed_values.styles', []);
        $allowedFinishes = Arr::get($context, 'allowed_values.finishes', []);
        $mode = (string) (Arr::get($plan, 'mode') ?? '');
        $boardProfile = Arr::get($plan, 'board_profile');
        if ($boardProfile === null) {
            foreach (['profile', 'board_style_key', 'style', 'shape', 'top_style'] as $alias) {
                if (Arr::has($plan, $alias)) {
                    $boardProfile = Arr::get($plan, $alias);
                    break;
                }
            }
        }
        $boardType = Arr::get($plan, 'board_type_key') ?? Arr::get($plan, 'board_type');
        $boardFinish = Arr::get($plan, 'board_finish');
        $boardSize = Arr::get($plan, 'size_key') ?? Arr::get($plan, 'board_size');
        $palette = is_array(Arr::get($plan, 'palette')) ? Arr::get($plan, 'palette') : [];
        $borderStyle = Arr::get($plan, 'border_style');
        $cleanupTargets = array_values(array_filter(array_map(
            fn (mixed $target): string => $this->normalizeOptionalString($target),
            is_array(Arr::get($plan, 'cleanup_targets')) ? Arr::get($plan, 'cleanup_targets') : [],
        )));
        $title = Arr::get($plan, 'title');
        $subtitle = Arr::get($plan, 'subtitle');
        $organizationName = Arr::get($plan, 'organization_name');
        $columns = Arr::get($plan, 'columns');
        $headings = is_array(Arr::get($plan, 'headings')) ? Arr::get($plan, 'headings') : [];
        $entries = is_array(Arr::get($plan, 'entries')) ? Arr::get($plan, 'entries') : [];
        $logo = is_array(Arr::get($plan, 'logo')) ? Arr::get($plan, 'logo') : [];

        if (in_array($mode, ['cleanup_placeholders', 'cleanup_sample_text', 'remove_placeholder_text', 'cleanup_and_append'], true) || $cleanupTargets !== []) {
            $actions[] = array_filter([
                'type' => 'cleanup_sample_text',
                'targets' => $cleanupTargets !== [] ? $cleanupTargets : null,
                'preserve_layout' => true,
            ], static fn (mixed $value): bool => $value !== null && $value !== '');
        }

        if (in_array($mode, ['create_new_template', 'create_template', 'create', 'replace'], true)) {
            $preserveExistingDesign = filter_var(Arr::get($plan, 'preserve_existing_design'), FILTER_VALIDATE_BOOL, FILTER_NULL_ON_FAILURE);
            $actions[] = array_filter([
                'type' => 'create_template_from_scratch',
                'board_profile' => $this->normalizeProfileValue($boardProfile, $allowedProfiles),
                'board_type_key' => $this->normalizeProfileValue($boardType, Arr::get($context, 'allowed_values.board_types', [])) ?: $this->normalizeOptionalString($boardType),
                'finish_key' => $this->normalizeProfileValue($boardFinish, $allowedFinishes),
                'size_key' => $this->resolveCanonicalSizeKey($boardSize, $context),
                'background_style' => $this->normalizeOptionalString(Arr::get($plan, 'background_style')) ?: null,
                'border_style' => $this->normalizeOptionalString($borderStyle) ?: null,
                'fill_mode' => $this->normalizeOptionalString(Arr::get($plan, 'fill_mode')) ?: null,
                'pattern_preset' => $this->normalizeOptionalString(Arr::get($plan, 'pattern_preset')) ?: null,
                'solid_color' => $this->normalizeOptionalColorValue(Arr::get($plan, 'solid_color')),
                'gradient_stops' => is_array(Arr::get($plan, 'gradient_stops')) ? Arr::get($plan, 'gradient_stops') : null,
                'gradient_angle' => is_numeric(Arr::get($plan, 'gradient_angle')) ? (int) Arr::get($plan, 'gradient_angle') : null,
                'background_base_color' => $this->normalizeOptionalColorValue(Arr::get($plan, 'background_base_color')),
                'recommended_text_palette' => is_array(Arr::get($plan, 'recommended_text_palette')) ? Arr::get($plan, 'recommended_text_palette') : null,
                'theme_name' => $this->normalizeOptionalString(Arr::get($plan, 'theme_name')) ?: null,
                'title' => $this->normalizeOptionalString($title),
                'subtitle' => $this->normalizeOptionalString($subtitle),
                'organization_name' => $this->normalizeOptionalString($organizationName),
                'columns' => is_numeric($columns) ? max(1, min(12, (int) $columns)) : null,
                'headings' => array_values(array_filter(array_map(
                    fn (mixed $heading): string => trim(strip_tags((string) $heading)),
                    $headings,
                ))),
                'entries' => $entries !== [] ? $entries : null,
                'typography' => is_array(Arr::get($plan, 'typography')) ? Arr::get($plan, 'typography') : null,
                'palette' => $palette !== [] ? $palette : null,
                'decorations' => is_array(Arr::get($plan, 'decorations')) ? Arr::get($plan, 'decorations') : null,
                'logo' => $logo !== [] ? $logo : null,
                'mode' => $preserveExistingDesign ? 'preserve' : null,
            ], static fn (mixed $value): bool => $value !== null && $value !== '');
        }

        if (! in_array($mode, ['create_new_template', 'create_template', 'create', 'replace'], true) && (
            is_numeric($columns) || $headings !== []
        )) {
            $actions[] = array_filter([
                'type' => 'change_layout_columns',
                'columns' => is_numeric($columns) ? max(1, min(12, (int) $columns)) : null,
                'recommended_text_palette' => is_array(Arr::get($plan, 'recommended_text_palette')) ? Arr::get($plan, 'recommended_text_palette') : null,
                'headings' => array_values(array_filter(array_map(
                    fn (mixed $heading): string => trim(strip_tags((string) $heading)),
                    $headings,
                ))),
                'entries' => $entries !== [] ? $entries : null,
                'preserve_existing_design' => true,
            ], static fn (mixed $value): bool => $value !== null && $value !== '');
        }

        if (filled($boardProfile)) {
            $profile = $this->normalizeProfileValue($boardProfile, $allowedProfiles);
            if ($profile !== null) {
                $actions[] = [
                    'type' => 'set_board_profile',
                    'value' => $profile,
                    'board_profile' => $profile,
                ];
            }
        }

        if (filled($boardType)) {
            $normalizedBoardType = $this->normalizeProfileValue($boardType, Arr::get($context, 'allowed_values.board_types', []));
            if ($normalizedBoardType !== null) {
                $actions[] = [
                    'type' => 'set_board_type',
                    'value' => $normalizedBoardType,
                ];
            }
        }

        if (filled($boardFinish)) {
            $finish = $this->normalizeProfileValue($boardFinish, $allowedFinishes);
            if ($finish !== null) {
                $actions[] = [
                    'type' => 'set_finish',
                    'value' => $finish,
                ];
            }
        }

        if (filled($boardSize)) {
            $size = $this->resolveCanonicalSizeKey($boardSize, $context);
            if ($size !== null) {
                $actions[] = [
                    'type' => 'set_size',
                    'value' => $size,
                ];
            }
        }

        if (filled(Arr::get($palette, 'background'))) {
            $actions[] = [
                'type' => 'set_fill',
                'target' => 'board-background',
                'value' => $this->normalizeColorValue(Arr::get($palette, 'background')),
            ];
        }

        if (filled(Arr::get($palette, 'border'))) {
            $actions[] = [
                'type' => 'set_stroke',
                'target' => 'board-background',
                'value' => $this->normalizeColorValue(Arr::get($palette, 'border')),
            ];
        }

        if (filled(Arr::get($palette, 'text')) && filled($title)) {
            $actions[] = [
                'type' => 'set_fill',
                'target' => $this->resolveTargetFromContext($allowedTargets, 'title-main'),
                'value' => $this->normalizeColorValue(Arr::get($palette, 'text')),
            ];
        }

        if (filled($borderStyle)) {
            $actions[] = [
                'type' => 'set_stroke_width',
                'target' => 'board-background',
                'value' => str_contains(Str::lower((string) $borderStyle), 'double') ? 8 : 4,
            ];
        }

        if (filled($title)) {
            $actions[] = [
                'type' => 'update_text',
                'target' => $this->resolveTargetFromContext($allowedTargets, 'title-main'),
                'text' => $this->normalizeOptionalString($title),
                'style' => [
                    'fontSize' => 56,
                    'fontWeight' => '700',
                    'align' => 'center',
                ],
            ];
        }

        if (filled($subtitle)) {
            $actions[] = [
                'type' => 'update_text',
                'target' => $this->resolveTargetFromContext($allowedTargets, 'title-sub'),
                'text' => $this->normalizeOptionalString($subtitle),
                'style' => [
                    'fontSize' => 24,
                    'fontWeight' => '500',
                    'align' => 'center',
                ],
            ];
        }

        if (filled($organizationName)) {
            $actions[] = [
                'type' => 'update_text',
                'target' => $this->resolveTargetFromContext($allowedTargets, 'title-organization'),
                'text' => $this->normalizeOptionalString($organizationName),
                'style' => [
                    'fontSize' => 26,
                    'fontWeight' => '600',
                    'align' => 'center',
                ],
            ];
        }

        if ($entries !== []) {
            $columnCount = max(1, (int) ($columns ?? 1));
            $chunkSize = max(1, (int) ceil(count($entries) / $columnCount));

            foreach (array_chunk($entries, $chunkSize) as $index => $chunk) {
                $actions[] = [
                    'type' => 'append_board_entries',
                    'target' => $this->buildColumnTarget($allowedTargets, $index + 1),
                    'column' => $index + 1,
                    'value' => [
                        'entries' => array_values($chunk),
                        'column' => $index + 1,
                    ],
                ];
            }
        }

        if (filled(Arr::get($logo, 'placeholder')) && filter_var(Arr::get($logo, 'placeholder'), FILTER_VALIDATE_BOOL)) {
            $actions[] = [
                'type' => 'add_shape',
                'target' => $this->resolveTargetFromContext($allowedTargets, 'printed-logo'),
                'shape_type' => 'rect',
                'fill' => '#F2F2F2',
                'stroke' => '#A3A3A3',
                'stroke_width' => 2,
                'radius' => 8,
                'width' => 220,
                'height' => 120,
                'opacity' => 100,
            ];
        }

        return array_values(array_filter($actions, static fn (mixed $value): bool => is_array($value)));
    }

    protected function normalizeProfileValue(mixed $value, array $allowed): ?string
    {
        $candidate = $this->extractScalarString($value, ['value', 'key', 'name', 'profile', 'board_profile', 'board_style_key', 'style', 'shape', 'top_style']);

        if ($candidate === '') {
            return null;
        }

        $canonical = BoardProfileNormalizer::normalize($candidate) ?? $candidate;

        return in_array($canonical, $allowed, true) ? $canonical : null;
    }

    /**
     * @param  array<string, mixed>  $context
     */
    protected function resolveCanonicalSizeKey(mixed $value, array $context): string
    {
        $allowed = array_values(array_filter(
            Arr::get($context, 'allowed_values.sizes', []),
            static fn (mixed $entry): bool => is_string($entry) && trim($entry) !== '',
        ));
        $candidate = $this->extractScalarString($value, ['size_key', 'board_size', 'value', 'key', 'name']);

        if ($candidate !== '' && in_array($candidate, $allowed, true)) {
            return $candidate;
        }

        $current = $this->extractScalarString(Arr::get($context, 'current_state.size_key'), ['size_key', 'board_size', 'value', 'key', 'name']);
        if ($current !== '') {
            return $current;
        }

        if (in_array('1200x1200', $allowed, true)) {
            return '1200x1200';
        }

        return $allowed[0] ?? '';
    }

    protected function normalizeColorValue(mixed $value): string
    {
        $color = $this->extractScalarString($value, ['value', 'color', 'hex']);

        if ($color === '') {
            return '#000000';
        }

        if (preg_match('/^#?[0-9a-f]{6}$/i', $color) !== 1) {
            return '#000000';
        }

        return str_starts_with($color, '#') ? $color : '#'.$color;
    }

    protected function normalizeOptionalColorValue(mixed $value): ?string
    {
        $color = $this->extractScalarString($value, ['value', 'color', 'hex']);

        if ($color === '' || preg_match('/^#?[0-9a-f]{6}$/i', $color) !== 1) {
            return null;
        }

        return str_starts_with($color, '#') ? $color : '#'.$color;
    }

    protected function normalizeYearValues(mixed $value): array
    {
        if (is_array($value)) {
            $years = [];

            foreach ($value as $item) {
                foreach ($this->normalizeYearValues($item) as $normalizedYear) {
                    $years[] = $normalizedYear;
                }
            }

            $years = array_values(array_unique($years));
            sort($years);

            return $years;
        }

        $year = $this->extractScalarString($value, ['year', 'years', 'value']);

        if ($year === '') {
            return [];
        }

        if (preg_match('/^\d{4}$/', $year) === 1) {
            return [$year];
        }

        $normalized = preg_replace(
            '/[\x{2013}\x{2014}]/u',
            '-',
            Str::of($year)->lower()->squish()->value(),
        ) ?: '';
        $patterns = [
            '/^(?:from|between)?\s*(19\d{2}|20\d{2})\s*(?:to|through|till|until|and|-)\s*(19\d{2}|20\d{2})$/i',
        ];

        foreach ($patterns as $pattern) {
            if (preg_match($pattern, $normalized, $matches) !== 1) {
                continue;
            }

            $start = (int) $matches[1];
            $end = (int) $matches[2];

            if ($start > $end || ($end - $start + 1) > 16) {
                return [];
            }

            return array_map(
                static fn (int $item): string => (string) $item,
                range($start, $end),
            );
        }

        return [];
    }

    protected function resolveTargetFromContext(array $allowedTargets, string $preferred): string
    {
        $resolved = $this->normalizeTarget($preferred, $allowedTargets);

        return $resolved ?? $preferred;
    }

    protected function buildColumnTarget(array $allowedTargets, int $columnNumber): string
    {
        $target = "names-column-{$columnNumber}";

        return $this->normalizeTarget($target, $allowedTargets) ?? $target;
    }

    /**
     * @param  array<int, string>  $preferredKeys
     */
    protected function extractScalarString(mixed $value, array $preferredKeys = ['value', 'key', 'name', 'id']): string
    {
        if (is_string($value)) {
            return trim($value);
        }

        if (is_int($value) || is_float($value)) {
            return trim((string) $value);
        }

        if (is_array($value)) {
            foreach ($preferredKeys as $key) {
                if (! array_key_exists($key, $value)) {
                    continue;
                }

                $candidate = $value[$key];

                if (is_string($candidate)) {
                    return trim($candidate);
                }

                if (is_int($candidate) || is_float($candidate)) {
                    return trim((string) $candidate);
                }
            }
        }

        return '';
    }

    /**
     * @param  array<string, mixed>  $fields
     */
    protected function logRejectedAction(?string $type, string $reason, mixed $action, array $fields = []): void
    {
        $actionKeys = is_array($action) ? array_values(array_keys($action)) : [];
        $fieldTypes = [];

        foreach ($fields as $field => $value) {
            $fieldTypes[$field] = $this->describeValueType($value);
        }

        Log::warning('Template AI action rejected during normalization.', [
            'type' => $type ?: 'unknown',
            'reason' => $reason,
            'action_keys' => $actionKeys,
            'field_types' => $fieldTypes,
        ]);
    }

    protected function describeValueType(mixed $value): string
    {
        if (is_array($value)) {
            return 'array';
        }

        if (is_object($value)) {
            return 'object';
        }

        if ($value === null) {
            return 'null';
        }

        return gettype($value);
    }
}
