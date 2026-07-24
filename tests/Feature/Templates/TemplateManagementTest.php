<?php

namespace Tests\Feature\Templates;

use App\Models\Quotation;
use App\Models\Category;
use App\Models\Template;
use App\Models\User;
use Database\Seeders\CategorySeeder;
use Database\Seeders\MedalPrototypeTemplateSeeder;
use Database\Seeders\PlaquePrototypeTemplateSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class TemplateManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_super_admin_can_create_a_global_template_with_thumbnail(): void
    {
        Storage::fake('public');

        $superAdmin = User::factory()->superAdmin()->create();

        $response = $this
            ->actingAs($superAdmin)
            ->post(route('templates.store'), [
                'name' => 'Assembly Board',
                'description' => 'Shared honours template',
                'template_payload' => json_encode(['objects' => [['type' => 'text']]]),
                'thumbnail' => UploadedFile::fake()->image('template.png'),
            ]);

        $response->assertRedirect(route('templates.index'));

        $template = Template::firstOrFail();

        $this->assertTrue($template->is_global);
        $this->assertNull($template->user_id);
        $this->assertSame(['objects' => [['type' => 'text']]], $template->template_payload);
        $this->assertNotNull($template->thumbnail_path);
        $this->assertFileExists(public_path($template->thumbnail_path));
    }

    public function test_template_create_page_shows_hill_top_only_when_a_hill_top_preset_exists(): void
    {
        $superAdmin = User::factory()->superAdmin()->create();

        Template::create([
            'name' => 'Straight Top',
            'template_payload' => ['objects' => []],
            'is_global' => true,
            'board_type_key' => 'traditional-wooden',
            'board_style_key' => 'straight-top',
        ]);

        Template::create([
            'name' => 'Gable Top',
            'template_payload' => ['objects' => []],
            'is_global' => true,
            'board_type_key' => 'traditional-wooden',
            'board_style_key' => 'gable-top',
        ]);

        Template::create([
            'name' => 'Hill Top',
            'template_payload' => ['objects' => []],
            'is_global' => true,
            'board_type_key' => 'traditional-wooden',
            'board_style_key' => 'hill-top',
        ]);

        $this->actingAs($superAdmin)
            ->get(route('templates.create'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Templates/Create')
                ->where('templateCatalog.0.key', 'traditional-wooden')
                ->where('templateCatalog.0.styles', fn ($styles): bool => collect($styles)->pluck('key')->all() === [
                    'straight-top',
                    'gable-top',
                    'hill-top',
                ])
            );
    }

    public function test_template_create_page_hides_hill_top_when_no_hill_top_preset_exists(): void
    {
        $superAdmin = User::factory()->superAdmin()->create();

        Template::create([
            'name' => 'Straight Top',
            'template_payload' => ['objects' => []],
            'is_global' => true,
            'board_type_key' => 'traditional-wooden',
            'board_style_key' => 'straight-top',
        ]);

        Template::create([
            'name' => 'Gable Top',
            'template_payload' => ['objects' => []],
            'is_global' => true,
            'board_type_key' => 'traditional-wooden',
            'board_style_key' => 'gable-top',
        ]);

        $this->actingAs($superAdmin)
            ->get(route('templates.create'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Templates/Create')
                ->where('templateCatalog.0.key', 'traditional-wooden')
                ->where('templateCatalog.0.styles', fn ($styles): bool => collect($styles)->pluck('key')->all() === [
                    'straight-top',
                    'gable-top',
                ])
            );
    }

    public function test_template_edit_page_exposes_plaque_schema_and_editable_zones_to_admin_ui(): void
    {
        $superAdmin = User::factory()->superAdmin()->create();
        $plaque = Category::query()->firstOrCreate(
            ['slug' => 'plaque'],
            [
                'name' => 'Plaques',
                'description' => 'Prototype plaque templates.',
                'sort_order' => 4,
            ],
        );

        $template = Template::create([
            'name' => 'Prototype Plaque',
            'category_id' => $plaque->id,
            'is_global' => true,
            'template_payload' => ['objects' => []],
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
                ],
                'editableZones' => [
                    ['key' => 'title', 'label' => 'Award Title', 'type' => 'text', 'required' => true],
                    ['key' => 'recipient', 'label' => 'Recipient Name', 'type' => 'text', 'required' => true],
                ],
                'materialOptions' => ['wood', 'walnut'],
                'colorOptions' => [],
            ],
            'editable_zones' => [
                ['key' => 'title', 'label' => 'Award Title', 'type' => 'text', 'required' => true],
                ['key' => 'recipient', 'label' => 'Recipient Name', 'type' => 'text', 'required' => true],
            ],
        ]);

        $this->actingAs($superAdmin)
            ->get(route('templates.edit', $template))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Templates/Edit')
                ->where('categorySchema.plaque.slug', 'plaque')
                ->where('templateRecord.template_type', 'plaque')
                ->where('templateRecord.visibility', 'admin_only')
                ->where('templateRecord.readiness_status', 'prototype')
                ->where('templateRecord.template_schema.product', 'plaque')
                ->where('templateRecord.template_payload.objects', [])
                ->where('templateRecord.template_schema.editableZones.0.key', 'title')
                ->where('templateRecord.editable_zones.1.key', 'recipient')
            );
    }

    public function test_admin_template_update_route_preserves_plaque_schema_and_editable_zones_when_canvas_payload_changes(): void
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
            'description' => 'Before admin update',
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
        ]);

        $response = $this
            ->actingAs($superAdmin)
            ->put(route('templates.update', $template), [
                'name' => 'Prototype Plaque Updated',
                'description' => 'After admin update',
                'category_id' => $plaque->id,
                'template_payload' => json_encode([
                    'objects' => [
                        ['type' => 'textbox', 'name' => 'plaque-title', 'text' => 'Updated Admin Title'],
                        ['type' => 'textbox', 'name' => 'plaque-recipient', 'text' => 'Updated Admin Recipient'],
                    ],
                ]),
            ]);

        $response->assertRedirect(route('templates.index'));

        $template->refresh();

        $this->assertSame('Prototype Plaque Updated', $template->name);
        $this->assertSame('plaque', $template->template_type);
        $this->assertSame('flat_award_editor', $template->editor_mode);
        $this->assertSame('admin_only', $template->visibility);
        $this->assertSame('prototype', $template->readiness_status);
        $this->assertSame('Updated Admin Title', data_get($template->template_payload, 'objects.0.text'));
        $this->assertSame('Updated Admin Recipient', data_get($template->template_payload, 'objects.1.text'));
        $this->assertSame('plaque', data_get($template->template_schema, 'product'));
        $this->assertSame('title', data_get($template->template_schema, 'editableZones.0.key'));
        $this->assertSame('logo', data_get($template->editable_zones, '4.key'));
    }

    public function test_admin_template_update_route_preserves_medal_schema_and_editable_zones_when_canvas_payload_changes(): void
    {
        $superAdmin = User::factory()->superAdmin()->create();
        $medals = Category::query()->firstOrCreate(
            ['slug' => 'medals'],
            [
                'name' => 'Medals',
                'description' => 'Prototype medal templates.',
                'sort_order' => 2,
                'is_active' => true,
            ],
        );

        $template = Template::create([
            'name' => 'Round Medal',
            'description' => 'Before admin update',
            'category_id' => $medals->id,
            'template_payload' => [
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

        $response = $this
            ->actingAs($superAdmin)
            ->put(route('templates.update', $template), [
                'name' => 'Round Medal Updated',
                'description' => 'After admin update',
                'category_id' => $medals->id,
                'template_payload' => json_encode([
                    'objects' => [
                        ['type' => 'rect', 'name' => 'ribbon_left', 'fill' => '#1d3f73'],
                        ['type' => 'rect', 'name' => 'ribbon_right', 'fill' => '#1d3f73'],
                        ['type' => 'ellipse', 'name' => 'medal_body', 'fill' => '#c9a437'],
                        ['type' => 'ellipse', 'name' => 'medal_inner_ring', 'fill' => '#f3de95'],
                        ['type' => 'ellipse', 'name' => 'medal_center_badge', 'fill' => '#efe0ab'],
                        ['type' => 'rect', 'name' => 'medal_logo_placeholder', 'fill' => '#ffffff'],
                        ['type' => 'textbox', 'name' => 'medal_logo_label', 'text' => 'Updated Logo Placeholder'],
                        ['type' => 'textbox', 'name' => 'medal_title', 'text' => 'Updated Medal Title'],
                        ['type' => 'textbox', 'name' => 'medal_recipient', 'text' => 'Updated Medal Recipient'],
                        ['type' => 'textbox', 'name' => 'medal_date', 'text' => '2026'],
                    ],
                ]),
            ]);

        $response->assertRedirect(route('templates.index'));

        $template->refresh();

        $this->assertSame('Round Medal Updated', $template->name);
        $this->assertSame('medal', $template->template_type);
        $this->assertSame('medal_editor', $template->editor_mode);
        $this->assertSame('public', $template->visibility);
        $this->assertSame('production_ready', $template->readiness_status);
        $this->assertTrue($template->isPubliclyVisible());
        $this->assertSame('Updated Medal Title', data_get($template->template_payload, 'objects.7.text'));
        $this->assertSame('Updated Medal Recipient', data_get($template->template_payload, 'objects.8.text'));
        $this->assertSame('medal', data_get($template->template_schema, 'product'));
        $this->assertSame('title', data_get($template->template_schema, 'editableZones.0.key'));
        $this->assertSame('logo', data_get($template->editable_zones, '3.key'));
    }

    public function test_admin_templates_page_lists_the_seeded_prototype_plaque_template(): void
    {
        $superAdmin = User::factory()->superAdmin()->create();
        $this->seed(CategorySeeder::class);
        $this->seed(PlaquePrototypeTemplateSeeder::class);

        $this->actingAs($superAdmin)
            ->get(route('templates.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Templates/Index')
                ->where('templates.data.0.name', 'Prototype Engraved Plaque')
                ->where('templates.data.0.template_type', 'plaque')
                ->where('templates.data.0.visibility', 'admin_only')
                ->where('templates.data.0.readiness_status', 'prototype')
                ->where('templates.data.0.template_payload.objects.0.name', 'plaque-base')
                ->where('templates.data.0.can_manage', true)
            );
    }

    public function test_admin_templates_page_lists_the_seeded_prototype_medal_template(): void
    {
        $superAdmin = User::factory()->superAdmin()->create();
        $this->seed(CategorySeeder::class);
        $this->seed(MedalPrototypeTemplateSeeder::class);

        $this->actingAs($superAdmin)
            ->get(route('templates.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Templates/Index')
                ->where('templates.data', fn ($templates): bool => collect($templates)->contains(fn ($template): bool => $template['name'] === 'Round Medal' && $template['template_type'] === 'medal' && $template['visibility'] === 'public' && $template['readiness_status'] === 'production_ready'))
            );
    }

    public function test_super_admin_can_store_a_hill_top_template_using_the_canonical_board_style_key(): void
    {
        $superAdmin = User::factory()->superAdmin()->create();

        $response = $this
            ->actingAs($superAdmin)
            ->post(route('templates.store'), [
                'name' => 'Hill Top Template',
                'description' => 'Shared honours template',
                'template_payload' => json_encode(['objects' => [['type' => 'text']]]),
                'board_type_key' => 'traditional-wooden',
                'board_style_key' => 'hill-top',
            ]);

        $response->assertRedirect(route('templates.index'));

        $template = Template::query()->where('name', 'Hill Top Template')->firstOrFail();

        $this->assertSame('hill-top', $template->board_style_key);
        $this->assertTrue($template->is_global);
        $this->assertNull($template->user_id);
    }

    public function test_template_editor_route_uses_the_shared_editor_workspace_with_ai_plan_url(): void
    {
        $superAdmin = User::factory()->superAdmin()->create();

        $this->actingAs($superAdmin)
            ->get(route('editor.templates.create'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Editor/Index')
                ->where('editorConfig.mode', 'template')
                ->where('editorConfig.aiPlanUrl', route('editor.ai.plan'))
                ->where('editorConfig.scriptUrl', fn (string $url): bool => str_contains($url, '/assets/editor/runtime.js'))
            );
    }

    public function test_template_editor_route_exposes_plaque_metadata_for_plaque_templates(): void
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
            'name' => 'Prototype Engraved Plaque',
            'description' => 'Admin-only plaque prototype with editable text and logo zones.',
            'category_id' => $plaque->id,
            'template_payload' => ['objects' => []],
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
                ],
                'editableZones' => [
                    ['key' => 'title', 'label' => 'Award Title', 'type' => 'text', 'required' => true],
                    ['key' => 'recipient', 'label' => 'Recipient Name', 'type' => 'text', 'required' => true],
                ],
                'materialOptions' => ['wood', 'walnut'],
                'colorOptions' => [],
            ],
            'editable_zones' => [
                ['key' => 'title', 'label' => 'Award Title', 'type' => 'text', 'required' => true],
                ['key' => 'recipient', 'label' => 'Recipient Name', 'type' => 'text', 'required' => true],
            ],
            'product_options' => [
                'materialOptions' => ['wood', 'walnut'],
                'colorOptions' => [],
            ],
        ]);

        $this->actingAs($superAdmin)
            ->get(route('editor.templates.edit', $template))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Editor/Index')
                ->where('editorConfig.mode', 'template')
                ->where('editorConfig.initialTemplate.template_type', 'plaque')
                ->where('editorConfig.initialTemplate.editor_mode', 'flat_award_editor')
                ->where('editorConfig.initialTemplate.visibility', 'admin_only')
                ->where('editorConfig.initialTemplate.readiness_status', 'prototype')
                ->where('editorConfig.initialTemplate.template_schema.product', 'plaque')
                ->where('editorConfig.initialTemplate.template_schema.editableZones.0.key', 'title')
                ->where('editorConfig.initialTemplate.editable_zones.1.key', 'recipient')
                ->where('editorConfig.initialTemplate.product_options.materialOptions.0', 'wood')
            );
    }

    public function test_normal_user_creates_private_templates_and_only_sees_allowed_records(): void
    {
        $user = User::factory()->create();
        $otherUser = User::factory()->create();

        $globalTemplate = Template::create([
            'name' => 'Shared Template',
            'template_payload' => ['objects' => []],
            'is_global' => true,
        ]);

        $ownTemplateResponse = $this
            ->actingAs($user)
            ->post(route('templates.store'), [
                'name' => 'My House Board',
                'description' => 'Private template',
                'template_payload' => json_encode(['objects' => [['type' => 'group']]]),
            ]);

        $ownTemplateResponse->assertRedirect(route('templates.index'));

        $otherPrivateTemplate = Template::create([
            'user_id' => $otherUser->id,
            'name' => 'Other Private',
            'template_payload' => ['objects' => []],
            'is_global' => false,
        ]);

        $response = $this
            ->actingAs($user)
            ->get(route('templates.index'));

        $response->assertOk();
        $response->assertSee('Shared Template');
        $response->assertSee('My House Board');
        $response->assertDontSee('Other Private');

        $createdTemplate = Template::where('name', 'My House Board')->firstOrFail();

        $this->assertFalse($createdTemplate->is_global);
        $this->assertSame($user->id, $createdTemplate->user_id);

        $forbiddenEdit = $this
            ->actingAs($user)
            ->get(route('templates.edit', $globalTemplate));

        $forbiddenEdit->assertForbidden();

        $forbiddenOther = $this
            ->actingAs($user)
            ->get(route('templates.edit', $otherPrivateTemplate));

        $forbiddenOther->assertForbidden();
    }

    public function test_super_admin_can_update_private_templates_without_changing_scope(): void
    {
        $superAdmin = User::factory()->superAdmin()->create();
        $owner = User::factory()->create();

        $template = Template::create([
            'user_id' => $owner->id,
            'name' => 'Private Board',
            'description' => 'Before update',
            'template_payload' => ['objects' => []],
            'is_global' => false,
        ]);

        $response = $this
            ->actingAs($superAdmin)
            ->put(route('templates.update', $template), [
                'name' => 'Private Board Updated',
                'description' => 'After update',
                'template_payload' => json_encode(['objects' => [['type' => 'rect']]]),
            ]);

        $response->assertRedirect(route('templates.index'));

        $template->refresh();

        $this->assertFalse($template->is_global);
        $this->assertSame($owner->id, $template->user_id);
        $this->assertSame('Private Board Updated', $template->name);
        $this->assertSame(['objects' => [['type' => 'rect']]], $template->template_payload);
    }

    public function test_template_reordering_swaps_records_within_the_same_scope_only(): void
    {
        $user = User::factory()->create();
        $globalTemplate = Template::create([
            'name' => 'Global Board',
            'template_payload' => ['objects' => []],
            'is_global' => true,
        ]);

        $first = Template::create([
            'user_id' => $user->id,
            'name' => 'First Private',
            'template_payload' => ['objects' => []],
            'is_global' => false,
        ]);

        $second = Template::create([
            'user_id' => $user->id,
            'name' => 'Second Private',
            'template_payload' => ['objects' => []],
            'is_global' => false,
        ]);

        $response = $this
            ->actingAs($user)
            ->patch(route('templates.reorder', $second), [
                'direction' => 'up',
            ]);

        $response->assertRedirect();

        $this->assertSame(1, $second->refresh()->order_column);
        $this->assertSame(2, $first->refresh()->order_column);
        $this->assertSame(1, $globalTemplate->refresh()->order_column);
    }

    public function test_normal_user_cannot_delete_shared_templates(): void
    {
        $user = User::factory()->create();
        $globalTemplate = Template::create([
            'name' => 'Shared Template',
            'template_payload' => ['objects' => []],
            'is_global' => true,
        ]);

        $response = $this
            ->actingAs($user)
            ->delete(route('templates.destroy', $globalTemplate));

        $response->assertForbidden();
        $this->assertDatabaseHas('templates', ['id' => $globalTemplate->id]);
    }

    public function test_super_admin_can_delete_a_template_and_sees_a_success_message(): void
    {
        $superAdmin = User::factory()->superAdmin()->create();
        $template = Template::create([
            'name' => 'Delete Me',
            'template_payload' => ['objects' => []],
            'is_global' => true,
        ]);

        $response = $this
            ->actingAs($superAdmin)
            ->delete(route('templates.destroy', $template));

        $response->assertRedirect(route('templates.index'));
        $response->assertSessionHas('status', 'Template deleted successfully.');
        $this->assertSoftDeleted('templates', ['id' => $template->id]);

        $this->actingAs($superAdmin)
            ->get(route('templates.index'))
            ->assertOk()
            ->assertSee('Template deleted successfully.');
    }

    public function test_template_delete_redirects_back_to_the_current_templates_page(): void
    {
        $superAdmin = User::factory()->superAdmin()->create();
        $template = Template::create([
            'name' => 'Delete With Pagination',
            'template_payload' => ['objects' => []],
            'is_global' => true,
        ]);

        $response = $this
            ->actingAs($superAdmin)
            ->delete(route('templates.destroy', $template), [
                'return_to' => '/templates?page=3&search=hill+top',
            ]);

        $response->assertRedirect('/templates?page=3&search=hill+top');
        $response->assertSessionHas('status', 'Template deleted successfully.');
        $this->assertSoftDeleted('templates', ['id' => $template->id]);
    }

    public function test_template_delete_ignores_external_return_urls(): void
    {
        $superAdmin = User::factory()->superAdmin()->create();
        $template = Template::create([
            'name' => 'Delete Safely',
            'template_payload' => ['objects' => []],
            'is_global' => true,
        ]);

        $response = $this
            ->actingAs($superAdmin)
            ->delete(route('templates.destroy', $template), [
                'return_to' => 'https://example.com/templates',
            ]);

        $response->assertRedirect(route('templates.index'));
        $this->assertSoftDeleted('templates', ['id' => $template->id]);
    }

    public function test_admin_managed_template_pricing_updates_editor_library_and_quotation_totals(): void
    {
        $superAdmin = User::factory()->superAdmin()->create();

        $template = Template::create([
            'name' => 'Traditional Board',
            'description' => 'Before pricing refresh',
            'template_payload' => ['objects' => []],
            'is_global' => true,
            'board_type_key' => 'traditional-wooden',
            'board_style_key' => 'straight-top',
            'default_finish_key' => 'jacobean',
            'pricing_data' => [
                'sizes_by_finish' => [
                    'jacobean' => [
                        '1200x1200' => ['label' => '1200 x 1200', 'price' => 577.52],
                    ],
                ],
                'default_size' => '1200x1200',
            ],
        ]);

        $this->actingAs($superAdmin)
            ->put(route('templates.update', $template), [
                'name' => 'Traditional Board',
                'description' => 'Updated pricing',
                'template_payload' => json_encode(['objects' => []]),
                'board_type_key' => 'traditional-wooden',
                'board_style_key' => 'straight-top',
                'board_size_key' => '1500x1200',
                'width_mm' => 1500,
                'height_mm' => 1200,
                'variant_size_key' => '1500x1200',
                'variant_size_label' => '1500mm × 1200mm',
                'default_finish_key' => 'jacobean',
                'price' => 725.55,
                'price_on_application' => false,
            ])
            ->assertRedirect(route('templates.index'));

        $template->refresh();

        $this->assertSame(1500, $template->width_mm);
        $this->assertSame(1200, $template->height_mm);
        $this->assertSame('1500x1200', $template->variant_size_key);
        $this->assertSame('1500mm × 1200mm', $template->variant_size_label);
        $this->assertSame(725.55, data_get($template->pricing_data, 'sizes.1500x1200.price'));
        $this->assertSame('1500x1200', data_get($template->pricing_data, 'default_size'));

        $this->actingAs($superAdmin)
            ->getJson(route('editor.library.templates'))
            ->assertOk()
            ->assertJsonPath('data.0.variant_size_key', '1500x1200')
            ->assertJsonPath('data.0.price', 725.55);

        $this->actingAs($superAdmin)
            ->post(route('quotations.store'), [
                'template_id' => $template->id,
                'customer_name' => 'Jane Client',
                'status' => 'draft',
                'board_type_key' => 'traditional-wooden',
                'board_style_key' => 'straight-top',
                'finish_key' => 'jacobean',
                'size_key' => '1500x1200',
                'extras' => [],
            ])
            ->assertRedirect(route('quotations.index'));

        $quotation = Quotation::query()->latest('id')->firstOrFail();

        $this->assertSame('725.55', $quotation->base_total);
        $this->assertSame('725.55', $quotation->total);

        $this->actingAs($superAdmin)
            ->get(route('quotations.create'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Quotations/Create')
                ->where('templates.0.variant_size_key', '1500x1200')
                ->where('templates.0.price', 725.55)
            );
    }
}
