<?php

namespace Tests\Unit\AI;

use App\Services\AI\Editor\EditorSnapshotSanitizer;
use Tests\TestCase;

class EditorSnapshotSanitizerTest extends TestCase
{
    public function test_it_infers_canonical_column_indices_for_column_targets(): void
    {
        $sanitizer = new EditorSnapshotSanitizer();

        $snapshot = $sanitizer->sanitize([
            'text_objects' => [
                ['target' => 'column-heading-1', 'name' => 'column-heading-1', 'text' => '2005-2011'],
                ['target' => 'years-column-1', 'name' => 'years-column-1', 'text' => '2005'],
                ['target' => 'names-column-1', 'name' => 'names-column-1', 'text' => 'Winner Name'],
            ],
            'shape_objects' => [
                ['target' => 'board-divider', 'name' => 'column-divider-1', 'type' => 'line'],
                ['target' => 'board-divider', 'name' => 'column-divider-2', 'type' => 'line'],
            ],
        ]);

        $this->assertSame(1, $snapshot['text_objects'][0]['columnIndex']);
        $this->assertSame(1, $snapshot['text_objects'][1]['columnIndex']);
        $this->assertSame(1, $snapshot['text_objects'][2]['columnIndex']);
        $this->assertSame('column-divider-1', $snapshot['shape_objects'][0]['target']);
        $this->assertSame('column-divider-2', $snapshot['shape_objects'][1]['target']);
    }
}
