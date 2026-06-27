<?php

namespace App\Services\AI;

use App\Services\AI\Contracts\TemplateAiProvider;
use App\Services\AI\Exceptions\TemplateAiException;
use Illuminate\Contracts\Container\Container;

class TemplateAiProviderManager
{
    public function __construct(
        protected Container $container,
        protected TemplateAiProviderRegistry $registry,
    ) {}

    public function resolve(?string $provider = null): TemplateAiProvider
    {
        $providerName = $provider ?: $this->registry->routerSettings()['default_provider'];

        if (! is_string($providerName) || $providerName === '') {
            $providerName = $this->registry->resolveDefaultProvider();
        }

        $driverClass = $this->registry->find($providerName)['driver'] ?? null;

        if (! is_string($driverClass) || $driverClass === '') {
            throw new TemplateAiException("Template AI provider [{$providerName}] is not configured.");
        }

        $provider = $this->container->make($driverClass);

        if (! $provider instanceof TemplateAiProvider) {
            throw new TemplateAiException("Template AI provider [{$providerName}] is invalid.");
        }

        return $provider;
    }
}
