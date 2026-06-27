<?php

namespace App\Http\Controllers\Editor;

use App\Http\Controllers\Controller;
use App\Http\Requests\PlanTemplateAiRequest;
use App\Services\AI\Editor\TemplateAiPlanner;
use Illuminate\Http\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use Throwable;

class EditorAiPlanController extends Controller
{
    public function __invoke(
        PlanTemplateAiRequest $request,
        TemplateAiPlanner $templateAiPlanner,
    ): JsonResponse {
        try {
            $validated = $request->validated();
            $planned = $templateAiPlanner->plan(
                $request->user(),
                (string) $validated['prompt'],
                is_array($validated['snapshot'] ?? null) ? $validated['snapshot'] : [],
            );
        } catch (Throwable $throwable) {
            report($throwable);

            return response()->json([
                'ok' => false,
                'code' => 'ai_processing_failed',
                'message' => 'AI could not complete this request. Please try again.',
            ], Response::HTTP_INTERNAL_SERVER_ERROR);
        }

        $failureCategory = (string) ($planned['failure_category'] ?? '');

        $rejectedReason = $planned['rejected_reason'] ?? null;
        $rejected = $rejectedReason !== null;
        $status = Response::HTTP_UNPROCESSABLE_ENTITY;
        $message = $this->clientMessage($planned, $rejectedReason);

        if ($rejected && $failureCategory === 'provider_failure') {
            $status = Response::HTTP_SERVICE_UNAVAILABLE;
        }

        return response()->json([
            'ok' => ! $rejected,
            'code' => $planned['code'] ?? null,
            'message' => $message,
            'data' => $planned,
        ], $rejected
            ? $status
            : Response::HTTP_OK);
    }

    /**
     * @param  array<string, mixed>  $planned
     */
    protected function clientMessage(array $planned, mixed $rejectedReason): string
    {
        foreach ([$planned['message'] ?? null, $planned['summary'] ?? null, $rejectedReason] as $candidate) {
            if (is_string($candidate) && trim($candidate) !== '') {
                return trim($candidate);
            }
        }

        return 'I could not safely turn that into a board change.';
    }
}
