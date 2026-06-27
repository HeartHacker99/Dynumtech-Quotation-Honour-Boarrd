<?php

namespace App\Services\AI\Providers;

class CerebrasTemplateAiProvider extends OpenAiCompatibleTemplateAiProvider
{
    protected function providerKey(): string
    {
        return 'cerebras';
    }
}
