<?php

namespace Tests\Feature\Templates;

use App\Models\Category;
use App\Models\Template;
use App\Models\User;
use Database\Seeders\CategoryTemplateSeeder;
use Database\Seeders\MedalPrototypeTemplateSeeder;
use Database\Seeders\PublicCatalogTemplateSeeder;
use Database\Seeders\PlaquePrototypeTemplateSeeder;
use Database\Seeders\CategorySeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ProductTemplateV2FoundationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(CategorySeeder::class);
    }

    public function test_template_helpers_recognize_public_production_ready_metadata(): void
    {
        $template = new Template([
            'is_active' => true,
            'visibility' => 'public',
            'readiness_status' => 'production_ready',
            'editor_mode' => 'honor_board_editor',
        ]);

        $this->assertTrue($template->isProductionReady());
        $this->assertTrue($template->isPubliclyVisible());
        $this->assertTrue($template->usesEditorMode('honor_board_editor'));
    }

    public function test_publicly_visible_scope_excludes_non_public_states_and_inactive_templates(): void
    {
        $honourBoards = Category::query()->where('slug', 'honour-boards')->firstOrFail();

        Template::create([
            'name' => 'Visible Template',
            'category_id' => $honourBoards->id,
            'template_payload' => ['objects' => []],
            'template_type' => 'honor_board',
            'editor_mode' => 'honor_board_editor',
            'visibility' => 'public',
            'readiness_status' => 'production_ready',
            'is_active' => true,
        ]);

        Template::create([
            'name' => 'Prototype Template',
            'category_id' => $honourBoards->id,
            'template_payload' => ['objects' => []],
            'template_type' => 'honor_board',
            'editor_mode' => 'honor_board_editor',
            'visibility' => 'public',
            'readiness_status' => 'prototype',
            'is_active' => true,
        ]);

        Template::create([
            'name' => 'Internal Review Template',
            'category_id' => $honourBoards->id,
            'template_payload' => ['objects' => []],
            'template_type' => 'honor_board',
            'editor_mode' => 'honor_board_editor',
            'visibility' => 'public',
            'readiness_status' => 'internal_review',
            'is_active' => true,
        ]);

        Template::create([
            'name' => 'Hidden Template',
            'category_id' => $honourBoards->id,
            'template_payload' => ['objects' => []],
            'template_type' => 'honor_board',
            'editor_mode' => 'honor_board_editor',
            'visibility' => 'hidden',
            'readiness_status' => 'production_ready',
            'is_active' => true,
        ]);

        Template::create([
            'name' => 'Admin Only Template',
            'category_id' => $honourBoards->id,
            'template_payload' => ['objects' => []],
            'template_type' => 'honor_board',
            'editor_mode' => 'honor_board_editor',
            'visibility' => 'admin_only',
            'readiness_status' => 'production_ready',
            'is_active' => true,
        ]);

        Template::create([
            'name' => 'Inactive Template',
            'category_id' => $honourBoards->id,
            'template_payload' => ['objects' => []],
            'template_type' => 'honor_board',
            'editor_mode' => 'honor_board_editor',
            'visibility' => 'public',
            'readiness_status' => 'production_ready',
            'is_active' => false,
        ]);

        $visibleNames = Template::query()->publiclyVisible()->pluck('name')->all();

        $this->assertSame(['Visible Template'], $visibleNames);
    }

    public function test_backend_can_create_a_prototype_plaque_template_with_schema_and_editable_zones(): void
    {
        $admin = User::factory()->superAdmin()->create();
        $plaque = Category::query()->where('slug', 'plaque')->firstOrFail();

        $response = $this->actingAs($admin)->post(route('templates.store'), [
            'name' => 'Prototype Plaque',
            'category_id' => $plaque->id,
            'template_payload' => json_encode(['objects' => []]),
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
                    ['key' => 'logo', 'label' => 'Logo', 'type' => 'image', 'required' => false],
                ],
                'materialOptions' => ['wood', 'black_wood', 'walnut', 'gold_plate', 'silver_plate'],
                'colorOptions' => [],
            ],
            'editable_zones' => [
                ['key' => 'title', 'label' => 'Award Title', 'type' => 'text', 'required' => true],
                ['key' => 'recipient', 'label' => 'Recipient Name', 'type' => 'text', 'required' => true],
                ['key' => 'message', 'label' => 'Message', 'type' => 'text', 'required' => false],
                ['key' => 'date', 'label' => 'Date / Year', 'type' => 'text', 'required' => false],
                ['key' => 'logo', 'label' => 'Logo', 'type' => 'image', 'required' => false],
            ],
            'product_options' => [
                'materialOptions' => ['wood', 'black_wood', 'walnut', 'gold_plate', 'silver_plate'],
                'colorOptions' => [],
            ],
        ]);

        $response->assertRedirect(route('templates.index'));

        $template = Template::query()->where('name', 'Prototype Plaque')->firstOrFail();

        $this->assertSame('plaque', $template->template_type);
        $this->assertSame('flat_award_editor', $template->editor_mode);
        $this->assertSame('admin_only', $template->visibility);
        $this->assertSame('prototype', $template->readiness_status);
        $this->assertTrue($template->is_active);
        $this->assertFalse($template->isPubliclyVisible());
        $this->assertSame([
            ['key' => 'title', 'label' => 'Award Title', 'type' => 'text', 'required' => true],
            ['key' => 'recipient', 'label' => 'Recipient Name', 'type' => 'text', 'required' => true],
            ['key' => 'message', 'label' => 'Message', 'type' => 'text', 'required' => false],
            ['key' => 'date', 'label' => 'Date / Year', 'type' => 'text', 'required' => false],
            ['key' => 'logo', 'label' => 'Logo', 'type' => 'image', 'required' => false],
        ], $template->editable_zones);
        $this->assertSame('plaque', data_get($template->template_schema, 'product'));
        $this->assertSame('flat_award_editor', data_get($template->template_schema, 'editorMode'));
        $this->assertTrue($admin->is_super_admin);
    }

    public function test_seeded_prototype_plaque_template_contains_real_canvas_payload(): void
    {
        $this->seed(PlaquePrototypeTemplateSeeder::class);

        $template = Template::query()
            ->where('legacy_template_key', 'plaque-template:prototype-engraved-01')
            ->firstOrFail();

        $this->assertSame('plaque', $template->template_type);
        $this->assertSame('flat_award_editor', $template->editor_mode);
        $this->assertSame('admin_only', $template->visibility);
        $this->assertSame('prototype', $template->readiness_status);
        $this->assertTrue($template->is_active);
        $this->assertFalse($template->isPubliclyVisible());
        $this->assertCount(8, $template->template_payload['objects']);
        $this->assertSame('rect', $template->template_payload['objects'][0]['type']);
        $this->assertSame('plaque-base', $template->template_payload['objects'][0]['name']);
        $this->assertSame('textbox', $template->template_payload['objects'][2]['type']);
        $this->assertSame('plaque-title', $template->template_payload['objects'][2]['name']);
        $this->assertSame('plaque-logo-placeholder', $template->template_payload['objects'][6]['name']);
        $this->assertSame('plaque-logo-label', $template->template_payload['objects'][7]['name']);
        $this->assertSame('plaque', data_get($template->template_schema, 'product'));
        $this->assertSame('plaque-title', data_get($template->template_schema, 'editableZones.0.object_name'));
        $this->assertSame('logo', data_get($template->editable_zones, '4.type'));
        $this->assertSame(5, count($template->editable_zones));
        $this->assertSame('body', data_get($template->template_payload, 'objects.0.preview3d.role'));
        $this->assertTrue((bool) data_get($template->template_payload, 'objects.0.preview3d.render'));
        $this->assertSame('helper', data_get($template->template_payload, 'objects.7.preview3d.role'));
        $this->assertFalse((bool) data_get($template->template_payload, 'objects.7.preview3d.render'));
    }

    public function test_seeded_public_medal_templates_contain_real_vector_canvas_payloads(): void
    {
        $this->seed(MedalPrototypeTemplateSeeder::class);
        $templates = Template::query()
            ->with('category:id,slug')
            ->where('category_id', Category::query()->where('slug', 'medals')->value('id'))
            ->where('visibility', 'public')
            ->where('readiness_status', 'production_ready')
            ->orderBy('order_column')
            ->get();

        $this->assertCount(3, $templates);
        $this->assertSame(['Round Medal', 'Shield Medal', 'Star Medal'], $templates->pluck('name')->all());

        foreach ($templates as $template) {
            $objects = data_get($template->template_payload, 'objects', []);
            $schemaZones = data_get($template->template_schema, 'editableZones', []);

            $this->assertSame('medal', $template->template_type);
            $this->assertSame('medal_editor', $template->editor_mode);
            $this->assertSame('public', $template->visibility);
            $this->assertSame('production_ready', $template->readiness_status);
            $this->assertTrue($template->is_active);
            $this->assertTrue($template->isPubliclyVisible());
            $this->assertCount(10, $objects);
            $this->assertSame(0, collect($objects)->where('type', 'image')->count());
            $this->assertSame(
                ['ribbon_left', 'ribbon_right', 'medal_body', 'medal_inner_ring', 'medal_center_badge', 'medal_logo_placeholder', 'medal_logo_label', 'medal_title', 'medal_recipient', 'medal_date'],
                collect($objects)->pluck('name')->all(),
            );
            $this->assertSame('body', data_get($objects, '2.preview3d.role'));
            $this->assertSame('text', data_get($objects, '7.preview3d.role'));
            $this->assertSame('helper', data_get($objects, '6.preview3d.role'));
            $this->assertFalse((bool) data_get($objects, '6.preview3d.render'));
            $this->assertSame(
                ['title', 'recipient', 'date', 'logo', 'center_badge'],
                collect($template->editable_zones)->pluck('key')->all(),
            );
            $this->assertSame(
                ['medal_title', 'medal_recipient', 'medal_date', 'medal_logo_placeholder', 'medal_center_badge'],
                collect($schemaZones)->pluck('object_name')->all(),
            );
        }
    }

    public function test_seeded_public_catalog_templates_contain_real_vector_canvas_payloads(): void
    {
        $this->seed(PublicCatalogTemplateSeeder::class);

        $publicPlaques = Template::query()
            ->with('category:id,slug')
            ->whereHas('category', fn ($query) => $query->where('slug', 'plaque'))
            ->publiclyVisible()
            ->orderBy('order_column')
            ->get();

        $publicTrophies = Template::query()
            ->with('category:id,slug')
            ->whereHas('category', fn ($query) => $query->where('slug', 'trophies'))
            ->publiclyVisible()
            ->orderBy('order_column')
            ->get();

        $publicAwards = Template::query()
            ->with('category:id,slug')
            ->whereHas('category', fn ($query) => $query->where('slug', 'awards'))
            ->publiclyVisible()
            ->orderBy('order_column')
            ->get();

        $this->assertCount(2, $publicPlaques);
        $this->assertCount(2, $publicTrophies);
        $this->assertCount(2, $publicAwards);

        $this->assertSame(['Classic Engraved Plaque', 'Modern Presentation Plaque'], $publicPlaques->pluck('name')->all());
        $this->assertSame(['Classic Cup Trophy', 'Shield Champion Trophy'], $publicTrophies->pluck('name')->all());
        $this->assertSame(['Crystal Prism Award', 'Prestige Star Award'], $publicAwards->pluck('name')->all());

        foreach ($publicPlaques->concat($publicTrophies)->concat($publicAwards) as $template) {
            $objects = data_get($template->template_payload, 'objects', []);
            $schemaZones = data_get($template->template_schema, 'editableZones', []);
            $labelName = match (true) {
                str_contains($template->name, 'Plaque') => 'plaque_logo_label',
                str_contains($template->name, 'Trophy') => 'trophy_logo_label',
                default => 'award_logo_label',
            };
            $labelObject = collect($objects)->firstWhere('name', $labelName);

            $this->assertSame('public', $template->visibility);
            $this->assertSame('production_ready', $template->readiness_status);
            $this->assertTrue($template->is_active);
            $this->assertTrue($template->isPubliclyVisible());
            $this->assertGreaterThan(0, count($objects));
            $this->assertSame(0, collect($objects)->where('type', 'image')->count());
            $this->assertSame(0, collect($objects)->where('type', 'group')->count());
            $this->assertNotEmpty($schemaZones);
            $this->assertSame('body', data_get($objects, '0.preview3d.role'));
            $this->assertNotEmpty(data_get($objects, '2.preview3d'));
            $this->assertNotNull($labelObject);
            $this->assertSame('helper', data_get($labelObject, 'preview3d.role'));
            $this->assertFalse((bool) data_get($labelObject, 'preview3d.render'));
        }

        $this->assertSame(
            ['plaque_base', 'plaque_plate', 'plaque_title', 'plaque_recipient', 'plaque_message', 'plaque_date', 'plaque_logo_placeholder', 'plaque_logo_label'],
            collect($publicPlaques->firstOrFail()->template_payload['objects'])->pluck('name')->all(),
        );
        $this->assertSame(
            ['trophy_cup', 'trophy_handle_left', 'trophy_handle_right', 'trophy_stem', 'trophy_base', 'trophy_plate', 'trophy_logo_placeholder', 'trophy_logo_label', 'trophy_title', 'trophy_recipient', 'trophy_date'],
            collect($publicTrophies->firstOrFail()->template_payload['objects'])->pluck('name')->all(),
        );
        $this->assertSame(
            ['award_body', 'award_panel', 'award_accent', 'award_logo_placeholder', 'award_logo_label', 'award_title', 'award_recipient', 'award_date'],
            collect($publicAwards->firstOrFail()->template_payload['objects'])->pluck('name')->all(),
        );

        $this->assertSame(
            ['title', 'recipient', 'message', 'date', 'logo'],
            collect($publicPlaques->firstOrFail()->editable_zones)->pluck('key')->all(),
        );
        $this->assertSame(
            ['title', 'recipient', 'date', 'logo'],
            collect($publicTrophies->firstOrFail()->editable_zones)->pluck('key')->all(),
        );
        $this->assertSame(
            ['title', 'recipient', 'date', 'logo'],
            collect($publicAwards->firstOrFail()->editable_zones)->pluck('key')->all(),
        );
    }

    public function test_legacy_seeded_image_templates_are_deleted_and_not_recreated(): void
    {
        $medals = Category::query()->where('slug', 'medals')->firstOrFail();
        $awards = Category::query()->where('slug', 'awards')->firstOrFail();

        foreach ([
            [$medals->id, 'category-template:legacy-medal'],
            [$awards->id, 'legacy-category-template:legacy-award'],
        ] as [$categoryId, $legacyKey]) {
            Template::query()->create([
                'category_id' => $categoryId,
                'name' => 'Legacy seeded artwork',
                'legacy_template_key' => $legacyKey,
                'is_global' => true,
                'visibility' => 'admin_only',
                'readiness_status' => 'prototype',
                'is_active' => true,
                'order_column' => 1,
                'template_payload' => [
                    'width' => 800,
                    'height' => 600,
                    'objects' => [['type' => 'image', 'name' => 'product-artwork']],
                ],
            ]);
        }

        $userTemplate = Template::query()->create([
            'category_id' => $medals->id,
            'name' => 'Client medal design',
            'is_global' => false,
            'visibility' => 'hidden',
            'readiness_status' => 'prototype',
            'is_active' => true,
            'order_column' => 2,
            'template_payload' => ['objects' => []],
        ]);

        $this->seed(CategoryTemplateSeeder::class);
        $this->seed(CategoryTemplateSeeder::class);

        $this->assertSame(0, Template::withTrashed()->where('legacy_template_key', 'like', '%category-template:%')->count());
        $this->assertTrue(Template::query()->whereKey($userTemplate)->exists());
    }

    public function test_plaque_template_rejects_duplicate_editable_zone_keys(): void
    {
        $admin = User::factory()->superAdmin()->create();
        $plaque = Category::query()->where('slug', 'plaque')->first();

        $this->assertNotNull($plaque);

        $response = $this->actingAs($admin)->post(route('templates.store'), [
            'name' => 'Invalid Plaque',
            'category_id' => $plaque->id,
            'template_payload' => json_encode(['objects' => []]),
            'template_type' => 'plaque',
            'editor_mode' => 'flat_award_editor',
            'visibility' => 'admin_only',
            'readiness_status' => 'prototype',
            'is_active' => true,
            'template_schema' => [
                'version' => 1,
                'product' => 'plaque',
                'editorMode' => 'flat_award_editor',
                'editableZones' => [
                    ['key' => 'title', 'label' => 'Title', 'type' => 'text', 'required' => true],
                    ['key' => 'title', 'label' => 'Duplicate Title', 'type' => 'text', 'required' => false],
                ],
            ],
            'editable_zones' => [
                ['key' => 'title', 'label' => 'Title', 'type' => 'text', 'required' => true],
                ['key' => 'title', 'label' => 'Duplicate Title', 'type' => 'text', 'required' => false],
            ],
        ]);

        $response->assertSessionHasErrors(['editable_zones.1.key']);
    }

    public function test_plaque_template_rejects_invalid_editable_zone_types(): void
    {
        $admin = User::factory()->superAdmin()->create();
        $plaque = Category::query()->where('slug', 'plaque')->firstOrFail();

        $response = $this->actingAs($admin)->post(route('templates.store'), [
            'name' => 'Invalid Plaque Type',
            'category_id' => $plaque->id,
            'template_payload' => json_encode(['objects' => []]),
            'template_type' => 'plaque',
            'editor_mode' => 'flat_award_editor',
            'visibility' => 'admin_only',
            'readiness_status' => 'prototype',
            'is_active' => true,
            'template_schema' => [
                'version' => 1,
                'product' => 'plaque',
                'editorMode' => 'flat_award_editor',
                'editableZones' => [
                    ['key' => 'title', 'label' => 'Title', 'type' => 'number', 'required' => true],
                ],
            ],
            'editable_zones' => [
                ['key' => 'title', 'label' => 'Title', 'type' => 'number', 'required' => true],
            ],
        ]);

        $response->assertSessionHasErrors(['editable_zones.0.type']);
    }
}
