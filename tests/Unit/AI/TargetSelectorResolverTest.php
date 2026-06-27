<?php

namespace Tests\Unit\AI;

use App\Services\AI\Editor\TargetSelectorResolver;
use Tests\TestCase;

class TargetSelectorResolverTest extends TestCase
{
    public function test_all_text_selector_only_returns_real_text_objects(): void
    {
        $resolver = new TargetSelectorResolver();

        $result = $resolver->resolve([
            ['selector_type' => 'all_text'],
        ], [
            'current_state' => [
                'text_objects' => [
                    ['target' => 'title-main', 'type' => 'textbox', 'text' => 'Academic Excellence'],
                    ['target' => 'footer-copy', 'type' => 'i-text', 'text' => 'Presented by the school'],
                ],
                'shape_objects' => [
                    ['target' => 'board-background', 'type' => 'path', 'editor_role' => 'board-background'],
                    ['target' => 'column-divider-1', 'type' => 'line', 'editor_role' => 'divider'],
                ],
                'semantic_objects' => [
                    ['target' => 'board-background', 'type' => 'path', 'editor_role' => 'board-background'],
                ],
            ],
        ]);

        $this->assertSame(['title-main', 'footer-copy'], $result['resolved_targets']);
        $this->assertFalse(in_array('board-background', $result['resolved_targets'], true));
        $this->assertFalse(in_array('column-divider-1', $result['resolved_targets'], true));
    }

    public function test_exact_text_selector_matches_case_insensitively_without_extra_objects(): void
    {
        $resolver = new TargetSelectorResolver();

        $result = $resolver->resolve([
            [
                'selector_type' => 'by_text',
                'match' => 'straight top honour board',
                'match_mode' => 'exact',
            ],
        ], [
            'current_state' => [
                'text_objects' => [
                    ['target' => 'title-main', 'type' => 'textbox', 'text' => 'Straight Top Honour Board'],
                    ['target' => 'title-sub', 'type' => 'textbox', 'text' => 'Celebrating achievement'],
                ],
            ],
        ]);

        $this->assertSame(['title-main'], $result['resolved_targets']);
        $this->assertTrue($result['ok']);
    }

    public function test_column_selector_uses_column_indices_and_suffixes(): void
    {
        $resolver = new TargetSelectorResolver();

        $result = $resolver->resolve([
            [
                'selector_type' => 'by_column',
                'column_index' => 1,
            ],
        ], [
            'current_state' => [
                'text_objects' => [
                    ['target' => 'column-heading-1', 'type' => 'textbox', 'text' => '2005-2011', 'columnIndex' => 1],
                    ['target' => 'years-column-1', 'type' => 'textbox', 'text' => '2005', 'column_index' => 1],
                    ['target' => 'names-column-1', 'type' => 'textbox', 'text' => 'Winner Name', 'columnIndex' => 1],
                    ['target' => 'column-heading-2', 'type' => 'textbox', 'text' => '2012-2018', 'columnIndex' => 2],
                ],
            ],
        ]);

        $this->assertSame([
            'column-heading-1',
            'years-column-1',
            'names-column-1',
        ], $result['resolved_targets']);
        $this->assertTrue($result['ok']);
    }
}
