<?php

namespace Tests\Feature\Editor;

use App\Models\Template;
use App\Models\TemplateAiSetting;
use App\Models\User;
use App\Services\AI\Contracts\TemplateAiProvider;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Tests\TestCase;

class TemplateAiPlanningTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'cache.default' => 'database',
            'template_ai.mock_mode' => false,
        ]);

        Cache::clearResolvedInstances();
        $this->app->forgetInstance('cache');
        $this->app->forgetInstance('cache.store');
    }

    public function test_editor_ai_plan_accepts_a_fabric_patch_for_all_text_colour_changes(): void
    {
        ColorAllTextFabricPatchProvider::reset();
        $this->configureAiProvider('color-fabric-patch', ColorAllTextFabricPatchProvider::class);

        $user = User::factory()->create();
        $this->createTemplate($user);

        $response = $this->actingAs($user)->postJson(route('editor.ai.plan'), [
            'prompt' => 'change all text colour to red',
            'snapshot' => $this->baseSnapshot([
                'text_objects' => [
                    ['target' => 'title-main', 'name' => 'title-main', 'text' => 'Academic Excellence', 'editor_role' => 'title-main'],
                    ['target' => 'footer-copy', 'name' => 'footer-copy', 'text' => 'Presented by the school', 'editor_role' => 'footer'],
                ],
                'shape_objects' => [
                    ['target' => 'board-background', 'name' => 'board-background', 'editor_role' => 'board-background'],
                    ['target' => 'column-divider-1', 'name' => 'column-divider-1', 'editor_role' => 'divider'],
                ],
            ]),
        ]);

        $response->assertOk();
        $response->assertJsonPath('ok', true);
        $response->assertJsonPath('data.response_type', 'fabric_patch');
        $response->assertJsonPath('data.provider_used', 'color-fabric-patch');
        $response->assertJsonPath('data.patch.0.op', 'set_props_by_selector');
        $response->assertJsonPath('data.patch.0.selector.type', 'all_text');
        $response->assertJsonPath('data.patch.0.props.fill', '#FF0000');
        $response->assertJsonPath('message', 'Changed all text color to red.');

        $this->assertSame(1, ColorAllTextFabricPatchProvider::$calls);
    }

    public function test_editor_ai_plan_accepts_generated_winner_data_as_a_fabric_patch(): void
    {
        GeneratedWinnersFabricPatchProvider::reset();
        $this->configureAiProvider('generated-winners', GeneratedWinnersFabricPatchProvider::class);

        $user = User::factory()->create();
        $this->createTemplate($user);

        $response = $this->actingAs($user)->postJson(route('editor.ai.plan'), [
            'prompt' => 'Add winners from 2018 to 2024.',
            'snapshot' => $this->baseSnapshot([
                'text_objects' => [
                    ['target' => 'title-main', 'name' => 'title-main', 'text' => 'Academic Excellence', 'editor_role' => 'title-main'],
                ],
            ]),
        ]);

        $response->assertOk();
        $response->assertJsonPath('ok', true);
        $response->assertJsonPath('data.response_type', 'fabric_patch');
        $response->assertJsonPath('data.provider_used', 'generated-winners');
        $response->assertJsonPath('data.patch.0.op', 'add_object');
        $response->assertJsonPath('data.patch.0.object.type', 'textbox');
        $response->assertJsonPath('data.patch.0.object.text', "2018  Amelia Hughes\n2019  Oliver Bennett\n2020  Charlotte Reed\n2021  Ethan Parker\n2022  Isla Morgan\n2023  Noah Collins\n2024  Grace Turner");
        $response->assertJsonPath('code', null);
        $this->assertSame(1, GeneratedWinnersFabricPatchProvider::$calls);
    }

    public function test_editor_ai_plan_repairs_an_empty_first_response_and_applies_the_second(): void
    {
        RepairingFabricPatchProvider::reset();
        $this->configureAiProvider('repairing-fabric-patch', RepairingFabricPatchProvider::class, 2);

        $user = User::factory()->create();
        $this->createTemplate($user);

        $response = $this->actingAs($user)->postJson(route('editor.ai.plan'), [
            'prompt' => 'create a modern board',
            'snapshot' => $this->baseSnapshot([
                'text_objects' => [
                    ['target' => 'title-main', 'name' => 'title-main', 'text' => 'Academic Excellence', 'editor_role' => 'title-main'],
                ],
            ]),
        ]);

        $response->assertOk();
        $response->assertJsonPath('ok', true);
        $response->assertJsonPath('data.response_type', 'fabric_patch');
        $response->assertJsonPath('data.provider_used', 'repairing-fabric-patch');
        $response->assertJsonPath('data.provider_repair_used', true);
        $response->assertJsonPath('data.patch.0.op', 'set_props');
        $response->assertJsonPath('data.patch.0.target', 'title-main');
        $response->assertJsonPath('data.patch.0.props.fill', '#FF0000');

        $this->assertSame(2, RepairingFabricPatchProvider::$calls);
        $this->assertCount(2, RepairingFabricPatchProvider::$prompts);
        $this->assertStringContainsString('cannot be applied to Fabric.js', RepairingFabricPatchProvider::$prompts[1]);
        $this->assertStringContainsString('Return only corrected JSON', RepairingFabricPatchProvider::$prompts[1]);
        $this->assertStringContainsString('fabric_patch', RepairingFabricPatchProvider::$prompts[1]);
    }

    public function test_editor_ai_plan_falls_back_to_a_deterministic_action_plan_after_two_empty_patch_responses(): void
    {
        EmptyPatchFabricPatchProvider::reset();
        $this->configureAiProvider('empty-fabric-patch', EmptyPatchFabricPatchProvider::class, 2);

        $user = User::factory()->create();
        $this->createTemplate($user);

        $response = $this->actingAs($user)->postJson(route('editor.ai.plan'), [
            'prompt' => 'delete this template and create a premium glass board',
            'snapshot' => $this->baseSnapshot([
                'text_objects' => [
                    ['target' => 'title-main', 'name' => 'title-main', 'text' => 'Academic Excellence', 'editor_role' => 'title-main'],
                ],
            ]),
        ]);

        $response->assertOk();
        $response->assertJsonPath('ok', true);
        $response->assertJsonPath('data.response_type', 'action_plan');
        $response->assertJsonPath('data.actions.0.type', 'create_template_from_scratch');
        $response->assertJsonPath('data.actions.0.board_profile', 'straight-top');
        $response->assertJsonPath('data.actions.0.board_type_key', 'traditional-wooden');
        $response->assertJsonPath('data.actions.0.entries.0.year', '2018');
        $response->assertJsonPath('data.actions.0.entries.0.name', 'Winner Name');
        $response->assertJsonPath('data.rejected_reason', null);
        $response->assertJsonPath('data.ai_execution_source', 'deterministic_fallback');
        $this->assertSame(2, EmptyPatchFabricPatchProvider::$calls);
    }

    public function test_editor_ai_plan_returns_deterministic_fallback_for_unknown_action_types_after_repair_attempts(): void
    {
        UnsupportedActionPlanProvider::reset();
        $this->configureAiProvider('unsupported-action-plan', UnsupportedActionPlanProvider::class, 2);

        $user = User::factory()->create();
        $this->createTemplate($user);

        $response = $this->actingAs($user)->postJson(route('editor.ai.plan'), [
            'prompt' => 'create a board',
            'snapshot' => $this->baseSnapshot(),
        ]);

        $response->assertOk();
        $response->assertJsonPath('ok', true);
        $response->assertJsonPath('data.response_type', 'action_plan');
        $response->assertJsonPath('data.rejected_reason', null);
        $response->assertJsonPath('data.ai_execution_source', 'deterministic_fallback');
        $response->assertJsonPath('data.actions.0.type', 'create_template_from_scratch');
        $this->assertSame(2, UnsupportedActionPlanProvider::$calls);
    }

    public function test_editor_ai_plan_creates_a_board_from_a_follow_up_generation_prompt_without_clarification(): void
    {
        UnsupportedActionPlanProvider::reset();
        $this->configureAiProvider('unsupported-action-plan', UnsupportedActionPlanProvider::class, 2);

        $user = User::factory()->create();
        $this->createTemplate($user);

        $response = $this->actingAs($user)->postJson(route('editor.ai.plan'), [
            'prompt' => 'yes please just generate it',
            'snapshot' => $this->baseSnapshot(),
        ]);

        $response->assertOk();
        $response->assertJsonPath('ok', true);
        $response->assertJsonPath('data.response_type', 'action_plan');
        $response->assertJsonMissingPath('data.needs_clarification');
        $response->assertJsonPath('data.actions.0.type', 'create_template_from_scratch');
    }

    public function test_editor_ai_plan_changes_existing_title_text_without_clarification(): void
    {
        UnsupportedActionPlanProvider::reset();
        $this->configureAiProvider('unsupported-action-plan', UnsupportedActionPlanProvider::class, 2);

        $user = User::factory()->create();
        $this->createTemplate($user);

        $response = $this->actingAs($user)->postJson(route('editor.ai.plan'), [
            'prompt' => 'make the title bold',
            'snapshot' => $this->baseSnapshot([
                'text_objects' => [
                    ['target' => 'title-main', 'name' => 'title-main', 'text' => 'Academic Excellence', 'editor_role' => 'title-main'],
                    ['target' => 'footer-copy', 'name' => 'footer-copy', 'text' => 'Presented by the school', 'editor_role' => 'footer'],
                ],
            ]),
        ]);

        $response->assertOk();
        $response->assertJsonPath('ok', true);
        $response->assertJsonPath('data.response_type', 'action_plan');
        $response->assertJsonPath('data.actions.0.type', 'update_text');
        $response->assertJsonPath('data.actions.0.target', 'title-main');
    }

    public function test_editor_ai_plan_recovers_the_misspelled_board_profile_change_prompt(): void
    {
        UnsupportedActionPlanProvider::reset();
        $this->configureAiProvider('unsupported-action-plan', UnsupportedActionPlanProvider::class, 2);

        $user = User::factory()->create();
        $this->createTemplate($user);

        $response = $this->actingAs($user)->postJson(route('editor.ai.plan'), [
            'prompt' => 'change the shape to streight top and the text should be there, dont change the text only change the background shape to streight top',
            'snapshot' => $this->baseSnapshot([
                'board_type_key' => 'glass-effect',
                'board_style_key' => 'hill-top',
                'finish_key' => 'clear',
                'text_objects' => [
                    ['target' => 'title-main', 'name' => 'title-main', 'text' => 'Academic Excellence', 'editor_role' => 'title-main'],
                ],
            ]),
        ]);

        $response->assertOk();
        $response->assertJsonPath('ok', true);
        $response->assertJsonPath('data.response_type', 'action_plan');
        $response->assertJsonPath('data.actions.0.type', 'set_board_profile');
        $response->assertJsonPath('data.actions.0.value', 'straight-top');
        $this->assertNotSame('', trim((string) $response->json('message')));
        $this->assertSame(2, UnsupportedActionPlanProvider::$calls);
    }

    public function test_editor_ai_plan_updates_all_text_colour_without_clarification(): void
    {
        UnsupportedActionPlanProvider::reset();
        $this->configureAiProvider('unsupported-action-plan', UnsupportedActionPlanProvider::class, 2);

        $user = User::factory()->create();
        $this->createTemplate($user);

        $response = $this->actingAs($user)->postJson(route('editor.ai.plan'), [
            'prompt' => 'change all text to blue',
            'snapshot' => $this->baseSnapshot([
                'text_objects' => [
                    ['target' => 'title-main', 'name' => 'title-main', 'text' => 'Academic Excellence', 'editor_role' => 'title-main'],
                    ['target' => 'footer-copy', 'name' => 'footer-copy', 'text' => 'Presented by the school', 'editor_role' => 'footer'],
                ],
            ]),
        ]);

        $response->assertOk();
        $response->assertJsonPath('ok', true);
        $this->assertContains($response->json('data.response_type'), ['fabric_patch', 'action_plan', 'selector_action_list']);
        $this->assertContains($response->json('data.actions.0.type'), ['set_fill', 'update_text']);
    }

    public function test_editor_ai_plan_updates_divider_colour_as_an_action_plan_without_clarification(): void
    {
        UnsupportedActionPlanProvider::reset();
        $this->configureAiProvider('unsupported-action-plan', UnsupportedActionPlanProvider::class, 2);

        $user = User::factory()->create();
        $this->createTemplate($user);

        $response = $this->actingAs($user)->postJson(route('editor.ai.plan'), [
            'prompt' => 'change line colour to blue',
            'snapshot' => $this->baseSnapshot([
                'shape_objects' => [
                    ['target' => 'board-background', 'name' => 'editable-board-background', 'editor_role' => 'board-background'],
                    ['target' => 'column-divider-1', 'name' => 'column-divider-1', 'editor_role' => 'divider'],
                ],
            ]),
        ]);

        $response->assertOk();
        $response->assertJsonPath('ok', true);
        $response->assertJsonPath('data.response_type', 'action_plan');
        $response->assertJsonPath('data.operation_mode', 'style_existing');
        $response->assertJsonPath('data.actions.0.type', 'set_stroke');
        $this->assertContains($response->json('data.actions.0.target'), ['board-divider', 'column-divider-1']);
        $response->assertJsonPath('data.summary', 'Update the divider line colour.');
    }

    public function test_editor_ai_plan_supports_gable_board_shape_prompts_without_an_api_key(): void
    {
        TemplateAiSetting::current()->update([
            'enabled' => true,
            'mock_mode' => false,
            'router_enabled' => true,
            'router_strategy' => 'priority_failover',
            'default_provider' => 'groq',
        ]);

        $user = User::factory()->create();
        $this->createTemplate($user);

        $response = $this->actingAs($user)->postJson(route('editor.ai.plan'), [
            'prompt' => 'Show same content on gable board',
            'snapshot' => $this->baseSnapshot([
                'text_objects' => [
                    ['target' => 'title-main', 'name' => 'title-main', 'text' => 'Academic Excellence', 'editor_role' => 'title-main'],
                    ['target' => 'title-sub', 'name' => 'title-sub', 'text' => 'Celebrating achievement', 'editor_role' => 'title-sub'],
                ],
                'shape_objects' => [
                    ['target' => 'board-background', 'name' => 'editable-board-background', 'editor_role' => 'board-background'],
                ],
            ]),
        ]);

        $response->assertOk();
        $response->assertJsonPath('ok', true);
        $response->assertJsonPath('data.response_type', 'action_plan');
        $response->assertJsonPath('data.actions.0.type', 'set_board_profile');
        $response->assertJsonPath('data.actions.0.value', 'gable-top');
    }

    public function test_editor_ai_plan_supports_explicit_column_title_prompts_without_an_api_key(): void
    {
        TemplateAiSetting::current()->update([
            'enabled' => true,
            'mock_mode' => false,
            'router_enabled' => true,
            'router_strategy' => 'priority_failover',
            'default_provider' => 'groq',
        ]);

        $user = User::factory()->create();
        $this->createTemplate($user);

        $response = $this->actingAs($user)->postJson(route('editor.ai.plan'), [
            'prompt' => 'Add column titles: Winner, Year, Notes',
            'snapshot' => $this->baseSnapshot([
                'text_objects' => [
                    ['target' => 'column-heading-1', 'name' => 'column-heading-1', 'text' => 'Column 1', 'editor_role' => 'column-heading'],
                    ['target' => 'column-heading-2', 'name' => 'column-heading-2', 'text' => 'Column 2', 'editor_role' => 'column-heading'],
                    ['target' => 'column-heading-3', 'name' => 'column-heading-3', 'text' => 'Column 3', 'editor_role' => 'column-heading'],
                ],
                'shape_objects' => [
                    ['target' => 'board-background', 'name' => 'editable-board-background', 'editor_role' => 'board-background'],
                ],
            ]),
        ]);

        $response->assertOk();
        $response->assertJsonPath('ok', true);
        $response->assertJsonPath('data.response_type', 'action_plan');
        $response->assertJsonPath('data.ai_execution_source', 'deterministic_fallback');
        $response->assertJsonPath('data.actions.0.type', 'update_text');
        $response->assertJsonPath('data.actions.0.target', 'column-heading-1');
        $response->assertJsonPath('data.actions.0.text', 'Winner');
        $response->assertJsonPath('data.actions.1.target', 'column-heading-2');
        $response->assertJsonPath('data.actions.1.text', 'Year');
        $response->assertJsonPath('data.actions.2.target', 'column-heading-3');
        $response->assertJsonPath('data.actions.2.text', 'Notes');
    }

    public function test_editor_ai_plan_supports_logo_arrangement_prompts_with_an_existing_logo_without_confirmation(): void
    {
        TemplateAiSetting::current()->update([
            'enabled' => true,
            'mock_mode' => false,
            'router_enabled' => true,
            'router_strategy' => 'priority_failover',
            'default_provider' => 'groq',
        ]);

        $user = User::factory()->create();
        $this->createTemplate($user);

        $response = $this->actingAs($user)->postJson(route('editor.ai.plan'), [
            'prompt' => 'Add my logo either side of title',
            'snapshot' => $this->baseSnapshot([
                'has_logo' => true,
                'text_objects' => [
                    ['target' => 'title-main', 'name' => 'title-main', 'text' => 'Academic Excellence', 'editor_role' => 'title-main'],
                ],
                'shape_objects' => [
                    ['target' => 'board-background', 'name' => 'editable-board-background', 'editor_role' => 'board-background'],
                    ['target' => 'printed-logo', 'name' => 'printed-logo', 'editor_role' => 'printed-logo'],
                ],
            ]),
        ]);

        $response->assertOk();
        $response->assertJsonPath('ok', true);
        $response->assertJsonPath('data.response_type', 'action_plan');
        $response->assertJsonPath('data.ai_execution_source', 'deterministic_fallback');
        $response->assertJsonPath('data.actions.0.type', 'add_logo_placeholder');
        $response->assertJsonPath('data.actions.0.mode', 'either_side_of_title');
        $response->assertJsonPath('data.requires_confirmation', false);
    }

    public function test_editor_ai_plan_supports_explicit_winner_name_and_year_prompts_without_an_api_key(): void
    {
        TemplateAiSetting::current()->update([
            'enabled' => true,
            'mock_mode' => false,
            'router_enabled' => true,
            'router_strategy' => 'priority_failover',
            'default_provider' => 'groq',
        ]);

        $user = User::factory()->create();
        $this->createTemplate($user);

        $response = $this->actingAs($user)->postJson(route('editor.ai.plan'), [
            'prompt' => 'Add new name John Smith 2024 to first column',
            'snapshot' => $this->baseSnapshot([
                'text_objects' => [
                    ['target' => 'column-heading-1', 'name' => 'column-heading-1', 'text' => 'Winner', 'editor_role' => 'column-heading'],
                    ['target' => 'column-heading-2', 'name' => 'column-heading-2', 'text' => 'Year', 'editor_role' => 'column-heading'],
                    ['target' => 'column-heading-3', 'name' => 'column-heading-3', 'text' => 'Notes', 'editor_role' => 'column-heading'],
                    ['target' => 'names-column-1', 'name' => 'names-column-1', 'text' => 'Winner Name', 'editor_role' => 'winner-name-column'],
                    ['target' => 'years-column-1', 'name' => 'years-column-1', 'text' => '2024', 'editor_role' => 'winner-year-column'],
                ],
                'shape_objects' => [
                    ['target' => 'board-background', 'name' => 'editable-board-background', 'editor_role' => 'board-background'],
                ],
            ]),
        ]);

        $response->assertOk();
        $response->assertJsonPath('ok', true);
        $response->assertJsonPath('data.response_type', 'action_plan');
        $response->assertJsonPath('data.ai_execution_source', 'deterministic_fallback');
        $response->assertJsonPath('data.actions.0.type', 'append_board_entries');
        $response->assertJsonPath('data.actions.0.column', 1);
        $response->assertJsonPath('data.actions.0.value.entries.0.name', 'John Smith');
        $response->assertJsonPath('data.actions.0.value.entries.0.year', '2024');
    }

    public function test_editor_ai_plan_accepts_full_canvas_json_for_a_new_board(): void
    {
        FullCanvasJsonFabricPatchProvider::reset();
        $this->configureAiProvider('canvas-fabric-patch', FullCanvasJsonFabricPatchProvider::class);

        $user = User::factory()->create();
        $this->createTemplate($user);

        $response = $this->actingAs($user)->postJson(route('editor.ai.plan'), [
            'prompt' => 'create a premium glass school principals honour board from 2000 to 2025',
            'snapshot' => $this->baseSnapshot(),
        ]);

        $response->assertOk();
        $response->assertJsonPath('ok', true);
        $response->assertJsonPath('data.response_type', 'full_canvas_json');
        $response->assertJsonPath('data.mode', 'replace_canvas');
        $response->assertJsonPath('data.provider_used', 'canvas-fabric-patch');
        $response->assertJsonPath('data.canvas_json.version', '5.5.0');
        $response->assertJsonPath('data.canvas_json.objects.0.type', 'textbox');
        $this->assertSame(1, FullCanvasJsonFabricPatchProvider::$calls);
    }

    public function test_editor_ai_plan_supports_arbitrary_template_targets_without_fixed_column_assumptions(): void
    {
        ArbitraryTemplateFabricPatchProvider::reset();
        $this->configureAiProvider('arbitrary-template', ArbitraryTemplateFabricPatchProvider::class);

        $user = User::factory()->create();
        $this->createTemplate($user);

        $response = $this->actingAs($user)->postJson(route('editor.ai.plan'), [
            'prompt' => 'change this custom board layout',
            'snapshot' => $this->baseSnapshot([
                'text_objects' => [
                    ['target' => 'hero-title', 'name' => 'hero-title', 'text' => 'Custom Board', 'editor_role' => 'title-main'],
                    ['target' => 'hero-subtitle', 'name' => 'hero-subtitle', 'text' => 'Celebrating success', 'editor_role' => 'title-sub'],
                ],
                'shape_objects' => [
                    ['target' => 'board-background', 'name' => 'board-background', 'editor_role' => 'board-background'],
                ],
            ]),
        ]);

        $response->assertOk();
        $response->assertJsonPath('ok', true);
        $response->assertJsonPath('data.response_type', 'fabric_patch');
        $response->assertJsonPath('data.patch.0.target', 'hero-title');
        $response->assertJsonPath('data.patch.0.props.fill', '#222222');
        $response->assertJsonPath('data.patch.1.target', 'hero-subtitle');
        $response->assertJsonPath('data.patch.1.props.fill', '#444444');
        $this->assertSame(1, ArbitraryTemplateFabricPatchProvider::$calls);
    }

    protected function configureAiProvider(string $providerKey, string $driverClass, int $maxAttempts = 1): void
    {
        config([
            'template_ai.default_provider' => $providerKey,
            'template_ai.mock_mode' => false,
            "template_ai.providers.{$providerKey}.driver" => $driverClass,
            "template_ai.providers.{$providerKey}.enabled" => true,
            "template_ai.providers.{$providerKey}.priority" => 1,
            "template_ai.providers.{$providerKey}.supports_json_object" => true,
        ]);

        TemplateAiSetting::current()->update([
            'enabled' => true,
            'mock_mode' => false,
            'router_enabled' => true,
            'router_strategy' => 'priority_failover',
            'max_provider_attempts' => $maxAttempts,
            'default_provider' => $providerKey,
        ]);

        $this->app->forgetInstance(\App\Services\AI\TemplateAiProviderRegistry::class);
        $this->app->forgetInstance(\App\Services\AI\TemplateAiProviderManager::class);
        $this->app->forgetInstance(\App\Services\AI\ProviderRouter::class);
        $this->app->forgetInstance(\App\Services\AI\ProviderHealthStore::class);
        $this->app->forgetInstance(\App\Services\AI\ProviderStatsStore::class);
    }

    protected function createTemplate(User $user): Template
    {
        return Template::create([
            'user_id' => $user->id,
            'name' => 'Private Template',
            'board_type_key' => 'traditional-wooden',
            'board_style_key' => 'straight-top',
            'default_finish_key' => 'jacobean-dark-oak',
            'template_payload' => ['objects' => []],
            'is_global' => false,
        ]);
    }

    protected function baseSnapshot(array $overrides = []): array
    {
        return array_merge([
            'mode' => 'public',
            'board_type_key' => 'traditional-wooden',
            'board_style_key' => 'straight-top',
            'finish_key' => 'jacobean-dark-oak',
            'size_key' => '1200x1200',
            'text_objects' => [],
            'shape_objects' => [],
            'semantic_objects' => [],
        ], $overrides);
    }
}

