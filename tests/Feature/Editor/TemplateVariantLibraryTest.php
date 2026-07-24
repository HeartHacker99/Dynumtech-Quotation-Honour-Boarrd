<?php

namespace Tests\Feature\Editor;

use App\Models\Template;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TemplateVariantLibraryTest extends TestCase
{
    use RefreshDatabase;

    public function test_editor_template_library_returns_exact_variant_rows_with_single_prices(): void
    {
        $user = User::factory()->create();

        $small = Template::query()->create([
            'name' => 'Traditional Straight Top 600',
            'template_payload' => ['objects' => []],
            'is_global' => true,
            'board_type_key' => 'traditional-wooden',
            'board_style_key' => 'straight-top',
            'default_finish_key' => 'light-oak',
            'board_size_key' => '600x1200',
            'width_mm' => 600,
            'height_mm' => 1200,
            'variant_size_key' => '600x1200',
            'variant_size_label' => '600mm × 1200mm',
            'price' => 774.49,
            'price_on_application' => false,
            'pricing_data' => [
                'width_mm' => 600,
                'height_mm' => 1200,
                'variant_size_key' => '600x1200',
                'variant_size_label' => '600mm × 1200mm',
                'price' => 774.49,
                'price_on_application' => false,
            ],
        ]);

        $large = Template::query()->create([
            'name' => 'Traditional Straight Top 1500',
            'template_payload' => ['objects' => []],
            'is_global' => true,
            'board_type_key' => 'traditional-wooden',
            'board_style_key' => 'straight-top',
            'default_finish_key' => 'light-oak',
            'board_size_key' => '1500x1200',
            'width_mm' => 1500,
            'height_mm' => 1200,
            'variant_size_key' => '1500x1200',
            'variant_size_label' => '1500mm × 1200mm',
            'price' => 1148.30,
            'price_on_application' => false,
            'pricing_data' => [
                'width_mm' => 1500,
                'height_mm' => 1200,
                'variant_size_key' => '1500x1200',
                'variant_size_label' => '1500mm × 1200mm',
                'price' => 1148.30,
                'price_on_application' => false,
            ],
        ]);

        $response = $this->actingAs($user)->getJson(route('editor.library.templates', [
            'board_type_key' => 'traditional-wooden',
            'board_style_key' => 'straight-top',
        ]));

        $response->assertOk();
        $response->assertJsonCount(2, 'data');
        $response->assertJsonPath('data.0.id', $small->id);
        $response->assertJsonPath('data.0.variant_size_key', '600x1200');
        $response->assertJsonPath('data.0.variant_size_label', '600mm × 1200mm');
        $response->assertJsonPath('data.0.category_slug', 'honour-boards');
        $response->assertJsonPath('data.0.price', 774.49);
        $response->assertJsonPath('data.0.price_on_application', false);
        $response->assertJsonPath('data.1.id', $large->id);
        $response->assertJsonPath('data.1.variant_size_key', '1500x1200');
        $response->assertJsonPath('data.1.price', 1148.3);
    }

    public function test_editor_template_library_can_filter_exact_variant_by_finish_and_size(): void
    {
        $user = User::factory()->create();

        $clear = Template::query()->create([
            'name' => 'Glass Straight Top Clear 1800',
            'template_payload' => ['objects' => []],
            'is_global' => true,
            'board_type_key' => 'glass-effect',
            'board_style_key' => 'straight-top',
            'default_finish_key' => 'clear',
            'board_size_key' => '1800x1200',
            'width_mm' => 1800,
            'height_mm' => 1200,
            'variant_size_key' => '1800x1200',
            'variant_size_label' => '1800mm × 1200mm',
            'price' => 1225.77,
            'price_on_application' => false,
            'pricing_data' => ['price' => 1225.77],
        ]);

        Template::query()->create([
            'name' => 'Glass Straight Top Frosted 1800',
            'template_payload' => ['objects' => []],
            'is_global' => true,
            'board_type_key' => 'glass-effect',
            'board_style_key' => 'straight-top',
            'default_finish_key' => 'frosted-green-edge',
            'board_size_key' => '1800x1200',
            'width_mm' => 1800,
            'height_mm' => 1200,
            'variant_size_key' => '1800x1200',
            'variant_size_label' => '1800mm × 1200mm',
            'price' => 1350.00,
            'price_on_application' => false,
            'pricing_data' => ['price' => 1350.00],
        ]);

        $response = $this->actingAs($user)->getJson(route('editor.library.templates', [
            'board_type_key' => 'glass-effect',
            'board_style_key' => 'straight-top',
            'board_size_key' => '1800x1200',
            'default_finish_key' => 'clear',
        ]));

        $response->assertOk();
        $response->assertJsonCount(1, 'data');
        $response->assertJsonPath('data.0.id', $clear->id);
        $response->assertJsonPath('data.0.default_finish_key', 'clear');
        $response->assertJsonMissing(['id' => $clear->id + 1, 'default_finish_key' => 'frosted-green-edge']);
    }
}
