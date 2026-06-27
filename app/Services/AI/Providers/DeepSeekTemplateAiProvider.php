<?php

namespace App\Services\AI\Providers;

class DeepSeekTemplateAiProvider extends OpenAiCompatibleTemplateAiProvider
{
    protected function providerKey(): string
    {
        return 'deepseek';
    }
}
