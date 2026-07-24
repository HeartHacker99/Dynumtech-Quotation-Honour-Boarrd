<?php

namespace Tests\Feature\Templates;

use App\Models\Category;
use App\Models\Template;
use App\Models\User;
use App\Services\AI\Editor\TemplateAiContextBuilder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Validator;
use Tests\TestCase;

class TemplateCategoryAwareBehaviorTest extends TestCase
{
    use RefreshDatabase;

    public function test_honour_board_templates_require_board_fields(): void
    {
        $superAdmin = User::factory()->superAdmin()->create();
        $honourBoards = Category::query()->where('slug', 'honour-boards')->firstOrFail();

        $response = $this->actingAs($superAdmin)->post(route('templates.store'), [
            'name' => 'Missing board fields',
            'category_id' => $honourBoards->id,
            'template_payload' => json_encode(['objects' => []]),
            'width_mm' => 1200,
            'height_mm' => 1200,
            'price' => 994.05,
            'price_on_application' => false,
        ]);

        $response->assertSessionHasErrors([
            'board_type_key',
            'board_style_key',
            'default_finish_key',
        ]);
    }

    public function test_medal_templates_persist_category_data_and_clear_board_fields(): void
    {
        $superAdmin = User::factory()->superAdmin()->create();
        $medals = Category::query()->where('slug', 'medals')->firstOrFail();

        $response = $this->actingAs($superAdmin)->post(route('templates.store'), [
            'name' => 'Sports Medal',
            'category_id' => $medals->id,
            'template_payload' => json_encode([
                'objects' => [
                    ['type' => 'rect', 'name' => 'ribbon_left', 'fill' => '#254b8d'],
                    ['type' => 'rect', 'name' => 'ribbon_right', 'fill' => '#254b8d'],
                    ['type' => 'ellipse', 'name' => 'medal_body', 'fill' => '#d7b34a'],
                    ['type' => 'ellipse', 'name' => 'medal_inner_ring', 'fill' => '#f4e4aa'],
                    ['type' => 'ellipse', 'name' => 'medal_center_badge', 'fill' => '#f6e9bd'],
                    ['type' => 'rect', 'name' => 'medal_logo_placeholder', 'fill' => '#ffffff'],
                    ['type' => 'textbox', 'name' => 'medal_logo_label', 'text' => 'Logo Placeholder'],
                    ['type' => 'textbox', 'name' => 'medal_title', 'text' => 'Award Title'],
                    ['type' => 'textbox', 'name' => 'medal_recipient', 'text' => 'Recipient Name'],
                    ['type' => 'textbox', 'name' => 'medal_date', 'text' => 'Date / Year'],
                ],
            ]),
            'width_mm' => 50,
            'height_mm' => 50,
            'price' => 25.00,
            'price_on_application' => false,
            'template_type' => 'medal',
            'editor_mode' => 'medal_editor',
            'visibility' => 'public',
            'readiness_status' => 'production_ready',
            'is_active' => true,
            'template_schema' => [
                'version' => 1,
                'product' => 'medal',
                'editorMode' => 'medal_editor',
                'surface' => [
                    'width' => 720,
                    'height' => 760,
                    'unit' => 'px',
                ],
                'safeArea' => [
                    'x' => 80,
                    'y' => 120,
                    'width' => 560,
                    'height' => 500,
                ],
                'vectorParts' => [
                    ['key' => 'ribbon_left', 'type' => 'rect', 'label' => 'Ribbon left', 'locked' => false],
                    ['key' => 'ribbon_right', 'type' => 'rect', 'label' => 'Ribbon right', 'locked' => false],
                    ['key' => 'medal_body', 'type' => 'vector', 'label' => 'Medal body', 'locked' => false],
                    ['key' => 'medal_inner_ring', 'type' => 'vector', 'label' => 'Inner ring', 'locked' => false],
                    ['key' => 'medal_center_badge', 'type' => 'vector', 'label' => 'Center badge', 'locked' => false],
                    ['key' => 'medal_logo_placeholder', 'type' => 'rect', 'label' => 'Logo placeholder', 'locked' => false],
                ],
                'editableZones' => [
                    ['key' => 'title', 'label' => 'Award Title', 'type' => 'text', 'required' => true, 'object_name' => 'medal_title'],
                    ['key' => 'recipient', 'label' => 'Recipient Name', 'type' => 'text', 'required' => true, 'object_name' => 'medal_recipient'],
                    ['key' => 'date', 'label' => 'Date / Year', 'type' => 'text', 'required' => false, 'object_name' => 'medal_date'],
                    ['key' => 'logo', 'label' => 'Logo', 'type' => 'logo', 'required' => false, 'object_name' => 'medal_logo_placeholder'],
                    ['key' => 'center_badge', 'label' => 'Center badge', 'type' => 'shape', 'required' => false, 'object_name' => 'medal_center_badge'],
                ],
                'materialOptions' => ['gold', 'silver', 'bronze', 'antique-brass'],
                'colorOptions' => [
                    'ribbon' => ['navy', 'red', 'green', 'black', 'white', 'tri-colour'],
                    'body' => ['gold', 'silver', 'bronze'],
                ],
            ],
            'editable_zones' => [
                ['key' => 'title', 'label' => 'Award Title', 'type' => 'text', 'required' => true, 'object_name' => 'medal_title'],
                ['key' => 'recipient', 'label' => 'Recipient Name', 'type' => 'text', 'required' => true, 'object_name' => 'medal_recipient'],
                ['key' => 'date', 'label' => 'Date / Year', 'type' => 'text', 'required' => false, 'object_name' => 'medal_date'],
                ['key' => 'logo', 'label' => 'Logo', 'type' => 'logo', 'required' => false, 'object_name' => 'medal_logo_placeholder'],
                ['key' => 'center_badge', 'label' => 'Center badge', 'type' => 'shape', 'required' => false, 'object_name' => 'medal_center_badge'],
            ],
            'category_data' => [
                'medal_type' => 'sports-medal',
                'shape' => 'round',
                'material' => 'metal',
                'finish' => 'gold',
                'ribbon_option' => 'standard-ribbon',
                'engraving' => true,
            ],
        ]);

        $response->assertRedirect(route('templates.index'));

        $template = Template::query()->where('name', 'Sports Medal')->firstOrFail();

        $this->assertSame($medals->id, $template->category_id);
        $this->assertNull($template->board_type_key);
        $this->assertNull($template->board_style_key);
        $this->assertNull($template->default_finish_key);
        $this->assertSame('sports-medal', data_get($template->category_data, 'medal_type'));
        $this->assertSame('round', data_get($template->category_data, 'shape'));
    }

