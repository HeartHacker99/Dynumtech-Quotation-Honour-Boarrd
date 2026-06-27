<?php

namespace App\Services\AI\Providers;

class OpenAiTemplateAiProvider extends OpenAiCompatibleTemplateAiProvider
{
    protected function providerKey(): string
    {
        return 'openai';
    }
}
