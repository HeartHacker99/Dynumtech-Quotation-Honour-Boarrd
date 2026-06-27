<?php

namespace Tests\Feature\Settings;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class CustomizationSettingsTest extends TestCase
{
    use RefreshDatabase;

    public function test_super_admin_can_view_customization_settings_with_camel_case_payload(): void
    {
        $admin = User::factory()->superAdmin()->create();

        $this->actingAs($admin)
            ->get(route('customization.edit'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('settings/Customization')
                ->where('customization.brandName', 'Dynumtech')
                ->where('customization.layoutMode', 'sidebar')
                ->where('customization.layoutDensity', 'comfortable')
                ->where('customization.radius', 12)
                ->has('customization.theme.light.primary')
                ->has('customization.theme.dark.primary')
                ->has('customization.themeCss')
                ->has('customization.presets.emerald')
                ->has('customization.themeTokenKeys')
            );
    }

    public function test_super_admin_can_save_customization_and_radius_is_clamped(): void
    {
        $admin = User::factory()->superAdmin()->create();

        $this->actingAs($admin)
            ->patch(route('customization.update'), [
                'brand_name' => 'Honour Studio',
                'company_name' => 'Honour Studio Ltd',
                'trading_name' => 'Studio Boards',
                'sidebar_brand_display' => 'logo_and_text',
                'layout_mode' => 'header',
                'layout_density' => 'compact',
                'radius' => 500,
                'theme_preset' => 'slate',
                'theme_tokens' => [
                    'light' => [
                        'primary' => '#223344',
                    ],
                    'dark' => [
                        'primary' => '#ddeeff',
                    ],
                ],
            ])
            ->assertSessionHasNoErrors()
            ->assertRedirect(route('customization.edit'));

        $this->actingAs($admin)
            ->get(route('customization.edit'))
            ->assertInertia(fn (Assert $page) => $page
                ->where('customization.brandName', 'Honour Studio')
                ->where('customization.companyName', 'Honour Studio Ltd')
                ->where('customization.tradingName', 'Studio Boards')
                ->where('customization.layoutMode', 'header')
                ->where('customization.layoutDensity', 'compact')
                ->where('customization.radius', 32)
                ->where('customization.themePreset', 'slate')
                ->where('customization.theme.light.primary', '#223344')
                ->where('customization.theme.dark.primary', '#ddeeff')
            );
    }

    public function test_reset_restores_default_customization_values(): void
    {
        $admin = User::factory()->superAdmin()->create();

        $this->actingAs($admin)
            ->patch(route('customization.update'), [
                'brand_name' => 'Temporary Brand',
                'layout_mode' => 'header',
                'layout_density' => 'compact',
                'radius' => 20,
                'theme_preset' => 'linen',
            ])
            ->assertSessionHasNoErrors();

        $this->actingAs($admin)
            ->patch(route('customization.update'), [
                'reset_to_defaults' => true,
            ])
            ->assertSessionHasNoErrors()
            ->assertRedirect(route('customization.edit'));

        $this->actingAs($admin)
            ->get(route('customization.edit'))
            ->assertInertia(fn (Assert $page) => $page
                ->where('customization.brandName', 'Dynumtech')
                ->where('customization.layoutMode', 'sidebar')
                ->where('customization.layoutDensity', 'comfortable')
                ->where('customization.radius', 12)
                ->where('customization.themePreset', 'emerald')
            );
    }

    public function test_normal_user_cannot_manage_customization_settings(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->get(route('customization.edit'))
            ->assertForbidden();

        $this->actingAs($user)
            ->patch(route('customization.update'), [
                'brand_name' => 'Nope',
            ])
            ->assertForbidden();
    }
}
