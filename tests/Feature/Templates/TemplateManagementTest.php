<?php

namespace Tests\Feature\Templates;

use App\Models\Quotation;
use App\Models\Template;
use App\Models\User;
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
                'default_finish_key' => 'jacobean',
                'pricing_form' => [
                    'default_size' => '1500x1200',
                    'sections' => [
                        [
                            'finish_key' => 'jacobean',
                            'sizes' => [
                                [
                                    'key' => '1500x1200',
                                    'label' => '1500 x 1200',
                                    'price' => 725.55,
                                    'is_poa' => false,
                                ],
                            ],
                        ],
                    ],
                ],
            ])
            ->assertRedirect(route('templates.index'));

        $template->refresh();

        $this->assertSame(725.55, data_get($template->pricing_data, 'sizes_by_finish.jacobean.1500x1200.price'));
        $this->assertSame('1500x1200', data_get($template->pricing_data, 'default_size'));

        $this->actingAs($superAdmin)
            ->getJson(route('editor.library.templates'))
            ->assertOk()
            ->assertJsonPath('data.0.pricing_data.sizes_by_finish.jacobean.1500x1200.price', 725.55);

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
                ->where('templates.0.pricing_data.sizes_by_finish.jacobean.1500x1200.price', 725.55)
            );
    }
}
