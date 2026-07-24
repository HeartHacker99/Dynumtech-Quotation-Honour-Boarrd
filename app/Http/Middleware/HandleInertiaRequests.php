<?php

namespace App\Http\Middleware;

use App\Support\Storage\PublicAssetStorage;
use App\Support\Customization\CustomizationManager;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    public function __construct(
        protected PublicAssetStorage $publicAssetStorage,
        protected ?CustomizationManager $customizationManager = null,
    ) {
    }

    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $user = $request->user();

        return [
            ...parent::share($request),
            'name' => config('app.name'),
            'app' => [
                'base_path' => $this->resolveAppBasePath($request),
            ],
            'customization' => fn () => ($this->customizationManager ?? app(CustomizationManager::class))->resolve(),
            'auth' => [
                'user' => $user ? [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'avatar' => $this->publicAssetStorage->url($user->profile_photo_path),
                    'organisation_name' => $user->organisation_name,
                    'logo_path' => $user->logo_path,
                    'profile_photo_path' => $user->profile_photo_path,
                    'profile_photo_url' => $this->publicAssetStorage->url($user->profile_photo_path),
                    'is_super_admin' => $user->is_super_admin,
                    'is_active' => $user->is_active,
                    'email_verified_at' => $user->email_verified_at,
                    'created_at' => $user->created_at,
                    'updated_at' => $user->updated_at,
                ] : null,
            ],
            'flash' => [
                'status' => $request->session()->get('status'),
                'error' => $request->session()->get('error'),
                'message' => $request->session()->get('message'),
            ],
            'sidebarOpen' => ! $request->hasCookie('sidebar_state') || $request->cookie('sidebar_state') === 'true',
        ];
    }

    protected function resolveAppBasePath(Request $request): string
    {
        $basePath = rtrim($request->getBasePath(), '/');

        if ($basePath !== '') {
            return $basePath;
        }

        $requestUriPath = (string) parse_url($request->getRequestUri(), PHP_URL_PATH);
        $pathInfo = $request->getPathInfo();

        if (
            $requestUriPath !== ''
            && $pathInfo !== ''
            && $pathInfo !== '/'
            && str_ends_with($requestUriPath, $pathInfo)
        ) {
            $derivedBasePath = rtrim(substr($requestUriPath, 0, -strlen($pathInfo)), '/');

            if ($derivedBasePath !== '') {
                return $derivedBasePath;
            }
        }

        $basePath = (string) parse_url(config('app.url', ''), PHP_URL_PATH);

        if ($basePath === '' || $basePath === '/') {
            return '';
        }

        return rtrim($basePath, '/');
    }
}
