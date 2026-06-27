<?php

namespace Tests\Unit\AI;

use App\Services\AI\Editor\AiPlanValidator;
use App\Services\AI\Editor\TargetSelectorResolver;
use Tests\TestCase;

class AiPlanValidatorTest extends TestCase
{
    public function test_it_coerces_a_column_scoped_style_response_to_a_column_selector(): void
    {
        $validator = new AiPlanValidator(new TargetSelectorResolver());

        $coerced = $validator->coerceTargetlessStyleResponse([
            'response_type' => 'action_plan',
            'actions' => [
                ['type' => 'set_fill', 'value' => '#2563EB'],
            ],
        ], [
            'current_state' => [
                'text_objects' => [
                    ['target' => 'column-heading-1', 'text' => '2005-2011', 'columnIndex' => 1],
                    ['target' => 'years-column-1', 'text' => '2005', 'columnIndex' => 1],
                    ['target' => 'names-column-1', 'text' => 'Winner Name', 'columnIndex' => 1],
                    ['target' => 'column-heading-2', 'text' => '2012-2018', 'columnIndex' => 2],
                ],
            ],
        ], 'change column 1 colour to blue');

        $this->assertNotNull($coerced);
        $this->assertSame('selector_action_list', $coerced['response_type']);
        $this->assertSame('by_column', $coerced['target_selectors'][0]['selector_type']);
        $this->assertSame(1, $coerced['target_selectors'][0]['column_index']);
    }

    public function test_it_coerces_an_exact_visible_text_style_response_to_a_text_selector(): void
    {
        $validator = new AiPlanValidator(new TargetSelectorResolver());

        $coerced = $validator->coerceTargetlessStyleResponse([
            'response_type' => 'action_plan',
            'actions' => [
                ['type' => 'set_fill', 'value' => '#D4AF37'],
            ],
        ], [
            'current_state' => [
                'text_objects' => [
                    ['target' => 'title-main', 'text' => 'Straight Top Honour Board'],
                    ['target' => 'title-sub', 'text' => 'Celebrating achievement'],
                ],
            ],
        ], 'change Straight Top Honour Board text colour to gold');

        $this->assertNotNull($coerced);
        $this->assertSame('selector_action_list', $coerced['response_type']);
        $this->assertSame('by_text', $coerced['target_selectors'][0]['selector_type']);
        $this->assertSame('straight top honour board', strtolower((string) $coerced['target_selectors'][0]['match']));
        $this->assertSame('exact', $coerced['target_selectors'][0]['match_mode']);
    }

    public function test_it_refuses_to_broaden_an_ambiguous_style_request(): void
    {
        $validator = new AiPlanValidator(new TargetSelectorResolver());

        $coerced = $validator->coerceTargetlessStyleResponse([
            'response_type' => 'action_plan',
            'actions' => [
                ['type' => 'set_fill', 'value' => '#2563EB'],
            ],
        ], [
            'current_state' => [
                'text_objects' => [
                    ['target' => 'title-main', 'text' => 'Straight Top Honour Board'],
                    ['target' => 'title-sub', 'text' => 'Celebrating achievement'],
                ],
            ],
        ], 'change the text colour');

        $this->assertNull($coerced);
    }
}
