<?php

use App\Http\Middleware\EnsureUserIsActive;
use App\Http\Middleware\HandleAppearance;
use App\Http\Middleware\HandleInertiaRequests;
use App\Support\Http\SessionExpiredResponseFactory;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Exceptions\PostTooLargeException;
use Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->encryptCookies(except: ['appearance', 'sidebar_state']);

        $middleware->web(append: [
            HandleAppearance::class,
            EnsureUserIsActive::class,
            HandleInertiaRequests::class,
            AddLinkHeadersForPreloadedAssets::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->render(function (PostTooLargeException $exception, $request) {
            $message = 'The export upload is too large. Please reduce the artwork size and try again.';
            $isInertiaRequest = $request->header('X-Inertia') === 'true';

            if (($request->expectsJson() || $request->ajax()) && ! $isInertiaRequest) {
                return response()->json([
                    'ok' => false,
                    'code' => 'upload_too_large',
                    'message' => $message,
                ], 413);
            }

            return back()->with('error', $message);
        });

        $exceptions->render(function (HttpExceptionInterface $exception, $request) {
            if ($exception->getStatusCode() !== 419) {
                return null;
            }

            $message = 'Your session has expired. Please refresh the page and try again.';

            if (($request->expectsJson() || $request->ajax()) && $request->header('X-Inertia') !== 'true') {
                return response()->json([
                    'ok' => false,
                    'code' => 'session_expired',
                    'message' => $message,
                ], 419);
            }

            return app(SessionExpiredResponseFactory::class)->render($request, $message);
        });
    })->create();
