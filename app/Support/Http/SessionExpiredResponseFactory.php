<?php

namespace App\Support\Http;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class SessionExpiredResponseFactory
{
    public function render(Request $request, string $message): JsonResponse|RedirectResponse
    {
        $isInertiaRequest = $request->header('X-Inertia') === 'true';

        if (($request->expectsJson() || $request->ajax()) && ! $isInertiaRequest) {
            return response()->json([
                'ok' => false,
                'code' => 'session_expired',
                'message' => $message,
            ], 419);
        }

        if ($isInertiaRequest) {
            return redirect()
                // Inertia submits non-GET requests with XHR. Use 303 so the browser
                // retries the login redirect as a GET instead of replaying the PUT.
                ->guest(route('login'), 303)
                ->with('status', $message);
        }

        return back()->with('error', $message);
    }
}
