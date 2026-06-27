<?php

namespace App\Services\AI\Providers;

use App\Services\AI\Contracts\TemplateAiProvider;
use App\Services\AI\Exceptions\TemplateAiException;
use App\Services\AI\Support\ProviderErrorClassifier;
use App\Services\AI\Support\TemplateAiPromptBuilder;
use App\Services\AI\TemplateAiProviderRegistry;
use Illuminate\Http\Client\Factory as HttpFactory;
use Throwable;

abstract class OpenAiCompatibleTemplateAiProvider implements TemplateAiProvider
{
    public function __construct(
        protected HttpFactory $http,
        protected TemplateAiPromptBuilder $promptBuilder,
        protected ProviderErrorClassifier $errorClassifier,
        protected TemplateAiProviderRegistry $registry,
    ) {}

    public function generateEditorActions(array $context, string $userPrompt): array
    {
        $provider = $this->registry->find($this->providerKey());

        if (! is_array($provider)) {
            throw new TemplateAiException("Template AI provider [{$this->providerKey()}] is not configured.", 'bad_request', false);
        }

        $missing = $this->missingConfigKeys($provider);

        if ($missing !== []) {
            throw new TemplateAiException(
                "{$provider['label']} provider is not configured. Missing: ".implode(', ', $missing).'.',
                'bad_request',
                false,
            );
        }

        try {
            $response = $this->http
                ->baseUrl(rtrim((string) $provider['base_url'], '/').'/')
                ->withHeaders($this->headers($provider))
                ->withOptions($this->httpOptions($provider))
                ->acceptJson()
                ->timeout((int) ($provider['timeout'] ?? config('template_ai.request_timeout', 60)))
                ->post($this->endpoint($provider), [
                    'model' => (string) $provider['model'],
                    'temperature' => 0.2,
                    'response_format' => [
                        'type' => 'json_object',
                    ],
                    'messages' => [[
                        'role' => 'user',
                        'content' => $this->promptBuilder->build($context, $userPrompt),
                    ]],
                ])
                ->throw();
        } catch (Throwable $throwable) {
            $classified = $this->errorClassifier->classify($throwable);

            throw new TemplateAiException(
                "{$provider['label']} request failed: {$classified['message']}",
                $classified['class'],
                $classified['retryable'],
                $this->providerKey(),
                $classified['status_code'],
                $throwable,
            );
        }

        $payload = $response->json();
        $text = data_get($payload, 'choices.0.message.content');

        if (! is_string($text) || trim($text) === '') {
            throw new TemplateAiException(
                "{$provider['label']} returned an empty response.",
                'unknown',
                true,
                $this->providerKey(),
            );
        }

        $decoded = json_decode($text, true);

        if (! is_array($decoded)) {
            throw new TemplateAiException(
                "{$provider['label']} returned invalid JSON for the editor plan.",
                'unknown',
                true,
                $this->providerKey(),
            );
        }

        return is_array($decoded) ? $decoded : [];
    }

    /**
     * @param  array<string, mixed>  $provider
     * @return array<int, string>
     */
    protected function missingConfigKeys(array $provider): array
    {
        $requiredFields = is_array($provider['required_fields'] ?? null)
            ? $provider['required_fields']
            : [];
        $missing = [];

        foreach ($requiredFields as $field => $label) {
            if (! filled($provider[$field] ?? null)) {
                $missing[] = (string) $label;
            }
        }

        return $missing;
    }

    /**
     * @param  array<string, mixed>  $provider
     * @return array<string, string>
     */
    protected function headers(array $provider): array
    {
        return [
            'Authorization' => 'Bearer '.(string) $provider['api_key'],
        ];
    }

    /**
     * @param  array<string, mixed>  $provider
     * @return array<string, mixed>
     */
    protected function httpOptions(array $provider): array
    {
        $verifySsl = (bool) config('template_ai.http.verify_ssl', true);

        if (! $verifySsl && app()->isProduction()) {
            $verifySsl = true;
        }

        $caBundle = trim((string) config('template_ai.http.ca_bundle', ''));

        if ($caBundle === '') {
            $caBundle = trim((string) ini_get('openssl.cafile'));
        }

        if ($caBundle === '') {
            $caBundle = trim((string) ini_get('curl.cainfo'));
        }

        if ($caBundle !== '' && is_file($caBundle)) {
            return ['verify' => $verifySsl ? $caBundle : false];
        }

        return ['verify' => $verifySsl];
    }

    /**
     * @param  array<string, mixed>  $provider
     */
    protected function endpoint(array $provider): string
    {
        return 'chat/completions';
    }

    abstract protected function providerKey(): string;
}
