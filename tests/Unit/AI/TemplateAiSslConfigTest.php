<?php

namespace Tests\Unit\AI;

use App\Services\AI\Contracts\TemplateAiProvider;
use App\Services\AI\Providers\OpenAiCompatibleTemplateAiProvider;
use App\Services\AI\Support\ProviderErrorClassifier;
use App\Services\AI\Support\TemplateAiPromptBuilder;
use App\Services\AI\TemplateAiProviderRegistry;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Factory as HttpFactory;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class TemplateAiSslConfigTest extends TestCase
{
    use RefreshDatabase;

    public function test_template_ai_config_parses_false_as_boolean_false(): void
    {
        $config = $this->loadTemplateAiConfig('false');

        $this->assertFalse($config['http']['verify_ssl']);
    }

    public function test_template_ai_config_parses_true_as_boolean_true(): void
    {
        $config = $this->loadTemplateAiConfig('true');

        $this->assertTrue($config['http']['verify_ssl']);
    }

    public function test_open_ai_compatible_provider_uses_verify_false_when_disabled_locally(): void
    {
        config([
            'template_ai.http.verify_ssl' => false,
            'template_ai.http.ca_bundle' => '',
        ]);

        $provider = $this->makeProvider();
        $options = $this->readHttpOptions($provider);

        $this->assertSame(['verify' => false], $options);
    }

    public function test_open_ai_compatible_provider_uses_verify_true_by_default(): void
    {
        config([
            'template_ai.http.verify_ssl' => true,
            'template_ai.http.ca_bundle' => '',
        ]);

        $provider = $this->makeProvider();
        $options = $this->readHttpOptions($provider);

        $this->assertSame(['verify' => true], $options);
    }

    public function test_gemini_provider_sends_the_saved_model_id_in_the_request_payload(): void
    {
        config([
            'template_ai.providers.gemini.enabled' => true,
            'template_ai.providers.gemini.api_key' => 'gemini-secret',
            'template_ai.providers.gemini.model' => 'gemini-3.1-flash-lite',
            'template_ai.providers.gemini.base_url' => 'https://generativelanguage.googleapis.com/v1beta/openai',
            'template_ai.providers.gemini.timeout' => 15,
        ]);

        Http::fake([
            'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions' => Http::response([
                'choices' => [
                    [
                        'message' => [
                            'content' => '{"summary":"ok","actions":[],"warnings":[]}',
                        ],
                    ],
                ],
            ]),
        ]);

        $provider = $this->makeProvider();
        $response = $provider->generateEditorActions([], 'Create a simple board.');

        $this->assertSame('ok', $response['summary']);

        Http::assertSent(function ($request): bool {
            $payload = json_decode($request->body(), true);

            return is_array($payload)
                && ($payload['model'] ?? null) === 'gemini-3.1-flash-lite';
        });
    }

    protected function makeProvider(): TemplateAiSslProbeProvider
    {
        return new TemplateAiSslProbeProvider(
            app(HttpFactory::class),
            app(TemplateAiPromptBuilder::class),
            app(ProviderErrorClassifier::class),
            app(TemplateAiProviderRegistry::class),
        );
    }

    /**
     * @param  array<string, mixed>  $config
     */
    protected function readHttpOptions(TemplateAiSslProbeProvider $provider): array
    {
        $reflection = new \ReflectionMethod($provider, 'httpOptions');
        $reflection->setAccessible(true);

        return $reflection->invoke($provider, [
            'key' => 'groq',
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    protected function loadTemplateAiConfig(string $value): array
    {
        $previous = [
            'env' => getenv('AI_HTTP_VERIFY_SSL'),
            'server' => $_SERVER['AI_HTTP_VERIFY_SSL'] ?? null,
            'env_array' => $_ENV['AI_HTTP_VERIFY_SSL'] ?? null,
        ];

        putenv('AI_HTTP_VERIFY_SSL='.$value);
        $_SERVER['AI_HTTP_VERIFY_SSL'] = $value;
        $_ENV['AI_HTTP_VERIFY_SSL'] = $value;

        try {
            /** @var array<string, mixed> $config */
            $config = require base_path('config/template_ai.php');

            return $config;
        } finally {
            if ($previous['env'] === false || $previous['env'] === null) {
                putenv('AI_HTTP_VERIFY_SSL');
            } else {
                putenv('AI_HTTP_VERIFY_SSL='.$previous['env']);
            }

            if ($previous['server'] === null) {
                unset($_SERVER['AI_HTTP_VERIFY_SSL']);
            } else {
                $_SERVER['AI_HTTP_VERIFY_SSL'] = $previous['server'];
            }

            if ($previous['env_array'] === null) {
                unset($_ENV['AI_HTTP_VERIFY_SSL']);
            } else {
                $_ENV['AI_HTTP_VERIFY_SSL'] = $previous['env_array'];
            }
        }
    }
}

class TemplateAiSslProbeProvider extends OpenAiCompatibleTemplateAiProvider implements TemplateAiProvider
{
    protected function providerKey(): string
    {
        return 'gemini';
    }
}
