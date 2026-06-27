<?php

namespace App\Services\AI\Editor;

class HonourBoardPlanValidator
{
    public function __construct(
        protected AiPlanValidator $aiPlanValidator,
    ) {}

    /**
     * @param  array<string, mixed>  $plan
     * @param  array<string, mixed>  $context
     * @param  array<string, mixed>  $intent
     * @return array{valid:bool,errors:array<int,string>,warnings:array<int,string>}
     */
    public function validate(array $plan, array $context, array $intent, string $prompt): array
    {
        $result = $this->aiPlanValidator->validate($plan, $context, $prompt);

        return [
            'valid' => $result['valid'],
            'errors' => $result['errors'],
            'warnings' => $result['warnings'],
        ];
    }

    /**
     * @param  array<string, mixed>  $validation
     * @param  array<string, mixed>  $invalidPlan
     */
    public function buildRetryPrompt(string $prompt, array $validation, array $invalidPlan = [], array $context = []): string
    {
        return $this->aiPlanValidator->buildRetryPrompt($prompt, $validation, $invalidPlan, $context);
    }

    /**
     * @param  array<string, mixed>  $plan
     * @param  array<string, mixed>  $context
     * @return array<string, mixed>|null
     */
    public function coerceTargetlessStyleResponse(array $plan, array $context, string $prompt): ?array
    {
        return $this->aiPlanValidator->coerceTargetlessStyleResponse($plan, $context, $prompt);
    }
}
