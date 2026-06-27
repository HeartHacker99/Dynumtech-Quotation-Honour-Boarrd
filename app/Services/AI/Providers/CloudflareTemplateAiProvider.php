<?php

namespace App\Services\AI\Providers;

class CloudflareTemplateAiProvider extends OpenAiCompatibleTemplateAiProvider
{
    protected function providerKey(): string
    {
        return 'cloudflare';
    }

    /**
     * @param  array<string, mixed>  $provider
     * @return array<int, string>
     */
    protected function missingConfigKeys(array $provider): array
    {
        $missing = parent::missingConfigKeys($provider);

        if (! filled($provider['base_url'] ?? null) && ! filled($provider['account_id'] ?? null)) {
            $missing[] = 'CLOUDFLARE_AI_GATEWAY_URL or CLOUDFLARE_ACCOUNT_ID';
        }

        return array_values(array_unique($missing));
    }
}
