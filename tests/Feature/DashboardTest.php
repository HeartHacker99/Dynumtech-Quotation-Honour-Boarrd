<?php

namespace Tests\Feature;

use App\Http\Middleware\HandleInertiaRequests;
use App\Models\User;
use App\Support\Storage\PublicAssetStorage;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Tests\TestCase;

class DashboardTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_are_redirected_to_the_login_page()
    {
        $response = $this->get(route('dashboard'));
        $response->assertRedirect(route('login'));
    }

    public function test_authenticated_users_can_visit_the_dashboard()
    {
        $user = User::factory()->create();
        $this->actingAs($user);

        $response = $this->get(route('dashboard'));
        $response->assertOk();
    }

    public function test_inertia_middleware_resolves_the_application_base_path_for_subdirectory_deployments(): void
    {
        config(['app.url' => 'https://example.com/client-board']);

        $middleware = new class(app(PublicAssetStorage::class)) extends HandleInertiaRequests
        {
            public function basePath(Request $request): string
            {
                return $this->resolveAppBasePath($request);
            }
        };

        $request = Request::create('https://example.com/dashboard', 'GET');

        $this->assertSame('/client-board', $middleware->basePath($request));
    }
}
