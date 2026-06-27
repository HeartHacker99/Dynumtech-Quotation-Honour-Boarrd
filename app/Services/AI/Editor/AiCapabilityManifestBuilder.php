<?php

namespace App\Services\AI\Editor;

use Illuminate\Support\Arr;

class AiCapabilityManifestBuilder
{
    public function __construct(
        protected AiCapabilityRegistry $registry,
    ) {}

    /**
     * @param  array<string, mixed>  $context
     * @return array<string, mixed>
     */
    public function build(array $context): array
    {
        $currentState = is_array(Arr::get($context, 'current_state')) ? Arr::get($context, 'current_state') : [];
        $allowedValues = is_array(Arr::get($context, 'allowed_values')) ? Arr::get($context, 'allowed_values') : [];
        $textObjects = array_values(array_filter(Arr::get($currentState, 'text_objects', []), static fn (mixed $object): bool => is_array($object)));
        $shapeObjects = array_values(array_filter(Arr::get($currentState, 'shape_objects', []), static fn (mixed $object): bool => is_array($object)));
        $semanticObjects = array_values(array_filter(Arr::get($currentState, 'semantic_objects', []), static fn (mixed $object): bool => is_array($object)));

        return [
            'contract_version' => UniversalAiPlanContract::version(),
            'supported_modes' => [
                'create_board',
                'modify_existing_board',
                'update_text',
                'update_entries',
                'add_object',
                'add_text',
                'add_line',
                'add_shape',
                'remove_object',
                'remove_text',
                'style_change',
                'update_content',
                'create_new_board',
                'replace_board',
                'delete_objects',
                'layout_change',
                'template_change',
                'finish_change',
                'size_change',
                'answer_question',
                'needs_clarification',
                'unsupported',
            ],
            'clarification_modes' => TemplateAiActionSchema::clarificationModes(),
            'supported_target_selectors' => [
                'all_text',
                'selected_object',
                'by_text',
                'by_role',
                'by_column',
                'by_row',
                'by_year',
                'by_object_name',
                'board_background',
                'footer',
                'title',
                'headings',
                'winner_names',
                'winner_years',
                'logo',
                'logo_placeholder',
                'background',
                'selected_shape',
                'all_names',
                'first_column',
                'second_column',
                'third_column',
            ],
            'selector_aliases' => [
                'title-main' => ['title-main', 'header', 'title', 'main title'],
                'title-sub' => ['title-sub', 'subtitle', 'subheader'],
                'title-organization' => ['title-organization', 'organization', 'organisation', 'org', 'school name'],
                'footer' => ['footer', 'footer-copy', 'bottom text'],
                'content' => ['content', 'body', 'maincontent', 'all names'],
                'board-background' => ['board-background', 'background', 'board background'],
                'board-border' => ['board-border', 'border'],
                'logo-placeholder' => ['logo', 'logo placeholder', 'printed logo'],
                'winner-names' => ['winner-names', 'winner_names', 'names', 'names column'],
                'winner-years' => ['winner-years', 'winner_years', 'years', 'years column'],
            ],
            'supported_action_types' => $this->registry->actionTypes(),
            'capabilities' => $this->registry->all(),
            'board_metadata' => [
                'mode' => Arr::get($currentState, 'mode'),
                'board_type_key' => Arr::get($currentState, 'board_type_key'),
                'board_style_key' => Arr::get($currentState, 'board_style_key'),
                'finish_key' => Arr::get($currentState, 'finish_key'),
                'size_key' => Arr::get($currentState, 'size_key'),
                'template_id' => Arr::get($context, 'template_id'),
                'delivery_option_id' => Arr::get($currentState, 'delivery_option_id'),
                'has_logo' => (bool) Arr::get($currentState, 'has_logo', false),
            ],
            'available_board_types' => array_values(array_filter(Arr::get($allowedValues, 'board_types', []), 'is_string')),
            'available_board_styles' => array_values(array_filter(Arr::get($allowedValues, 'styles', []), 'is_string')),
            'available_finishes' => array_values(array_filter(Arr::get($allowedValues, 'finishes', []), 'is_string')),
            'available_sizes' => array_values(array_filter(Arr::get($allowedValues, 'sizes', []), 'is_string')),
            'available_targets' => array_values(array_filter(Arr::get($allowedValues, 'targets', []), 'is_string')),
            'reserved_targets' => TemplateAiActionSchema::reservedTextTargets(),
            'current_object_summaries' => $this->buildObjectSummaries($textObjects, $shapeObjects, $semanticObjects),
            'current_object_names' => $this->collectDistinctStrings($textObjects, $semanticObjects, ['name', 'target', 'aiTarget']),
            'current_object_roles' => $this->collectDistinctStrings($textObjects, $semanticObjects, ['editor_role', 'editorRole', 'aiRole', 'semanticType', 'role']),
            'current_text_content' => $this->collectTextContent($textObjects, $semanticObjects),
            'destructive_operation_rules' => [
                'Delete or replace whole-board operations require confirmation.',
                'Delete multiple objects requires confirmation.',
                'Unresolved update/style/delete targets must not create new objects.',
                'Only add_text, add_object, and create_board actions may create new objects.',
            ],
            'clarification_rules' => [
                'Only return needs_clarification for genuine ambiguity that cannot be safely defaulted.',
                'Provider or schema failure must be repaired or converted into a deterministic fallback, not a clarification request.',
                'Do not mutate the canvas in needs_clarification mode.',
            ],
            'board_spec_schema' => [
                'purpose' => 'school principals | house captains | sports winners | volunteers | custom',
                'title' => 'string',
                'organization_name' => 'string|null',
                'board_type_key' => 'string|null',
                'board_style_key' => 'string|null',
                'finish_key' => 'string|null',
                'size_key' => 'string|null',
                'sections' => [],
                'columns' => [],
                'entries' => [],
                'style' => [],
                'layout' => [],
            ],
        ];
    }

