<?php

namespace App\Services\AI\Support;

use App\Services\AI\Editor\AiCapabilityManifestBuilder;
use Illuminate\Support\Arr;

class TemplateAiPromptBuilder
{
    public function __construct(
        protected AiCapabilityManifestBuilder $manifestBuilder,
    ) {}

    /**
     * @param  array<string, mixed>  $context
     * @param  array<int, string>  $validationErrors
     */
    public function build(array $context, string $userPrompt, array $validationErrors = []): string
    {
        $manifest = $this->manifestBuilder->build($context);
        $currentState = is_array(Arr::get($context, 'current_state')) ? Arr::get($context, 'current_state') : [];

        return implode("\n\n", [
            'You are controlling a Fabric.js honour board editor.',
            'This app only edits honour boards. Generic words like board, design, layout, template, text, line, column, winner, year, name, header, footer, logo, background, finish, and shape always refer to the honour-board editor unless clearly impossible.',
            'The user may ask anything related to the board.',
            'You must return JSON only.',
            'You must return exactly one of: action_plan, full_canvas_json, needs_clarification, chat_answer.',
            'For simple object edits, return action_plan with valid actions from the registry.',
            'For complete new boards or major redesigns, return full_canvas_json.',
            'For unclear requests, return needs_clarification only when the action cannot be safely applied.',
            'For questions, return chat_answer.',
            'Do not return prose outside JSON.',
            'Do not return empty actions for board edit requests.',
            'If the user asks to edit the board, your response must contain either executable actions, a canvas_json object, or needs_clarification.',
            'Use only supported actions from the capability registry. Do not invent unsupported JSON patch operations.',
            'For provider failures or missing content on create-board requests, use placeholders/defaults instead of asking for clarification.',
            'Prefer existing templates, seeded board patterns, and the loaded design before generating from scratch.',
            'For prompts that require a totally new board, a full redesign, or a major canvas replacement, use full_canvas_json.',
            'For existing-board edits, return action_plan and target the current snapshot.',
            'If the user asks for something the editor can do manually, convert it into a safe action_plan.',
            'Board profile changes are existing-board edits. A request like "Change only the existing board shape from hill top to straight top. Preserve all text and the clear finish." should return a single set_board_profile action with value straight-top, not a full replacement.',
            'Recognize board profile aliases and common misspellings such as straight top, straight-top, straighttop, flat top, gable top, hill top, and streight top.',
            'Divider requests include dividing line, divider, separator, rule, horizontal line, vertical line, column divider, row divider, line between columns, line between rows, under the heading, after a section, or add a line. Use add_dividing_line with orientation, count, and placement when possible.',
            'Default divider count is 1. Cap divider count at 10. If placement is ambiguous, use placement.mode = auto and keep the editor safe.',
            'Do not ask for clarification because the provider output was invalid; repair or fall back instead.',
            'Current editor snapshot:',
            json_encode($currentState, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES),
            'Available editor capabilities:',
            json_encode($manifest, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES),
            'Supported output contract examples:',
            json_encode([
                'action_plan' => [
                    'contract_version' => 2,
                    'mode' => 'update_content',
                    'response_type' => 'action_plan',
                    'summary' => 'Updated the board.',
                    'actions' => [
                        [
                            'type' => 'update_text',
                            'target' => 'title-main',
                            'text' => 'Academic Excellence',
                        ],
                    ],
                ],
                'full_canvas_json' => [
                    'contract_version' => 2,
                    'response_type' => 'full_canvas_json',
                    'summary' => 'Created a new board.',
                    'canvas_json' => [
                        'version' => '5.5.0',
                        'objects' => [],
                    ],
                ],
                'needs_clarification' => [
                    'contract_version' => 2,
                    'response_type' => 'needs_clarification',
                    'message' => 'I need one more detail before changing the board.',
                    'clarifying_questions' => [
                        'Should I generate dummy winner names?',
                    ],
                ],
                'chat_answer' => [
                    'contract_version' => 2,
                    'response_type' => 'chat_answer',
                    'message' => 'A 1200x1200 board usually works well for around 100 names.',
                ],
            ], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES),
            'Available target selector examples:',
            json_encode($manifest['supported_target_selectors'] ?? [], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES),
            'Previous validation errors:',
            json_encode(array_values($validationErrors), JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES),
            'User prompt:',
            $userPrompt,
        ]);
    }
}
