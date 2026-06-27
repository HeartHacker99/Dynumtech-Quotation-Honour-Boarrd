<?php

namespace Tests\Unit\AI;

use App\Services\AI\Support\TemplateAiPromptBuilder;
use Tests\TestCase;

class TemplateAiPromptBuilderTest extends TestCase
{
    public function test_prompt_builder_includes_the_capability_manifest_and_v2_response_contract(): void
    {
        $prompt = app(TemplateAiPromptBuilder::class)->build([
            'current_state' => [
                'size_key' => '1200x1200',
                'board_type_key' => 'traditional-wooden',
                'board_style_key' => 'hill-top',
                'finish_key' => 'jacobean-dark-oak',
                'selected_object' => [
                    'aiTarget' => 'title-main',
                    'name' => 'title-main',
                    'editorRole' => 'title-main',
                    'text' => 'Straight Top Honour Board',
                ],
                'text_objects' => [
                    [
                        'target' => 'title-main',
                        'name' => 'title-main',
                        'editor_role' => 'title-main',
                        'text' => 'Straight Top Honour Board',
                    ],
                    [
                        'target' => 'footer-copy',
                        'name' => 'footer-copy',
                        'editor_role' => 'footer',
                        'text' => 'Presented by the school',
                    ],
                ],
                'semantic_objects' => [
                    [
                        'aiTarget' => 'title-main',
                        'name' => 'title-main',
                        'aiRole' => 'title-main',
                        'text' => 'Straight Top Honour Board',
                    ],
                    [
                        'aiTarget' => 'footer-copy',
                        'name' => 'footer-copy',
                        'aiRole' => 'footer',
                        'text' => 'Presented by the school',
                    ],
                ],
            ],
            'allowed_values' => [
                'board_types' => ['traditional-wooden'],
                'styles' => ['hill-top'],
                'finishes' => ['jacobean-dark-oak'],
                'sizes' => ['900x1200', '1200x1200'],
                'delivery_options' => [],
                'targets' => ['title-main', 'footer-copy'],
            ],
        ], 'change all the text colour to red');

        $this->assertStringContainsString('You are controlling a Fabric.js honour board editor.', $prompt);
        $this->assertStringContainsString('You must return JSON only.', $prompt);
        $this->assertStringContainsString('action_plan', $prompt);
        $this->assertStringContainsString('full_canvas_json', $prompt);
        $this->assertStringContainsString('chat_answer', $prompt);
        $this->assertStringContainsString('needs_clarification', $prompt);
        $this->assertStringContainsString('current editor snapshot', strtolower($prompt));
        $this->assertStringContainsString('available editor capabilities', strtolower($prompt));
        $this->assertStringContainsString('supported output contract examples', strtolower($prompt));
        $this->assertStringContainsString('"response_type":"action_plan"', str_replace(' ', '', $prompt));
        $this->assertStringContainsString('"type":"update_text"', str_replace(' ', '', $prompt));
    }

    public function test_prompt_builder_describes_selectors_and_confirmation_rules(): void
    {
        $prompt = app(TemplateAiPromptBuilder::class)->build([
            'current_state' => [
                'size_key' => '1200x1200',
                'text_objects' => [],
                'shape_objects' => [],
            ],
            'allowed_values' => [
                'board_types' => ['traditional-wooden', 'glass'],
                'styles' => ['hill-top', 'premium-glass'],
                'finishes' => ['jacobean-dark-oak'],
                'sizes' => ['1200x1200'],
                'delivery_options' => [],
                'targets' => [],
            ],
        ], 'delete row 3');

        $this->assertStringContainsString('current editor snapshot', strtolower($prompt));
        $this->assertStringContainsString('supported output contract examples', strtolower($prompt));
        $this->assertStringContainsString('action_plan', $prompt);
        $this->assertStringContainsString('full_canvas_json', $prompt);
        $this->assertStringContainsString('delete row 3', strtolower($prompt));
    }

    public function test_prompt_builder_explicitly_maps_simple_text_color_requests_to_action_plan_operations(): void
    {
        $prompt = app(TemplateAiPromptBuilder::class)->build([
            'current_state' => [
                'text_objects' => [
                    [
                        'target' => 'title-main',
                        'text' => 'Straight Top Honour Board',
                    ],
                ],
            ],
            'allowed_values' => [
                'targets' => ['title-main'],
            ],
        ], 'change all the text colour to red');

        $this->assertStringContainsString('change all the text colour to red', strtolower($prompt));
        $this->assertStringContainsString('action_plan', $prompt);
        $this->assertStringContainsString('"response_type":"action_plan"', str_replace(' ', '', $prompt));
        $this->assertStringContainsString('"type":"update_text"', str_replace(' ', '', $prompt));
        $this->assertStringContainsString('do not return prose outside json.', strtolower($prompt));
    }
}
