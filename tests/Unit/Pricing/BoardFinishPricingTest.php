<?php

namespace Tests\Unit\Pricing;

use App\Support\Pricing\BoardFinishPricing;
use Tests\TestCase;

class BoardFinishPricingTest extends TestCase
{
    public function test_it_exposes_the_supported_board_finish_options(): void
    {
        $pricing = new BoardFinishPricing();

        $definitions = $pricing->definitions();

        $this->assertArrayHasKey('clear', $definitions);
        $this->assertArrayHasKey('frosted-green-edge', $definitions);
        $this->assertArrayHasKey('light-oak', $definitions);
        $this->assertArrayHasKey('mid-oak', $definitions);
        $this->assertArrayHasKey('dark-oak', $definitions);

        $this->assertSame('Clear', $definitions['clear']['label']);
        $this->assertTrue($definitions['clear']['included']);
        $this->assertSame('Frosted / Green Edge', $definitions['frosted-green-edge']['label']);
        $this->assertTrue($definitions['frosted-green-edge']['included']);
        $this->assertSame('Light Oak', $definitions['light-oak']['label']);
        $this->assertTrue($definitions['light-oak']['included']);
        $this->assertSame('midOakFinish', $definitions['mid-oak']['editor_key']);
        $this->assertSame('darkOakFinish', $definitions['dark-oak']['editor_key']);
        $this->assertSame('Dark Oak finish', $definitions['dark-oak']['label']);
    }

    public function test_it_normalizes_paid_finish_selection_to_one_active_upgrade(): void
    {
        $pricing = new BoardFinishPricing();

        $state = $pricing->normalizeSelection('red oak', [
            'midOakFinish' => true,
            'darkOakFinish' => true,
        ]);

        $this->assertSame('dark-oak', $state['finish_key']);
        $this->assertSame(['darkOakFinish' => true], $state['extras']);
    }

    public function test_light_oak_clears_paid_finish_extras(): void
    {
        $pricing = new BoardFinishPricing();

        $state = $pricing->normalizeSelection('light-oak', [
            'darkOakFinish' => true,
            'midOakFinish' => true,
        ]);

        $this->assertSame('light-oak', $state['finish_key']);
        $this->assertSame([], $state['extras']);
        $this->assertSame(0.0, $state['extra_total']);
    }

    public function test_clear_and_frosted_green_edge_are_preserved_as_valid_finishes(): void
    {
        $pricing = new BoardFinishPricing();

        $clear = $pricing->normalizeSelection('clear');
        $frosted = $pricing->normalizeSelection('frosted-green-edge');

        $this->assertSame('clear', $clear['finish_key']);
        $this->assertSame([], $clear['extras']);
        $this->assertSame(0.0, $clear['extra_total']);
        $this->assertSame('frosted-green-edge', $frosted['finish_key']);
        $this->assertSame([], $frosted['extras']);
        $this->assertSame(0.0, $frosted['extra_total']);
    }

    public function test_it_charges_only_the_selected_paid_finish_once(): void
    {
        $pricing = new BoardFinishPricing();

        $state = $pricing->normalizeSelection('jacobean', [
            'midOakFinish' => true,
            'darkOakFinish' => true,
        ], [
            'midOakFinish' => 72.50,
            'darkOakFinish' => 118.50,
        ]);

        $this->assertSame('dark-oak', $state['finish_key']);
        $this->assertSame(['darkOakFinish' => true], $state['extras']);
        $this->assertSame(118.50, $state['extra_total']);
    }
}
