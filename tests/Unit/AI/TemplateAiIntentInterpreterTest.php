<?php

namespace Tests\Unit\AI;

use App\Services\AI\Editor\TemplateAiIntentInterpreter;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class TemplateAiIntentInterpreterTest extends TestCase
{
    private TemplateAiIntentInterpreter $interpreter;

    protected function setUp(): void
    {
        parent::setUp();

        $this->interpreter = new TemplateAiIntentInterpreter();
    }

    #[DataProvider('boardProfileCases')]
    public function test_it_maps_board_profile_prompts_to_the_expected_profile_key(string $prompt, string $expectedProfile): void
    {
        $intent = $this->interpreter->interpret($prompt, [
            'current_state' => [
                'object_index_summary' => [
                    'total_objects' => 4,
                ],
            ],
            'allowed_values' => [
                'styles' => ['straight-top', 'gable-top', 'hill-top'],
                'finishes' => ['light-oak', 'mid-oak', 'dark-oak'],
            ],
        ]);

        $this->assertNotEmpty($intent['actions']);
        $this->assertSame('set_board_profile', $intent['actions'][0]['type']);
        $this->assertSame($expectedProfile, $intent['actions'][0]['value']);
    }

    #[DataProvider('boardFillCases')]
    public function test_it_maps_background_fill_prompts_to_board_background_fill_actions(
        string $prompt,
        string $expectedFillMode,
        string $expectedColor,
        ?string $expectedPatternPreset = null,
    ): void {
        $intent = $this->interpreter->interpret($prompt, [
            'allowed_values' => [
                'styles' => ['straight-top', 'gable-top', 'hill-top'],
                'finishes' => ['light-oak', 'mid-oak', 'dark-oak'],
            ],
            'current_state' => [],
        ]);

        $this->assertNotEmpty($intent['actions']);
        $this->assertSame('set_fill', $intent['actions'][0]['type']);
        $this->assertSame('board-background', $intent['actions'][0]['target']);
        $this->assertSame($expectedFillMode, $intent['actions'][0]['fill_mode']);
        $this->assertSame($expectedColor, $intent['actions'][0]['value']);

        if ($expectedPatternPreset !== null) {
            $this->assertSame($expectedPatternPreset, $intent['actions'][0]['pattern_preset']);
        }
    }

    public static function boardProfileCases(): array
    {
        return [
            'gable top' => ['Make this a gable top board.', 'gable-top'],
            'gable board' => ['Show same content on gable board.', 'gable-top'],
            'hill top' => ['Make this a hill top board.', 'hill-top'],
            'hill shape board' => ['Show this on hill top shape board.', 'hill-top'],
            'straight top' => ['change the shape to streight top and keep the text.', 'straight-top'],
            'flat top' => ['Make the top flat and preserve everything else.', 'straight-top'],
            'straighttop' => ['Use a straighttop board shape.', 'straight-top'],
        ];
    }

    public static function boardFillCases(): array
    {
        return [
            'light oak pattern' => ['Change background to light oak.', 'pattern', '#D8B07F', 'light-oak'],
            'dark oak pattern' => ['Change background to dark oak.', 'pattern', '#6C4529', 'dark-oak'],
            'blue gradient' => ['Make the background a blue gradient.', 'gradient', '#2563EB'],
            'cream solid' => ['Change background to a solid cream color.', 'solid', '#F5E6C8'],
        ];
    }

    #[DataProvider('dividerCases')]
    public function test_it_maps_divider_prompts_to_divider_line_actions(
        string $prompt,
        string $expectedOrientation,
        int $expectedCount,
        string $expectedMode,
    ): void {
        $intent = $this->interpreter->interpret($prompt, [
            'current_state' => [
                'object_index_summary' => [
                    'column_count' => 3,
                ],
            ],
            'allowed_values' => [
                'targets' => ['content', 'title-main'],
            ],
        ]);

        $this->assertNotEmpty($intent['actions']);
        $this->assertSame('add_dividing_line', $intent['actions'][0]['type']);
        $this->assertSame($expectedOrientation, $intent['actions'][0]['orientation']);
        $this->assertSame($expectedCount, $intent['actions'][0]['count']);
        $this->assertSame($expectedMode, $intent['actions'][0]['placement']['mode'] ?? null);
    }

    public static function dividerCases(): array
    {
        return [
            'generic divider' => ['Please add a dividing line.', 'vertical', 1, 'auto'],
            'horizontal under heading' => ['Add a horizontal line under the heading.', 'horizontal', 1, 'under_heading'],
            'between columns' => ['Add a vertical line between column one and column two.', 'vertical', 1, 'between_columns'],
            'counted divider' => ['Add two divider lines.', 'vertical', 2, 'auto'],
            'between rows' => ['Add a separator between these rows.', 'horizontal', 1, 'between_rows'],
        ];
    }

    public function test_it_treats_add_title_prompts_as_title_updates_when_a_title_is_requested(): void
    {
        $intent = $this->interpreter->interpret('Please add Championship Board to title of board', [
            'allowed_values' => [
                'targets' => ['content', 'title-main'],
            ],
            'current_state' => [
                'text_objects' => [
                    ['target' => 'title-main', 'text' => 'Honour Board'],
                ],
            ],
        ]);

        $this->assertNotEmpty($intent['actions']);
        $this->assertSame('update_text', $intent['actions'][0]['type']);
        $this->assertSame('title-main', $intent['actions'][0]['target']);
        $this->assertSame('Championship Board', $intent['actions'][0]['text']);
    }

    public function test_it_resolves_column_one_colour_prompts_to_the_column_one_text_targets_only(): void
    {
        $intent = $this->interpreter->interpret('change column 1 colour to blue', [
            'allowed_values' => [
                'targets' => [
                    'column-heading-1',
                    'years-column-1',
                    'names-column-1',
                    'column-heading-2',
                ],
            ],
            'current_state' => [
                'text_objects' => [
                    ['target' => 'column-heading-1', 'text' => '2005-2011', 'columnIndex' => 1],
                    ['target' => 'years-column-1', 'text' => '2005', 'columnIndex' => 1],
                    ['target' => 'names-column-1', 'text' => 'Winner Name', 'columnIndex' => 1],
                    ['target' => 'column-heading-2', 'text' => '2012-2018', 'columnIndex' => 2],
                ],
                'semantic_objects' => [],
            ],
        ]);

        $this->assertNotEmpty($intent['actions']);
        $this->assertSame('Changed Column 1 text to blue.', $intent['summary']);
        $this->assertSame([
            'column-heading-1',
            'years-column-1',
            'names-column-1',
        ], array_values(array_map(
            static fn (array $action): string => (string) $action['target'],
            $intent['actions'],
        )));
    }

    public function test_it_resolves_exact_visible_text_colour_prompts_to_the_unique_text_target(): void
    {
        $intent = $this->interpreter->interpret('change Straight Top Honour Board text colour to gold', [
            'allowed_values' => [
                'targets' => ['title-main', 'title-sub'],
            ],
            'current_state' => [
                'text_objects' => [
                    ['target' => 'title-main', 'text' => 'Straight Top Honour Board'],
                    ['target' => 'title-sub', 'text' => 'Celebrating achievement'],
                ],
                'semantic_objects' => [
                    ['aiTarget' => 'title-main', 'text' => 'Straight Top Honour Board', 'editorRole' => 'board-title'],
                ],
            ],
        ]);

        $this->assertNotEmpty($intent['actions']);
        $this->assertSame('Changed \'Straight Top Honour Board\' text to gold.', $intent['summary']);
        $this->assertSame('title-main', $intent['actions'][0]['target']);
        $this->assertSame('#D4AF37', $intent['actions'][0]['value']);
    }
}
