<?php

namespace Tests\Feature\Templates;

use App\Models\Template;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TemplateVariantPersistenceTest extends TestCase
{
    use RefreshDatabase;

    public function test_super_admin_can_store_a_single_variant_template_with_generated_size_metadata(): void
    {
        $superAdmin = User::factory()->superAdmin()->create();

        $this->actingAs($superAdmin)
            ->post(route('templates.store'), [
                'name' => 'Traditional Straight Top 600 x 1200',
                'description' => 'Single variant template',
                'board_type_key' => 'traditional-wooden',
                'board_style_key' => 'straight-top',
                'default_finish_key' => 'light-oak',
                'width_mm' => 600,
                'height_mm' => 1200,
                'price' => 774.49,
                'price_on_application' => false,
                'template_payload' => json_encode(['objects' => []]),
            ])
            ->assertRedirect(route('templates.index'));

        $template = Template::query()->firstOrFail();

        $this->assertSame(600, $template->width_mm);
        $this->assertSame(1200, $template->height_mm);
        $this->assertSame('600x1200', $template->variant_size_key);
        $this->assertSame('600mm × 1200mm', $template->variant_size_label);
        $this->assertSame('600x1200', $template->board_size_key);
        $this->assertSame('774.49', number_format((float) $template->price, 2, '.', ''));
        $this->assertFalse($template->price_on_application);
        $this->assertSame(600, data_get($template->pricing_data, 'width_mm'));
        $this->assertSame(1200, data_get($template->pricing_data, 'height_mm'));
        $this->assertSame('600x1200', data_get($template->pricing_data, 'variant_size_key'));
        $this->assertSame('600mm × 1200mm', data_get($template->pricing_data, 'variant_size_label'));
        $this->assertSame(774.49, data_get($template->pricing_data, 'price'));
        $this->assertFalse((bool) data_get($template->pricing_data, 'price_on_application'));
        $this->assertSame(774.49, data_get($template->pricing_data, 'sizes.600x1200.price'));
    }

    public function test_existing_template_size_key_and_label_are_normalized_from_width_and_height_on_update(): void
    {
        $superAdmin = User::factory()->superAdmin()->create();

        $template = Template::query()->create([
            'name' => 'Legacy Template',
            'description' => 'Legacy size metadata',
            'template_payload' => ['objects' => []],
            'is_global' => true,
            'board_type_key' => 'traditional-wooden',
            'board_style_key' => 'straight-top',
            'default_finish_key' => 'light-oak',
            'board_size_key' => 'abc',
            'pricing_data' => [
                'variant_size_key' => 'abc',
                'variant_size_label' => 'mismatch',
                'price' => 100,
            ],
        ]);

        $this->actingAs($superAdmin)
            ->put(route('templates.update', $template), [
                'name' => 'Legacy Template',
                'description' => 'Legacy size metadata',
                'board_type_key' => 'traditional-wooden',
                'board_style_key' => 'straight-top',
                'default_finish_key' => 'light-oak',
                'width_mm' => 1500,
                'height_mm' => 1200,
                'variant_size_key' => '1200x1200',
                'variant_size_label' => '600mm × 1200mm',
                'price' => 1148.30,
                'price_on_application' => false,
                'template_payload' => json_encode(['objects' => []]),
            ])
            ->assertRedirect(route('templates.index'));

        $template->refresh();

        $this->assertSame(1500, $template->width_mm);
        $this->assertSame(1200, $template->height_mm);
        $this->assertSame('1500x1200', $template->variant_size_key);
        $this->assertSame('1500mm × 1200mm', $template->variant_size_label);
        $this->assertSame('1500x1200', $template->board_size_key);
        $this->assertSame(1148.30, data_get($template->pricing_data, 'price'));
        $this->assertSame('1500x1200', data_get($template->pricing_data, 'default_size'));
    }
}
