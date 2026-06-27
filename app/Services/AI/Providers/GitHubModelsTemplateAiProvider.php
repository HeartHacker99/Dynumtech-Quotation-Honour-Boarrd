<?php

namespace App\Services\AI\Providers;

class GitHubModelsTemplateAiProvider extends OpenAiCompatibleTemplateAiProvider
{
    protected function providerKey(): string
    {
        return 'github_models';
    }

    protected function endpoint(array $provider): string
    {
        return 'inference/chat/completions';
    }

    protected function headers(array $provider): array
    {
        return [
            'Authorization' => 'Bearer '.(string) $provider['api_key'],
            'Accept' => 'application/vnd.github+json',
            'X-GitHub-Api-Version' => '2026-03-10',
        ];
    }
}
