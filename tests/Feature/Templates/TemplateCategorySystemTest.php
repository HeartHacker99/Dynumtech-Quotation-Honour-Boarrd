<?php

namespace Tests\Feature\Templates;

use App\Models\Category;
use App\Models\Template;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class TemplateCategorySystemTest extends TestCase
{
    use RefreshDatabase;

    public function test_categories_exist_and_templates_default_to_honour_boards(): void
    {
        Category::query()->firstOrCreate([
            'slug' => 'plaque',
        ], [
            'name' => 'Plaques',
            'description' => 'Prototype plaque templates.',
            'icon' => null,
            'sort_order' => 4,
            'is_active' => true,
        ]);

        $slugs = Category::query()->orderBy('sort_order')->pluck('slug')->all();

        $this->assertSame('honour-boards', $slugs[0]);
        $this->assertContains('plaque', $slugs);

        $template = Template::create([
            'name' => 'Default Category Template',
            'template_payload' => ['objects' => []],
            'is_global' => true,
        ]);

        $this->assertSame(
            Category::query()->where('slug', 'honour-boards')->value('id'),
            $template->category_id,
        );
    }

    public function test_template_create_and_edit_pages_expose_categories_and_selection(): void
    {
        $superAdmin = User::factory()->superAdmin()->create();
        $medals = Category::query()->where('slug', 'medals')->firstOrFail();
        $template = Template::create([
            'name' => 'Medal Template',
            'template_payload' => ['objects' => []],
            'is_global' => true,
            'category_id' => $medals->id,
        ]);

        $this->actingAs($superAdmin)
            ->get(route('templates.create'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Templates/Create')
                ->where('categories.0.slug', 'honour-boards')
                ->where('categories.1.slug', 'medals')
            );

        $this->actingAs($superAdmin)
            ->get(route('templates.edit', $template))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Templates/Edit')
                ->where('templateRecord.category_slug', 'medals')
                ->where('templateRecord.category_id', $medals->id)
            );
    }

    public function test_template_store_update_and_validation_honor_category_id(): void
    {
        $superAdmin = User::factory()->superAdmin()->create();
        $medals = Category::query()->where('slug', 'medals')->firstOrFail();
        $awards = Category::query()->where('slug', 'awards')->firstOrFail();

        $response = $this
            ->actingAs($superAdmin)
            ->post(route('templates.store'), [
                'name' => 'Category-aware template',
                'description' => 'Created with a category',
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
            ]); 

        $response->assertRedirect(route('templates.index'));

        $template = Template::query()->where('name', 'Category-aware template')->firstOrFail();

        $this->assertSame($medals->id, $template->category_id);

        $this->actingAs($superAdmin)
            ->put(route('templates.update', $template), [
                'name' => 'Category-aware template',
                'description' => 'Updated category',
                'category_id' => $awards->id,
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
            ])
            ->assertRedirect(route('templates.index'));

        $this->assertSame($awards->id, $template->refresh()->category_id);

        $this->actingAs($superAdmin)
            ->post(route('templates.store'), [
                'name' => 'Invalid category template',
                'template_payload' => json_encode(['objects' => []]),
                'category_id' => 999999,
            ])
            ->assertSessionHasErrors(['category_id']);
    }

    public function test_editor_library_payload_includes_category_fields_and_defaults_to_honour_boards(): void
    {
        $user = User::factory()->create();
        $honourBoards = Category::query()->where('slug', 'honour-boards')->firstOrFail();
        $medals = Category::query()->where('slug', 'medals')->firstOrFail();

        $honourTemplate = Template::create([
            'name' => 'Honour Library Template',
            'template_payload' => ['objects' => []],
            'is_global' => true,
            'board_type_key' => 'traditional-wooden',
            'board_style_key' => 'straight-top',
            'board_size_key' => '1200x1200',
            'variant_size_key' => '1200x1200',
            'variant_size_label' => '1200mm × 1200mm',
            'category_id' => $honourBoards->id,
        ]);

        Template::create([
            'name' => 'Medals Library Template',
            'template_payload' => ['objects' => []],
            'is_global' => true,
            'category_id' => $medals->id,
        ]);

        $this->actingAs($user)
            ->getJson(route('editor.library.templates'))
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $honourTemplate->id)
            ->assertJsonPath('data.0.category_id', $honourBoards->id)
            ->assertJsonPath('data.0.category_slug', 'honour-boards')
            ->assertJsonPath('data.0.category_name', 'Honour Boards');
    }
}
