<?php

namespace Tests\Feature\Editor;

use App\Models\Image;
use App\Models\Slide;
use App\Models\Template;
use App\Models\User;
use Database\Seeders\HonourBoardTemplateSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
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

        $sizes = Template::query()
            ->where('board_type_key', 'traditional-wooden')
            ->where('board_style_key', 'straight-top')
            ->orderBy('board_size_key')
            ->pluck('board_size_key')
            ->all();

        $this->assertContains('600x1200', $sizes);
        $this->assertContains('1200x1200', $sizes);
        $this->assertContains('1500x1200', $sizes);
        $this->assertContains('1800x1200', $sizes);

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
            'name' => 'Straight Top 1800',
        ]);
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
