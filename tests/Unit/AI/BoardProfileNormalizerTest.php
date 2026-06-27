<?php

namespace Tests\Unit\AI;

use App\Support\Boards\BoardProfileNormalizer;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class BoardProfileNormalizerTest extends TestCase
{
    #[DataProvider('profileValueCases')]
    public function test_it_normalizes_profile_values_to_canonical_keys(string $input, string $expected): void
    {
        $this->assertSame($expected, BoardProfileNormalizer::normalize($input));
    }

    #[DataProvider('promptCases')]
    public function test_it_detects_profile_values_from_board_prompts(string $prompt, string $expected): void
    {
        $this->assertSame($expected, BoardProfileNormalizer::detectFromPrompt($prompt));
        $this->assertTrue(BoardProfileNormalizer::promptReferencesBoardProfile($prompt));
    }

    public static function profileValueCases(): array
    {
        return [
            'straight top' => ['straight top', 'straight-top'],
            'straight typo' => ['streight top', 'straight-top'],
            'flat top' => ['flat top', 'straight-top'],
            'gable top' => ['gable-top', 'gable-top'],
            'hill top' => ['hill board', 'hill-top'],
        ];
    }

    public static function promptCases(): array
    {
        return [
            'straight typo prompt' => ['change the shape to streight top and keep the text', 'straight-top'],
            'gable prompt' => ['switch this to a gable top board', 'gable-top'],
            'hill prompt' => ['make it a hill top board', 'hill-top'],
        ];
    }
}
