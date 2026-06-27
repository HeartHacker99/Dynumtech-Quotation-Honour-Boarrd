<?php

namespace App\Http\Controllers;

use App\Services\AI\ProviderModelDiscoveryService;
use App\Services\AI\TemplateAiProviderRegistry;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TemplateAiProviderModelController extends Controller
{
    public function show(
        Request $request,
        string $provider,
        TemplateAiProviderRegistry $registry,
        ProviderModelDiscoveryService $modelDiscovery,
    ): JsonResponse {
        abort_unless((bool) $request->user()?->is_super_admin, 403);
        abort_unless($registry->find($provider), 404);

        return response()->json([
            'provider' => $provider,
            'catalog' => $modelDiscovery->getCatalog($provider),
        ]);
    }

    public function refresh(
        Request $request,
        string $provider,
        TemplateAiProviderRegistry $registry,
        ProviderModelDiscoveryService $modelDiscovery,
    ): JsonResponse {
        abort_unless((bool) $request->user()?->is_super_admin, 403);
        abort_unless($registry->find($provider), 404);

        return response()->json([
            'provider' => $provider,
            'catalog' => $modelDiscovery->getCatalog($provider, true),
        ]);
    }
}
