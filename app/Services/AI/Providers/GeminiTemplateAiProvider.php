<?php

namespace App\Services\AI\Providers;

class GeminiTemplateAiProvider extends OpenAiCompatibleTemplateAiProvider
{
    protected function providerKey(): string
    {
        return 'gemini';
    }
}
