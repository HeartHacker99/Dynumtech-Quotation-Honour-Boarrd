<?php

namespace Tests\Feature\Settings;

use App\Models\TemplateAiProviderSetting;
use App\Models\TemplateAiSetting;
use App\Models\User;
use App\Services\AI\ProviderHealthStore;
use App\Services\AI\TemplateAiProviderRegistry;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Cache;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class TemplateAiSettingsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'cache.default' => 'database',
        ]);

        Cache::clearResolvedInstances();
        $this->app->forgetInstance('cache');
        $this->app->forgetInstance('cache.store');
    }

    public function test_super_admin_can_view_masked_ai_provider_settings(): void
    {
        $admin = User::factory()->superAdmin()->create();

        TemplateAiSetting::current()->update([
            'router_strategy' => 'priority_failover',
            'default_provider' => 'gemini',
        ]);

        TemplateAiProviderSetting::create([
            'provider' => 'gemini',
            'enabled' => true,
            'priority' => 4,
            'model' => 'gemini-2.5-flash',
            'base_url' => 'https://generativelanguage.googleapis.com/v1beta/openai/',
            'api_key' => 'secret-gemini-key',
        ]);

        $this->actingAs($admin)
            ->get(route('export-settings.edit'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('ExportSettings/Edit')
                ->where('aiSettings.router_strategy', 'priority_failover')
                ->where('aiSettings.default_provider', 'gemini')
                ->has('aiSettings.providers')
                ->where('aiSettings.providers.2.key', 'gemini')
                ->where('aiSettings.providers.2.has_api_key', true)
                ->where('aiSettings.providers.2.model_catalog.models.1.id', 'gemini-2.5-flash-lite')
            );

        $response = $this->actingAs($admin)->get(route('export-settings.edit'));
        $response->assertDontSee('secret-gemini-key');
    }

    public function test_super_admin_can_update_ai_provider_settings_and_keys(): void
    {
        $admin = User::factory()->superAdmin()->create();

        $this->actingAs($admin)
            ->put(route('export-settings.ai.update'), $this->templateAiPayload(
                defaultProvider: 'gemini',
                enabledProvider: 'gemini',
                apiKey: 'new-secret-key',
            ))
            ->assertRedirect(route('export-settings.edit'));

        $settings = TemplateAiSetting::current();
        $provider = TemplateAiProviderSetting::query()->where('provider', 'gemini')->firstOrFail();

        $this->assertTrue($settings->enabled);
        $this->assertSame('single_provider', $settings->router_strategy);
        $this->assertSame('gemini', $settings->default_provider);
        $this->assertTrue($provider->enabled);
        $this->assertSame('gemini-2.5-flash', $provider->model);
        $this->assertSame('new-secret-key', $provider->api_key);

        $storedCiphertext = DB::table('template_ai_provider_settings')
            ->where('provider', 'gemini')
            ->value('api_key');

        $this->assertNotSame('new-secret-key', $storedCiphertext);
    }

    public function test_super_admin_can_save_gemini_flash_lite_as_a_preset_model(): void
    {
        $admin = User::factory()->superAdmin()->create();

        $this->actingAs($admin)
            ->put(route('export-settings.ai.update'), $this->templateAiPayload(
                defaultProvider: 'gemini',
                enabledProvider: 'gemini',
                apiKey: 'new-secret-key',
                geminiModel: 'gemini-2.5-flash-lite',
            ))
            ->assertRedirect(route('export-settings.edit'));

        $provider = TemplateAiProviderSetting::query()->where('provider', 'gemini')->firstOrFail();
        $resolved = app(TemplateAiProviderRegistry::class)->find('gemini');

        $this->assertSame('gemini-2.5-flash-lite', $provider->model);
        $this->assertSame('gemini-2.5-flash-lite', $resolved['model']);
    }

    public function test_super_admin_can_save_a_custom_gemini_model_id(): void
    {
        $admin = User::factory()->superAdmin()->create();

        $this->actingAs($admin)
            ->put(route('export-settings.ai.update'), $this->templateAiPayload(
                defaultProvider: 'gemini',
                enabledProvider: 'gemini',
                apiKey: 'new-secret-key',
                geminiModel: 'gemini-3.1-flash-lite',
            ))
            ->assertRedirect(route('export-settings.edit'));

        $provider = TemplateAiProviderSetting::query()->where('provider', 'gemini')->firstOrFail();
        $resolved = app(TemplateAiProviderRegistry::class)->find('gemini');

        $this->assertSame('gemini-3.1-flash-lite', $provider->model);
        $this->assertSame('gemini-3.1-flash-lite', $resolved['model']);
    }

    public function test_empty_manual_model_is_rejected_for_enabled_providers(): void
    {
        $admin = User::factory()->superAdmin()->create();

        $payload = $this->templateAiPayload(
            defaultProvider: 'gemini',
            enabledProvider: 'gemini',
            apiKey: 'new-secret-key',
            geminiModel: '   ',
        );

        $payload['providers'][2]['model'] = '   ';

        $this->actingAs($admin)
            ->put(route('export-settings.ai.update'), $payload)
            ->assertSessionHasErrors('providers.2.model');
    }

    public function test_normal_user_cannot_update_ai_settings(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->put(route('export-settings.ai.update'), $this->templateAiPayload())
            ->assertForbidden();
    }

    public function test_super_admin_can_save_ai_settings_from_the_legacy_settings_path_without_a_404(): void
    {
        $admin = User::factory()->superAdmin()->create();

        $response = $this->actingAs($admin)
            ->post('/settings/ai', array_merge($this->templateAiPayload(
                defaultProvider: 'openai',
                enabledProvider: 'openai',
                apiKey: 'openai-secret-key',
            ), [
                '_method' => 'put',
            ]));

        $response->assertRedirect(route('export-settings.edit'));

        $settings = TemplateAiSetting::current()->refresh();

        $this->assertSame('openai', $settings->default_provider);
    }

    public function test_invalid_main_provider_cannot_be_saved(): void
    {
        $admin = User::factory()->superAdmin()->create();

        $this->actingAs($admin)
            ->put(route('export-settings.ai.update'), $this->templateAiPayload(
                defaultProvider: 'not-a-real-provider',
            ))
            ->assertSessionHasErrors('default_provider');
    }

    public function test_missing_provider_config_is_reported_as_setup_needed_not_cooling_down(): void
    {
        config([
            'template_ai.providers.gemini.enabled' => true,
            'template_ai.providers.gemini.api_key' => '',
            'template_ai.providers.gemini.model' => 'gemini-2.5-flash',
            'template_ai.providers.gemini.base_url' => 'https://generativelanguage.googleapis.com/v1beta/openai/',
        ]);

        $registry = app(TemplateAiProviderRegistry::class);
        $healthStore = app(ProviderHealthStore::class);
        $healthStore->clear('gemini');

        $provider = $registry->find('gemini');

        $this->assertIsArray($provider);
        $this->assertSame('Setup Needed', $provider['status_meta']['label']);
        $this->assertFalse($healthStore->isCoolingDown($healthStore->get('gemini')));
    }

    /**
     * @return array<string, mixed>
     */
    protected function templateAiPayload(
        string $defaultProvider = 'groq',
        ?string $enabledProvider = null,
        string $apiKey = '',
        string $geminiModel = 'gemini-2.5-flash',
    ): array {
        $providers = [
            [
                'provider' => 'groq',
                'enabled' => $enabledProvider === 'groq',
                'priority' => 1,
                'model' => 'llama-3.1-8b-instant',
                'base_url' => 'https://api.groq.com/openai/v1',
                'timeout' => 60,
                'api_key' => $enabledProvider === 'groq' ? $apiKey : '',
                'clear_api_key' => false,
                'account_id' => '',
            ],
            [
                'provider' => 'cerebras',
                'enabled' => $enabledProvider === 'cerebras',
                'priority' => 2,
                'model' => 'llama-3.3-70b',
                'base_url' => 'https://api.cerebras.ai/v1',
                'timeout' => 60,
                'api_key' => $enabledProvider === 'cerebras' ? $apiKey : '',
                'clear_api_key' => false,
                'account_id' => '',
            ],
            [
                'provider' => 'gemini',
                'enabled' => $enabledProvider === 'gemini',
                'priority' => 3,
                'model' => $geminiModel,
                'base_url' => 'https://generativelanguage.googleapis.com/v1beta/openai/',
                'timeout' => 45,
                'api_key' => $enabledProvider === 'gemini' ? $apiKey : '',
                'clear_api_key' => false,
                'account_id' => '',
            ],
            [
                'provider' => 'openai',
                'enabled' => $enabledProvider === 'openai',
                'priority' => 4,
                'model' => 'gpt-4.1-mini',
                'base_url' => 'https://api.openai.com/v1',
                'timeout' => 60,
                'api_key' => $enabledProvider === 'openai' ? $apiKey : '',
                'clear_api_key' => false,
                'account_id' => '',
            ],
        ];

        return [
            'enabled' => true,
            'router_enabled' => true,
            'router_strategy' => 'single_provider',
            'max_provider_attempts' => 1,
            'default_provider' => $defaultProvider,
            'providers' => $providers,
        ];
    }
}
