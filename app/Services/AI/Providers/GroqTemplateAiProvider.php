<?php

namespace App\Services\AI\Providers;

class GroqTemplateAiProvider extends OpenAiCompatibleTemplateAiProvider
{
    protected function providerKey(): string
    {
        return 'groq';
    }
}
