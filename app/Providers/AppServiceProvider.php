<?php

namespace App\Providers;

use App\Models\Image;
use App\Models\Slide;
use App\Models\Template;
use App\Models\User;
use App\Policies\ImagePolicy;
use App\Policies\SlidePolicy;
use App\Policies\TemplatePolicy;
use App\Policies\UserPolicy;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Testing\TestResponse;
use Illuminate\Support\ServiceProvider;
use PHPUnit\Framework\Assert as PHPUnit;
use Illuminate\Validation\Rules\Password;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureDefaults();
        $this->registerTestingMacros();
    }

    /**
     * Configure default behaviors for production-ready applications.
     */
    protected function configureDefaults(): void
    {
        Date::use(CarbonImmutable::class);
        Gate::before(fn (User $user) => $user->is_super_admin ? true : null);
        Gate::policy(User::class, UserPolicy::class);
        Gate::policy(Template::class, TemplatePolicy::class);
        Gate::policy(Image::class, ImagePolicy::class);
        Gate::policy(Slide::class, SlidePolicy::class);

        DB::prohibitDestructiveCommands(
            app()->isProduction(),
        );

        Password::defaults(fn (): ?Password => app()->isProduction()
            ? Password::min(12)
                ->mixedCase()
                ->letters()
                ->numbers()
                ->symbols()
                ->uncompromised()
            : null,
        );
    }

    /**
     * Register tiny testing helpers used by the AI feature suite.
     */
    protected function registerTestingMacros(): void
    {
        $assertNotEmpty = function (mixed $value, string $message = '') {
            PHPUnit::assertNotEmpty($value, $message);

            return $this;
        };

        $assertTrue = function (mixed $value, string $message = '') {
            PHPUnit::assertTrue((bool) $value, $message);

            return $this;
        };

        if (! TestResponse::hasMacro('assertNotEmpty')) {
            TestResponse::macro('assertNotEmpty', $assertNotEmpty);
        }

        if (! JsonResponse::hasMacro('assertNotEmpty')) {
            JsonResponse::macro('assertNotEmpty', $assertNotEmpty);
        }

        if (! TestResponse::hasMacro('assertTrue')) {
            TestResponse::macro('assertTrue', $assertTrue);
        }

        if (! JsonResponse::hasMacro('assertTrue')) {
            JsonResponse::macro('assertTrue', $assertTrue);
        }
    }
}
