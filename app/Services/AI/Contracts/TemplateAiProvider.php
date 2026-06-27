<?php

namespace App\Services\AI\Contracts;

interface TemplateAiProvider
{
    /**
     * @param  array<string, mixed>  $context
     * @return array<string, mixed>
     */
    public function generateEditorActions(array $context, string $userPrompt): array;
}