class ColorAllTextFabricPatchProvider implements TemplateAiProvider
{
    public static int $calls = 0;

    public static function reset(): void
    {
        self::$calls = 0;
    }

    public function generateEditorActions(array $context, string $userPrompt): array
    {
        self::$calls++;

        return [
            'contract_version' => 2,
            'response_type' => 'fabric_patch',
            'mode' => 'edit_canvas',
            'summary' => 'Changed all text color to red.',
            'patch' => [
                [
                    'op' => 'set_props_by_selector',
                    'selector' => ['type' => 'all_text'],
                    'props' => ['fill' => '#FF0000'],
                ],
            ],
            'warnings' => [],
        ];
    }
}

class GeneratedWinnersFabricPatchProvider implements TemplateAiProvider
{
    public static int $calls = 0;

    public static function reset(): void
    {
        self::$calls = 0;
    }

    public function generateEditorActions(array $context, string $userPrompt): array
    {
        self::$calls++;

        return [
            'contract_version' => 2,
            'response_type' => 'fabric_patch',
            'mode' => 'edit_canvas',
            'summary' => 'Added dummy winners from 2018 to 2024.',
            'patch' => [
                [
                    'op' => 'add_object',
                    'object' => [
                        'type' => 'textbox',
                        'text' => "2018  Amelia Hughes\n2019  Oliver Bennett\n2020  Charlotte Reed\n2021  Ethan Parker\n2022  Isla Morgan\n2023  Noah Collins\n2024  Grace Turner",
                        'left' => 100,
                        'top' => 400,
                        'fontSize' => 16,
                        'fill' => '#000000',
                    ],
                ],
            ],
            'warnings' => [],
        ];
    }
}