    /**
     * @param  array<int, array<string, mixed>>  $textObjects
     * @param  array<int, array<string, mixed>>  $shapeObjects
     * @param  array<int, array<string, mixed>>  $semanticObjects
     * @return array<int, array<string, mixed>>
     */
    protected function buildObjectSummaries(array $textObjects, array $shapeObjects, array $semanticObjects): array
    {
        $summaries = [];

        foreach (array_merge($textObjects, $shapeObjects, $semanticObjects) as $object) {
            $target = (string) Arr::get($object, 'target', Arr::get($object, 'aiTarget', Arr::get($object, 'name', '')));

            if ($target === '') {
                continue;
            }

            $summaries[] = array_filter([
                'target' => $target,
                'name' => Arr::get($object, 'name'),
                'role' => Arr::get($object, 'editor_role', Arr::get($object, 'editorRole', Arr::get($object, 'aiRole', Arr::get($object, 'semanticType')))),
                'text' => Arr::get($object, 'text'),
                'column_index' => Arr::get($object, 'columnIndex', Arr::get($object, 'column_index')),
                'row_index' => Arr::get($object, 'rowIndex', Arr::get($object, 'row_index')),
                'year' => Arr::get($object, 'year'),
                'ai_target' => Arr::get($object, 'aiTarget'),
            ], static fn (mixed $value): bool => $value !== null && $value !== '');
        }

        return array_values($summaries);
    }

    /**
     * @param  array<int, array<string, mixed>>  $textObjects
     * @param  array<int, array<string, mixed>>  $semanticObjects
     * @param  array<int, string>  $keys
     * @return array<int, string>
     */
    protected function collectDistinctStrings(array $textObjects, array $semanticObjects, array $keys): array
    {
        $values = [];

        foreach (array_merge($textObjects, $semanticObjects) as $object) {
            foreach ($keys as $key) {
                $value = Arr::get($object, $key);

                if (is_string($value) && trim($value) !== '') {
                    $values[] = trim($value);
                }
            }
        }

        return array_values(array_unique($values));
    }

    /**
     * @param  array<int, array<string, mixed>>  $textObjects
     * @param  array<int, array<string, mixed>>  $semanticObjects
     * @return array<int, string>
     */
    protected function collectTextContent(array $textObjects, array $semanticObjects): array
    {
        $values = [];

        foreach (array_merge($textObjects, $semanticObjects) as $object) {
            $text = Arr::get($object, 'text');

            if (is_string($text) && trim($text) !== '') {
                $values[] = trim($text);
            }
        }

        return array_values(array_unique($values));
    }
}
