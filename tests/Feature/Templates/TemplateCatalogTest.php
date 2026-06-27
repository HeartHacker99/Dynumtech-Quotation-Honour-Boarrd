<?php

namespace Tests\Feature\Templates;

use App\Models\Template;
use App\Support\Templates\TemplateCatalog;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TemplateCatalogTest extends TestCase
{
    use RefreshDatabase;

    public function test_it_exposes_hill_top_when_a_hill_variant_template_exists(): void
    {
        $this->createTemplate('Straight Top', 'straight-top');
        $this->createTemplate('Gable Top', 'gable-top');
        $this->createTemplate('Hill Top Variant', 'hill top');

        $catalog = app(TemplateCatalog::class)->options();
        $traditional = collect($catalog)->firstWhere('key', 'traditional-wooden');

        $this->assertNotNull($traditional);
        $this->assertSame(
            ['straight-top', 'gable-top', 'hill-top'],
            array_map(static fn (array $style): string => $style['key'], $traditional['styles']),
        );
    }

    public function test_it_does_not_expose_hill_top_when_no_hill_variant_exists(): void
    {
        $this->createTemplate('Straight Top', 'straight-top');
        $this->createTemplate('Gable Top', 'gable-top');

        $catalog = app(TemplateCatalog::class)->options();
        $traditional = collect($catalog)->firstWhere('key', 'traditional-wooden');

        $this->assertNotNull($traditional);
        $this->assertSame(
            ['straight-top', 'gable-top'],
            array_map(static fn (array $style): string => $style['key'], $traditional['styles']),
        );
    }

    protected function createTemplate(string $name, string $boardStyleKey): Template
    {
        return Template::query()->create([
            'name' => $name,
            'description' => null,
            'template_payload' => ['objects' => []],
            'pricing_data' => [
                'default_size' => '1200x1200',
                'sizes' => [
                    '1200x1200' => [
                        'label' => '1200mm × 1200mm',
                        'price' => 577.52,
                    ],
                ],
            ],
            'board_type_key' => 'traditional-wooden',
            'board_style_key' => $boardStyleKey,
            'board_size_key' => '1200x1200',
            'default_finish_key' => null,
            'is_global' => true,
            'order_column' => Template::query()->max('order_column') + 1,
        ]);
    }
}