class RepairingFabricPatchProvider implements TemplateAiProvider
{
    public static int $calls = 0;

    /** @var array<int, string> */
    public static array $prompts = [];

    public static function reset(): void
    {
        self::$calls = 0;
        self::$prompts = [];
    }

    public function generateEditorActions(array $context, string $userPrompt): array
    {
        self::$calls++;
        self::$prompts[] = $userPrompt;

        if (self::$calls === 1) {
            return [
                'contract_version' => 2,
                'response_type' => 'fabric_patch',
                'mode' => 'edit_canvas',
                'summary' => 'Change the board.',
                'patch' => [],
                'warnings' => [],
            ];
        }

        return [
            'contract_version' => 2,
            'response_type' => 'fabric_patch',
            'mode' => 'edit_canvas',
            'summary' => 'Changed the title color to red.',
            'patch' => [
                [
                    'op' => 'set_props',
                    'target' => 'title-main',
                    'props' => ['fill' => '#FF0000'],
                ],
            ],
            'warnings' => [],
        ];
    }
}

class EmptyPatchFabricPatchProvider implements TemplateAiProvider
{
    public static int $calls = 0;

    public static function reset(): void
    {
        self::$calls = 0;
    }

    public function generateEditorActions(array $context, string $userPrompt): array
    {
        self::$calls++;

        return [
            'contract_version' => 2,
            'response_type' => 'fabric_patch',
            'mode' => 'edit_canvas',
            'summary' => 'No usable patch.',
            'patch' => [],
            'warnings' => [],
        ];
    }
}