    public function test_editor_template_library_filters_by_category_and_returns_category_data(): void
    {
        $user = User::factory()->superAdmin()->create();
        $medals = Category::query()->where('slug', 'medals')->firstOrFail();

        $template = Template::create([
            'name' => 'Sports Medal Library Template',
            'category_id' => $medals->id,
            'is_global' => true,
            'template_payload' => ['objects' => []],
            'width_mm' => 50,
            'height_mm' => 50,
            'price' => 25.0,
            'price_on_application' => false,
            'category_data' => [
                'medal_type' => 'sports-medal',
                'shape' => 'round',
                'material' => 'metal',
                'finish' => 'gold',
            ],
        ]);

        $response = $this->actingAs($user)->getJson(route('editor.library.templates', [
            'category_slug' => 'medals',
        ]));

        $response->assertOk();
        $response->assertJsonPath('data.0.id', $template->id);
        $response->assertJsonPath('data.0.category_slug', 'medals');
        $response->assertJsonPath('data.0.category_data.medal_type', 'sports-medal');
    }

    public function test_template_ai_context_includes_category_data(): void
    {
        $template = Template::create([
            'name' => 'Honour Board AI Template',
            'category_id' => Category::query()->where('slug', 'honour-boards')->value('id'),
            'is_global' => true,
            'template_payload' => ['objects' => []],
            'board_type_key' => 'traditional-wooden',
            'board_style_key' => 'straight-top',
            'default_finish_key' => 'light-oak',
            'width_mm' => 1200,
            'height_mm' => 1200,
            'price' => 994.05,
            'category_data' => [
                'board_family' => 'traditional-wooden',
                'board_style' => 'straight-top',
                'finish' => 'light-oak',
            ],
        ]);

        $builder = app(TemplateAiContextBuilder::class);
        $context = $builder->build(null, [
            'mode' => 'template',
            'board_type_key' => 'traditional-wooden',
            'board_style_key' => 'straight-top',
            'finish_key' => 'light-oak',
            'size_key' => '1200x1200',
            'selected_template_id' => $template->id,
        ]);

        $this->assertSame('honour-boards', data_get($context, 'selected_template.category_slug'));
        $this->assertSame('traditional-wooden', data_get($context, 'selected_template.category_data.board_family'));
    }
}
