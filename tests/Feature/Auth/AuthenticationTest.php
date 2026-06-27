<?php

namespace Tests\Feature\Auth;

use App\Models\User;
use App\Support\Http\SessionExpiredResponseFactory;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Foundation\Http\Middleware\VerifyCsrfToken;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\RateLimiter;
use Laravel\Fortify\Features;
use Tests\TestCase;

class AuthenticationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->withoutMiddleware(VerifyCsrfToken::class);
    }

    public function test_login_screen_can_be_rendered()
    {
        $response = $this->get(route('login'));

        $response->assertOk();
    }

    public function test_users_can_authenticate_using_the_login_screen()
    {
        $user = User::factory()->create();

        $response = $this->post(route('login.store'), [
            'email' => $user->email,
            'password' => 'password',
        ]);

        $this->assertAuthenticated();
        $response->assertRedirect(route('dashboard', absolute: false));
    }

    public function test_inactive_users_can_not_authenticate_using_the_login_screen()
    {
        $user = User::factory()->create([
            'is_active' => false,
        ]);

        $response = $this->from(route('login'))->post(route('login.store'), [
            'email' => $user->email,
            'password' => 'password',
        ]);

        $this->assertGuest();
        $response->assertRedirect(route('login'));
        $response->assertSessionHasErrors([
            'email' => 'Your account has been deactivated. Please contact an administrator.',
        ]);
    }

    public function test_users_with_two_factor_enabled_are_redirected_to_two_factor_challenge()
    {
        $this->skipUnlessFortifyFeature(Features::twoFactorAuthentication());

        Features::twoFactorAuthentication([
            'confirm' => true,
            'confirmPassword' => true,
        ]);

        $user = User::factory()->create();

        $user->forceFill([
            'two_factor_secret' => encrypt('test-secret'),
            'two_factor_recovery_codes' => encrypt(json_encode(['code1', 'code2'])),
            'two_factor_confirmed_at' => now(),
        ])->save();

        $response = $this->post(route('login'), [
            'email' => $user->email,
            'password' => 'password',
        ]);

        $response->assertRedirect(route('two-factor.login'));
        $response->assertSessionHas('login.id', $user->id);
        $this->assertGuest();
    }

    public function test_users_can_not_authenticate_with_invalid_password()
    {
        $user = User::factory()->create();

        $this->post(route('login.store'), [
            'email' => $user->email,
            'password' => 'wrong-password',
        ]);

        $this->assertGuest();
    }

    public function test_users_can_logout()
    {
        $user = User::factory()->create();

        $response = $this->actingAs($user)->post(route('logout'));

        $this->assertGuest();
        $response->assertRedirect(route('home'));
    }

    public function test_inactive_authenticated_users_are_logged_out_on_their_next_request()
    {
        $user = User::factory()->create([
            'is_active' => false,
        ]);

        $response = $this->actingAs($user)->get(route('dashboard'));

        $response->assertRedirect(route('login'));
        $response->assertSessionHasErrors([
            'email' => 'Your account has been deactivated. Please contact an administrator.',
        ]);
        $this->assertGuest();
    }

    public function test_users_are_rate_limited()
    {
        $user = User::factory()->create();

        RateLimiter::increment(md5('login'.implode('|', [$user->email, '127.0.0.1'])), amount: 5);

        $response = $this->post(route('login.store'), [
            'email' => $user->email,
            'password' => 'wrong-password',
        ]);

        $response->assertTooManyRequests();
    }

    public function test_inertia_requests_redirect_to_login_when_the_session_expires(): void
    {
        Route::post('/__test/session-expired-inertia', function (Request $request) {
            return app(SessionExpiredResponseFactory::class)->render(
                $request,
                'Your session has expired. Please refresh the page and try again.',
            );
        });

        $response = $this->post(
            '/__test/session-expired-inertia',
            [],
            [
                'X-Inertia' => 'true',
                'X-Requested-With' => 'XMLHttpRequest',
            ],
        );

        $response->assertRedirect(route('login'));
        $response->assertSessionHas('status', 'Your session has expired. Please refresh the page and try again.');
    }

    public function test_non_inertia_ajax_requests_still_receive_session_expired_json(): void
    {
        Route::post('/__test/session-expired-json', function (Request $request) {
            return app(SessionExpiredResponseFactory::class)->render(
                $request,
                'Your session has expired. Please refresh the page and try again.',
            );
        });

        $response = $this->postJson('/__test/session-expired-json');

        $response->assertStatus(419);
        $response->assertExactJson([
            'ok' => false,
            'code' => 'session_expired',
            'message' => 'Your session has expired. Please refresh the page and try again.',
        ]);
    }
}