class FullCanvasJsonFabricPatchProvider implements TemplateAiProvider
{
    public static int $calls = 0;

    public static function reset(): void
    {
        self::$calls = 0;
    }

    public function generateEditorActions(array $context, string $userPrompt): array
    {
        self::$calls++;

        return [
            'contract_version' => 2,
            'response_type' => 'full_canvas_json',
            'mode' => 'replace_canvas',
            'summary' => 'Created a new board.',
            'canvas_json' => [
                'version' => '5.5.0',
                'objects' => [
                    [
                        'type' => 'textbox',
                        'text' => 'Premium Glass Honour Board',
                    ],
                ],
            ],
            'warnings' => [],
        ];
    }
}

class ArbitraryTemplateFabricPatchProvider implements TemplateAiProvider
{
    public static int $calls = 0;

    public static function reset(): void
    {
        self::$calls = 0;
    }

    public function generateEditorActions(array $context, string $userPrompt): array
    {
        self::$calls++;
        $textTargets = array_values(array_filter(
            is_array($context['current_state']['text_objects'] ?? null) ? $context['current_state']['text_objects'] : [],
            static fn (mixed $object): bool => is_array($object) && filled($object['target'] ?? null),
        ));
        $firstTarget = (string) ($textTargets[0]['target'] ?? 'hero-title');
        $secondTarget = (string) ($textTargets[1]['target'] ?? 'hero-subtitle');

        return [
            'contract_version' => 2,
            'response_type' => 'fabric_patch',
            'mode' => 'edit_canvas',
            'summary' => 'Updated the custom layout.',
            'patch' => [
                [
                    'op' => 'set_props',
                    'target' => $firstTarget,
                    'props' => ['fill' => '#222222'],
                ],
                [
                    'op' => 'set_props',
                    'target' => $secondTarget,
                    'props' => ['fill' => '#444444'],
                ],
            ],
            'warnings' => [],
        ];
    }
}

class UnsupportedActionPlanProvider implements TemplateAiProvider
{
    public static int $calls = 0;

    public static function reset(): void
    {
        self::$calls = 0;
    }

    public function generateEditorActions(array $context, string $userPrompt): array
    {
        self::$calls++;

        return [
            'contract_version' => 2,
            'response_type' => 'action_plan',
            'mode' => 'edit_canvas',
            'summary' => 'Unsupported action type.',
            'actions' => [
                [
                    'type' => 'create_canvas',
                    'board_profile' => 'straight-top',
                ],
            ],
            'warnings' => [],
        ];
    }
}
