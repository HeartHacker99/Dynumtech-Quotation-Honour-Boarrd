<?php

namespace Tests\Feature\Editor;

use App\Models\Image;
use App\Models\Category;
use App\Models\Slide;
use App\Models\Template;
use App\Models\User;
use Database\Seeders\CategorySeeder;
use Database\Seeders\CategoryTemplateSeeder;
use Database\Seeders\MedalPrototypeTemplateSeeder;
use Database\Seeders\HonourBoardTemplateSeeder;
use Database\Seeders\PublicCatalogTemplateSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class EditorIntegrationTest extends TestCase
{
    use RefreshDatabase;

    public function test_editor_template_library_respects_template_visibility_rules(): void
    {
        $user = User::factory()->create();
        $otherUser = User::factory()->create();

        $globalTemplate = Template::create([
            'name' => 'Global Template',
            'template_payload' => ['objects' => []],
            'is_global' => true,
            'board_type_key' => 'traditional-wooden',
            'board_style_key' => 'straight-top',
            'board_size_key' => '600x1200',
            'pricing_data' => [
                'default_size' => '600x1200',
                'sizes' => [
                    '600x1200' => ['label' => '600 x 1200', 'price' => 424.85],
                ],
            ],
        ]);

        $ownTemplate = Template::create([
            'user_id' => $user->id,
            'name' => 'Own Template',
            'template_payload' => ['objects' => []],
            'is_global' => false,
            'board_type_key' => 'traditional-wooden',
            'board_style_key' => 'straight-top',
            'board_size_key' => '1200x1200',
            'pricing_data' => [
                'default_size' => '1200x1200',
                'sizes' => [
                    '1200x1200' => ['label' => '1200 x 1200', 'price' => 577.52],
                ],
            ],
        ]);

        Template::create([
            'user_id' => $otherUser->id,
            'name' => 'Other Template',
            'template_payload' => ['objects' => []],
            'is_global' => false,
            'board_type_key' => 'traditional-wooden',
            'board_style_key' => 'straight-top',
            'board_size_key' => '1500x1200',
            'pricing_data' => [
                'default_size' => '1500x1200',
                'sizes' => [
                    '1500x1200' => ['label' => '1500 x 1200', 'price' => 776.24],
                ],
            ],
        ]);

        $response = $this
            ->actingAs($user)
            ->getJson(route('editor.library.templates'));

        $response->assertOk();
        $response->assertJsonCount(2, 'data');
        $response->assertJsonFragment(['id' => $globalTemplate->id, 'name' => 'Global Template']);
        $response->assertJsonFragment(['id' => $ownTemplate->id, 'name' => 'Own Template']);
        $response->assertJsonMissing(['name' => 'Other Template']);
    }

    public function test_editor_template_library_returns_public_medals_to_normal_users_and_hides_legacy_flat_artwork_medals(): void
    {
        $this->seed(CategorySeeder::class);
        $this->seed(MedalPrototypeTemplateSeeder::class);
        $this->seed(CategoryTemplateSeeder::class);

        $user = User::factory()->create();
        $medals = Category::query()->where('slug', 'medals')->firstOrFail();

        $response = $this
            ->actingAs($user)
            ->getJson(route('editor.library.templates', ['category_slug' => 'medals']));

        $response->assertOk();
        $response->assertJsonCount(3, 'data');
        $response->assertJsonPath('data.0.name', 'Round Medal');
        $response->assertJsonPath('data.1.name', 'Shield Medal');
        $response->assertJsonPath('data.2.name', 'Star Medal');
        $response->assertJsonPath('filters.category_slug', 'medals');
        $response->assertJsonMissing(['name' => 'Heritage Round Medal - Gold Finish']);
        $response->assertJsonMissing(['name' => 'Classic Silver Medal - 55mm']);
        $response->assertJsonMissing(['name' => 'Bronze Star Medal - 60mm']);
    }

    public function test_public_template_library_filters_out_public_legacy_artwork_templates_without_real_editable_canvas_objects(): void
    {
        $this->seed(CategorySeeder::class);
        $this->seed(PublicCatalogTemplateSeeder::class);

        $awards = Category::query()->where('slug', 'awards')->firstOrFail();

        Template::create([
            'name' => 'Broken Legacy Award',
            'category_id' => $awards->id,
            'is_global' => true,
            'template_payload' => [
                'objects' => [
                    ['type' => 'image', 'name' => 'award_body', 'selectable' => false, 'evented' => false],
                    ['type' => 'group', 'name' => 'award_panel', 'selectable' => false, 'evented' => false],
                    ['type' => 'textbox', 'name' => 'award_title', 'text' => 'Broken'],
                ],
            ],
            'template_schema' => [
                'version' => 1,
                'product' => 'award',
                'editorMode' => 'flat_award_editor',
                'editableZones' => [
                    ['key' => 'title', 'label' => 'Award Title', 'type' => 'text', 'required' => true, 'object_name' => 'award_title'],
                ],
            ],
            'editable_zones' => [
                ['key' => 'title', 'label' => 'Award Title', 'type' => 'text', 'required' => true, 'object_name' => 'award_title'],
            ],
            'visibility' => 'public',
            'readiness_status' => 'production_ready',
            'is_active' => true,
            'template_type' => 'corporate_award',
            'editor_mode' => 'flat_award_editor',
        ]);

        $response = $this
            ->actingAs(User::factory()->create())
            ->getJson(route('quote-editor.library.templates', ['category_slug' => 'awards']));

        $response->assertOk();
        $response->assertJsonCount(2, 'data');
        $response->assertJsonMissing(['name' => 'Broken Legacy Award']);
    }

    public function test_editor_template_route_exposes_medal_metadata_for_medal_templates(): void
    {
        $superAdmin = User::factory()->superAdmin()->create();
        $medals = Category::query()->where('slug', 'medals')->firstOrFail();

        $template = Template::create([
            'name' => 'Round Medal',
            'description' => 'Public medal MVP template',
            'category_id' => $medals->id,
            'template_payload' => [
                'objects' => [
                    ['type' => 'rect', 'name' => 'ribbon_left'],
                    ['type' => 'rect', 'name' => 'ribbon_right'],
                    ['type' => 'ellipse', 'name' => 'medal_body'],
                    ['type' => 'ellipse', 'name' => 'medal_inner_ring'],
                    ['type' => 'ellipse', 'name' => 'medal_center_badge'],
                    ['type' => 'rect', 'name' => 'medal_logo_placeholder'],
                    ['type' => 'textbox', 'name' => 'medal_title', 'text' => 'Award Title'],
                    ['type' => 'textbox', 'name' => 'medal_recipient', 'text' => 'Recipient Name'],
                    ['type' => 'textbox', 'name' => 'medal_date', 'text' => 'Date / Year'],
                ],
            ],
            'template_type' => 'medal',
            'editor_mode' => 'medal_editor',
            'visibility' => 'public',
            'readiness_status' => 'production_ready',
            'is_active' => true,
            'template_schema' => [
                'version' => 1,
                'product' => 'medal',
                'editorMode' => 'medal_editor',
                'surface' => ['width' => 720, 'height' => 760, 'unit' => 'px'],
                'safeArea' => ['x' => 80, 'y' => 120, 'width' => 560, 'height' => 500],
                'vectorParts' => [
                    ['key' => 'ribbon_left', 'type' => 'rect', 'label' => 'Ribbon left', 'locked' => false],
                ],
                'editableZones' => [
                    ['key' => 'title', 'label' => 'Award Title', 'type' => 'text', 'required' => true, 'object_name' => 'medal_title'],
                    ['key' => 'recipient', 'label' => 'Recipient Name', 'type' => 'text', 'required' => true, 'object_name' => 'medal_recipient'],
                    ['key' => 'date', 'label' => 'Date / Year', 'type' => 'text', 'required' => false, 'object_name' => 'medal_date'],
                    ['key' => 'logo', 'label' => 'Logo', 'type' => 'logo', 'required' => false, 'object_name' => 'medal_logo_placeholder'],
                    ['key' => 'center_badge', 'label' => 'Center badge', 'type' => 'shape', 'required' => false, 'object_name' => 'medal_center_badge'],
                ],
                'materialOptions' => ['gold', 'silver', 'bronze', 'antique-brass'],
                'colorOptions' => [],
            ],
            'editable_zones' => [
                ['key' => 'title', 'label' => 'Award Title', 'type' => 'text', 'required' => true, 'object_name' => 'medal_title'],
                ['key' => 'recipient', 'label' => 'Recipient Name', 'type' => 'text', 'required' => true, 'object_name' => 'medal_recipient'],
                ['key' => 'date', 'label' => 'Date / Year', 'type' => 'text', 'required' => false, 'object_name' => 'medal_date'],
                ['key' => 'logo', 'label' => 'Logo', 'type' => 'logo', 'required' => false, 'object_name' => 'medal_logo_placeholder'],
                ['key' => 'center_badge', 'label' => 'Center badge', 'type' => 'shape', 'required' => false, 'object_name' => 'medal_center_badge'],
            ],
        ]);

        $this->actingAs($superAdmin)
            ->get(route('editor.templates.edit', $template))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Editor/Index')
                ->where('editorConfig.initialTemplate.template_type', 'medal')
                ->where('editorConfig.initialTemplate.editor_mode', 'medal_editor')
                ->where('editorConfig.initialTemplate.visibility', 'public')
                ->where('editorConfig.initialTemplate.readiness_status', 'production_ready')
                ->where('editorConfig.initialTemplate.template_schema.product', 'medal')
                ->where('editorConfig.initialTemplate.template_schema.editableZones.0.object_name', 'medal_title')
                ->where('editorConfig.initialTemplate.editable_zones.4.object_name', 'medal_center_badge')
                );
    }

    public function test_new_template_editor_receives_the_variant_setup_as_draft_metadata(): void
    {
        $this->seed(CategorySeeder::class);

        $user = User::factory()->create();
        $honourBoards = Category::query()->where('slug', 'honour-boards')->firstOrFail();

        $this->actingAs($user)
            ->get(route('editor.templates.create', [
                'category_id' => $honourBoards->id,
                'name' => 'Draft board',
                'description' => 'Draft description',
                'board_type_key' => 'traditional-wooden',
                'board_style_key' => 'straight-top',
                'board_size_key' => '600x1200',
                'default_finish_key' => 'light-oak',
                'width_mm' => 600,
                'height_mm' => 1200,
                'variant_size_key' => '600x1200',
                'variant_size_label' => '600mm × 1200mm',
                'price' => 1234,
                'category_data' => ['source' => 'template-form'],
            ]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Editor/Index')
                ->where('editorConfig.draftTemplate.name', 'Draft board')
                ->where('editorConfig.draftTemplate.board_type_key', 'traditional-wooden')
                ->where('editorConfig.draftTemplate.board_style_key', 'straight-top')
                ->where('editorConfig.draftTemplate.board_size_key', '600x1200')
                ->where('editorConfig.draftTemplate.default_finish_key', 'light-oak')
                ->where('editorConfig.draftTemplate.width_mm', 600)
                ->where('editorConfig.draftTemplate.height_mm', 1200)
                ->where('editorConfig.draftTemplate.category_data.source', 'template-form')
            );
    }

    public function test_editor_template_library_can_filter_by_board_size(): void
    {
        $user = User::factory()->create();

        $smallTemplate = Template::create([
            'name' => 'Traditional Straight Top - Small',
            'template_payload' => ['objects' => []],
            'is_global' => true,
            'board_type_key' => 'traditional-wooden',
            'board_style_key' => 'straight-top',
            'board_size_key' => '600x1200',
            'pricing_data' => [
                'default_size' => '600x1200',
                'sizes' => [
                    '600x1200' => ['label' => '600 x 1200', 'price' => 424.85],
                    '1200x1200' => ['label' => '1200 x 1200', 'price' => 577.52],
                ],
            ],
        ]);

        Template::create([
            'name' => 'Traditional Straight Top - Large',
            'template_payload' => ['objects' => []],
            'is_global' => true,
            'board_type_key' => 'traditional-wooden',
            'board_style_key' => 'straight-top',
            'board_size_key' => '1200x1200',
            'pricing_data' => [
                'default_size' => '1200x1200',
                'sizes' => [
                    '600x1200' => ['label' => '600 x 1200', 'price' => 424.85],
                    '1200x1200' => ['label' => '1200 x 1200', 'price' => 577.52],
                ],
            ],
        ]);

        $response = $this
            ->actingAs($user)
            ->getJson(route('editor.library.templates', [
                'board_type_key' => 'traditional-wooden',
                'board_style_key' => 'straight-top',
                'board_size_key' => '600x1200',
            ]));

        $response->assertOk();
        $response->assertJsonCount(1, 'data');
        $response->assertJsonPath('data.0.id', $smallTemplate->id);
        $response->assertJsonPath('data.0.board_size_key', '600x1200');
        $response->assertJsonMissing(['board_size_key' => '1200x1200']);
    }

    public function test_honour_board_template_seeder_creates_variant_sizes(): void
    {
        $this->seed(HonourBoardTemplateSeeder::class);

        $variants = Template::query()
            ->where('board_type_key', 'traditional-wooden')
            ->where('board_style_key', 'straight-top')
            ->orderBy('board_size_key')
            ->get(['board_size_key', 'width_mm', 'height_mm', 'default_finish_key', 'price', 'price_on_application'])
            ->keyBy('board_size_key');

        $this->assertSame(4, $variants->count());
        $this->assertSame(600, $variants['600x1200']->width_mm);
        $this->assertSame(1200, $variants['600x1200']->height_mm);
        $this->assertSame('light-oak', $variants['600x1200']->default_finish_key);
        $this->assertSame('774.49', number_format((float) $variants['600x1200']->price, 2, '.', ''));
        $this->assertFalse($variants['600x1200']->price_on_application);
        $this->assertSame('994.05', number_format((float) $variants['1200x1200']->price, 2, '.', ''));
        $this->assertSame('1148.30', number_format((float) $variants['1500x1200']->price, 2, '.', ''));
        $this->assertSame('1225.77', number_format((float) $variants['1800x1200']->price, 2, '.', ''));
        $this->assertFalse($variants['1800x1200']->price_on_application);

        Template::query()->whereNotNull('board_type_key')->whereNotNull('board_style_key')->get()->each(function (Template $template): void {
            $this->assertNotEmpty($template->board_size_key, 'Seeded template is missing a board size key.');
            $this->assertSame(
                $template->board_size_key,
                data_get($template->pricing_data, 'default_size'),
                'Seeded template default size should match its board size key.',
            );
        });
    }

    public function test_template_publish_update_keeps_the_same_template_record_when_board_size_changes(): void
    {
        $superAdmin = User::factory()->superAdmin()->create();

        $createdResponse = $this
            ->actingAs($superAdmin)
            ->postJson(route('editor.templates.store'), [
                'name' => 'Straight Top 600',
                'description' => 'Small layout',
                'board_type_key' => 'traditional-wooden',
                'board_style_key' => 'straight-top',
                'board_size_key' => '600x1200',
                'default_finish_key' => 'jacobean',
                'template_payload' => ['objects' => [['type' => 'text', 'text' => 'small']]],
                'pricing_data' => [
                    'default_size' => '600x1200',
                ],
            ]);

        $createdResponse->assertCreated()
            ->assertJsonPath('data.board_size_key', '600x1200');

        $smallVariant = Template::query()->firstOrFail();

        $updatedResponse = $this
            ->actingAs($superAdmin)
            ->putJson(route('editor.templates.update', $smallVariant), [
                'name' => 'Straight Top 1800',
                'description' => 'Large layout',
                'board_type_key' => 'traditional-wooden',
                'board_style_key' => 'straight-top',
                'board_size_key' => '1800x1200',
                'width_mm' => 1800,
                'height_mm' => 1200,
                'variant_size_key' => '1800x1200',
                'variant_size_label' => '1800mm × 1200mm',
                'default_finish_key' => 'jacobean',
                'template_payload' => ['objects' => [['type' => 'text', 'text' => 'large']]],
                'pricing_data' => [
                    'default_size' => '1800x1200',
                ],
            ]);

        $updatedResponse->assertOk()
            ->assertJsonPath('data.id', $smallVariant->id)
            ->assertJsonPath('data.board_size_key', '1800x1200');

        $this->assertDatabaseCount('templates', 1);
        $this->assertDatabaseHas('templates', [
            'id' => $smallVariant->id,
            'board_size_key' => '1800x1200',
            'variant_size_key' => '1800x1200',
            'name' => 'Straight Top 1800',
        ]);
    }

    public function test_template_publish_update_preserves_plaque_schema_and_editable_zones_when_the_editor_only_resends_canvas_payload(): void
    {
        $superAdmin = User::factory()->superAdmin()->create();
        $plaque = Category::query()->firstOrCreate(
            ['slug' => 'plaque'],
            [
                'name' => 'Plaques',
                'description' => 'Prototype plaque templates.',
                'sort_order' => 4,
                'is_active' => true,
            ],
        );

        $template = Template::create([
            'name' => 'Prototype Plaque',
            'description' => 'Before save',
            'category_id' => $plaque->id,
            'template_payload' => [
                'objects' => [
                    ['type' => 'textbox', 'name' => 'plaque-title', 'text' => 'Prototype Plaque'],
                    ['type' => 'textbox', 'name' => 'plaque-recipient', 'text' => 'Recipient Name'],
                ],
            ],
            'template_type' => 'plaque',
            'editor_mode' => 'flat_award_editor',
            'visibility' => 'admin_only',
            'readiness_status' => 'prototype',
            'is_active' => true,
            'template_schema' => [
                'version' => 1,
                'product' => 'plaque',
                'editorMode' => 'flat_award_editor',
                'surface' => [
                    'width' => 800,
                    'height' => 520,
                    'unit' => 'px',
                ],
                'safeArea' => [
                    'x' => 60,
                    'y' => 50,
                    'width' => 680,
                    'height' => 420,
                ],
                'engravingArea' => [
                    'x' => 90,
                    'y' => 90,
                    'width' => 620,
                    'height' => 340,
                ],
                'vectorParts' => [
                    ['key' => 'base', 'type' => 'rect', 'label' => 'Plaque base', 'locked' => true],
                    ['key' => 'inner_plate', 'type' => 'rect', 'label' => 'Engraving plate', 'locked' => true],
                ],
                'editableZones' => [
                    ['key' => 'title', 'label' => 'Award Title', 'type' => 'text', 'required' => true],
                    ['key' => 'recipient', 'label' => 'Recipient Name', 'type' => 'text', 'required' => true],
                    ['key' => 'message', 'label' => 'Message', 'type' => 'text', 'required' => false],
                    ['key' => 'date', 'label' => 'Date / Year', 'type' => 'text', 'required' => false],
                    ['key' => 'logo', 'label' => 'Logo', 'type' => 'logo', 'required' => false],
                ],
                'materialOptions' => ['wood', 'black_wood', 'walnut', 'gold_plate', 'silver_plate'],
                'colorOptions' => [],
            ],
            'editable_zones' => [
                ['key' => 'title', 'label' => 'Award Title', 'type' => 'text', 'required' => true],
                ['key' => 'recipient', 'label' => 'Recipient Name', 'type' => 'text', 'required' => true],
                ['key' => 'message', 'label' => 'Message', 'type' => 'text', 'required' => false],
                ['key' => 'date', 'label' => 'Date / Year', 'type' => 'text', 'required' => false],
                ['key' => 'logo', 'label' => 'Logo', 'type' => 'logo', 'required' => false],
            ],
            'product_options' => [
                'materialOptions' => ['wood', 'black_wood', 'walnut', 'gold_plate', 'silver_plate'],
                'colorOptions' => [],
            ],
        ]);

        $response = $this
            ->actingAs($superAdmin)
            ->putJson(route('editor.templates.update', $template), [
                'name' => 'Prototype Plaque Updated',
                'description' => 'After save',
                'category_id' => $plaque->id,
                'template_payload' => [
                    'objects' => [
                        ['type' => 'textbox', 'name' => 'plaque-title', 'text' => 'Updated Title'],
                        ['type' => 'textbox', 'name' => 'plaque-recipient', 'text' => 'Updated Recipient'],
                    ],
                ],
                'pricing_data' => [
                    'default_size' => '800x520',
                ],
            ]);

        $response->assertOk()
            ->assertJsonPath('data.name', 'Prototype Plaque Updated')
            ->assertJsonPath('data.template_type', 'plaque')
            ->assertJsonPath('data.template_schema.product', 'plaque')
            ->assertJsonPath('data.template_schema.editableZones.0.key', 'title')
            ->assertJsonPath('data.editable_zones.4.key', 'logo');

        $template->refresh();

        $this->assertSame('Prototype Plaque Updated', $template->name);
        $this->assertSame('plaque', $template->template_type);
        $this->assertSame('flat_award_editor', $template->editor_mode);
        $this->assertSame('admin_only', $template->visibility);
        $this->assertSame('prototype', $template->readiness_status);
        $this->assertTrue($template->is_active);
        $this->assertSame('Updated Title', data_get($template->template_payload, 'objects.0.text'));
        $this->assertSame('Updated Recipient', data_get($template->template_payload, 'objects.1.text'));
        $this->assertSame('plaque', data_get($template->template_schema, 'product'));
        $this->assertSame('title', data_get($template->template_schema, 'editableZones.0.key'));
        $this->assertSame('logo', data_get($template->editable_zones, '4.key'));
    }

    public function test_template_publish_update_accepts_an_existing_plaque_template_even_when_the_payload_keeps_the_original_board_category_id(): void
    {
        $superAdmin = User::factory()->superAdmin()->create();
        $honourBoards = Category::query()->where('slug', 'honour-boards')->firstOrFail();

        $template = Template::create([
            'name' => 'Prototype Plaque',
            'description' => 'Before save',
            'category_id' => $honourBoards->id,
            'template_payload' => [
                'objects' => [
                    ['type' => 'textbox', 'name' => 'plaque-title', 'text' => 'Prototype Plaque'],
                    ['type' => 'textbox', 'name' => 'plaque-recipient', 'text' => 'Recipient Name'],
                ],
            ],
            'template_type' => 'plaque',
            'editor_mode' => 'flat_award_editor',
            'visibility' => 'admin_only',
            'readiness_status' => 'prototype',
            'is_active' => true,
            'template_schema' => [
                'version' => 1,
                'product' => 'plaque',
                'editorMode' => 'flat_award_editor',
                'surface' => ['width' => 800, 'height' => 520, 'unit' => 'px'],
                'safeArea' => ['x' => 60, 'y' => 50, 'width' => 680, 'height' => 420],
                'engravingArea' => ['x' => 90, 'y' => 90, 'width' => 620, 'height' => 340],
                'vectorParts' => [],
                'editableZones' => [
                    ['key' => 'title', 'label' => 'Award Title', 'type' => 'text', 'required' => true],
                    ['key' => 'recipient', 'label' => 'Recipient Name', 'type' => 'text', 'required' => true],
                ],
                'materialOptions' => ['wood'],
                'colorOptions' => [],
            ],
            'editable_zones' => [
                ['key' => 'title', 'label' => 'Award Title', 'type' => 'text', 'required' => true],
                ['key' => 'recipient', 'label' => 'Recipient Name', 'type' => 'text', 'required' => true],
            ],
        ]);

        $response = $this
            ->actingAs($superAdmin)
            ->putJson(route('editor.templates.update', $template), [
                'name' => 'Prototype Plaque Updated',
                'description' => 'After save',
                'template_payload' => [
                    'objects' => [
                        ['type' => 'textbox', 'name' => 'plaque-title', 'text' => 'Updated Title'],
                        ['type' => 'textbox', 'name' => 'plaque-recipient', 'text' => 'Updated Recipient'],
                    ],
                ],
                'pricing_data' => [
                    'default_size' => '800x520',
                ],
            ]);

        $response->assertOk()
            ->assertJsonPath('data.template_type', 'plaque')
            ->assertJsonPath('data.editor_mode', 'flat_award_editor')
            ->assertJsonPath('data.visibility', 'admin_only')
            ->assertJsonPath('data.readiness_status', 'prototype');

        $template->refresh();

        $this->assertSame('Prototype Plaque Updated', $template->name);
        $this->assertSame('plaque', $template->template_type);
        $this->assertSame('flat_award_editor', $template->editor_mode);
        $this->assertSame('admin_only', $template->visibility);
        $this->assertSame('prototype', $template->readiness_status);
        $this->assertSame('Updated Title', data_get($template->template_payload, 'objects.0.text'));
        $this->assertSame('Updated Recipient', data_get($template->template_payload, 'objects.1.text'));
    }

    public function test_template_publish_preserves_advanced_fill_metadata_on_save_and_update(): void
    {
        $superAdmin = User::factory()->superAdmin()->create();

        $solidPayload = [
            'objects' => [[
                'type' => 'rect',
                'name' => 'board-background-fill',
                'editorRole' => 'board-background',
                'editorFillMode' => 'solid',
                'editorSolidColor' => '#EEF8FD',
                'editorSolidOpacity' => 100,
                'editorGradientType' => '',
                'editorGradientAngle' => '',
                'editorGradientStops' => [],
                'editorPatternPreset' => '',
                'editorPatternScale' => '',
                'fill' => 'rgba(238,248,253,1)',
            ]],
        ];

        $createdResponse = $this
            ->actingAs($superAdmin)
            ->postJson(route('editor.templates.store'), [
                'name' => 'Glass Solid Template',
                'description' => 'Solid glass background',
                'board_type_key' => 'glass-effect',
                'board_style_key' => 'straight-top',
                'board_size_key' => '600x1200',
                'default_finish_key' => 'light-oak',
                'template_payload' => json_encode($solidPayload),
                'pricing_data' => [
                    'default_size' => '600x1200',
                ],
            ]);

        $createdResponse->assertCreated()
            ->assertJsonPath('data.template_payload.objects.0.editorFillMode', 'solid')
            ->assertJsonPath('data.template_payload.objects.0.editorSolidColor', '#EEF8FD')
            ->assertJsonPath('data.template_payload.objects.0.editorPatternPreset', '');

        $template = Template::query()->firstOrFail();

        $gradientPayload = [
            'objects' => [[
                'type' => 'rect',
                'name' => 'board-background-fill',
                'editorRole' => 'board-background',
                'editorFillMode' => 'gradient',
                'editorSolidColor' => '#EEF8FD',
                'editorSolidOpacity' => 100,
                'editorGradientType' => 'linear',
                'editorGradientAngle' => 90,
                'editorGradientStops' => [
                    ['offset' => 0, 'color' => '#F9FDFF'],
                    ['offset' => 100, 'color' => '#C9D9E6'],
                ],
                'editorPatternPreset' => '',
                'editorPatternScale' => '',
                'fill' => [
                    'type' => 'linear',
                    'colorStops' => [],
                ],
            ]],
        ];

        $updatedResponse = $this
            ->actingAs($superAdmin)
            ->putJson(route('editor.templates.update', $template), [
                'name' => 'Glass Gradient Template',
                'description' => 'Gradient glass background',
                'board_type_key' => 'glass-effect',
                'board_style_key' => 'straight-top',
                'board_size_key' => '600x1200',
                'default_finish_key' => 'light-oak',
                'template_payload' => json_encode($gradientPayload),
                'pricing_data' => [
                    'default_size' => '600x1200',
                ],
            ]);

        $updatedResponse->assertOk()
            ->assertJsonPath('data.template_payload.objects.0.editorFillMode', 'gradient')
            ->assertJsonPath('data.template_payload.objects.0.editorGradientType', 'linear')
            ->assertJsonPath('data.template_payload.objects.0.editorPatternPreset', '');
    }

    public function test_editor_image_library_returns_shared_assets_for_authenticated_users(): void
    {
        $user = User::factory()->create();

        $image = Image::create([
            'title' => 'Shared Crest',
            'alt_text' => 'Gold crest',
            'file_path' => 'images/assets/crest.png',
        ]);

        $response = $this
            ->actingAs($user)
            ->getJson(route('editor.library.images'));

        $response->assertOk();
        $response->assertJsonFragment([
            'id' => $image->id,
            'title' => 'Shared Crest',
            'alt_text' => 'Gold crest',
            'file_path' => 'images/assets/crest.png',
        ]);
    }

    public function test_editor_publish_creates_a_slide_for_the_authenticated_user_with_preview_upload(): void
    {
        Storage::fake('public');

        $user = User::factory()->create();
        $template = Template::create([
            'name' => 'Global Template',
            'template_payload' => ['objects' => []],
            'is_global' => true,
        ]);

        $response = $this
            ->actingAs($user)
            ->post(route('editor.publish.store'), [
                'name' => 'Published Slide',
                'template_id' => $template->id,
                'duration' => 12,
                'slide_payload' => json_encode(['objects' => [['type' => 'text']]]),
                'preview_image' => UploadedFile::fake()->image('preview.png'),
            ]);

        $response->assertCreated();

        $slide = Slide::firstOrFail();

        $this->assertSame($user->id, $slide->user_id);
        $this->assertSame($template->id, $slide->template_id);
        $this->assertSame(['objects' => [['type' => 'text']]], $slide->slide_payload);
        $this->assertNotNull($slide->preview_image_path);
        $this->assertFileExists(public_path($slide->preview_image_path));
    }

    public function test_editor_publish_update_preserves_slide_owner_and_updates_payload(): void
    {
        Storage::fake('public');

        $owner = User::factory()->create();
        $slide = Slide::create([
            'user_id' => $owner->id,
            'name' => 'Original Slide',
            'slide_payload' => ['objects' => []],
        ]);

        $response = $this
            ->actingAs($owner)
            ->put(route('editor.publish.update', $slide), [
                'name' => 'Updated Slide',
                'duration' => 25,
                'slide_payload' => ['objects' => [['type' => 'rect']]],
            ]);

        $response->assertOk();

        $slide->refresh();

        $this->assertSame($owner->id, $slide->user_id);
        $this->assertSame('Updated Slide', $slide->name);
        $this->assertSame(25, $slide->duration);
        $this->assertSame(['objects' => [['type' => 'rect']]], $slide->slide_payload);
    }

    public function test_editor_publish_update_rejects_other_users_slide_updates(): void
    {
        $owner = User::factory()->create();
        $otherUser = User::factory()->create();

        $slide = Slide::create([
            'user_id' => $owner->id,
            'name' => 'Original Slide',
            'slide_payload' => ['objects' => []],
        ]);

        $response = $this
            ->actingAs($otherUser)
            ->put(route('editor.publish.update', $slide), [
                'name' => 'Blocked Update',
                'slide_payload' => json_encode(['objects' => []]),
            ]);

        $response->assertForbidden();
    }
}
