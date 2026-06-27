<?php

namespace Tests\Feature\Users;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class UserManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_super_admin_can_view_the_users_index(): void
    {
        $superAdmin = User::factory()->superAdmin()->create();

        $response = $this
            ->actingAs($superAdmin)
            ->get(route('users.index'));

        $response->assertOk();
    }

    public function test_normal_users_cannot_access_user_management(): void
    {
        $user = User::factory()->create();

        $response = $this
            ->actingAs($user)
            ->get(route('users.index'));

        $response->assertForbidden();
    }

    public function test_super_admin_can_create_a_user_with_a_logo(): void
    {
        Storage::fake('public');

        $superAdmin = User::factory()->superAdmin()->create();

        $response = $this
            ->actingAs($superAdmin)
            ->post(route('users.store'), [
                'name' => 'Honour Board Manager',
                'email' => 'manager@example.com',
                'password' => 'password',
                'password_confirmation' => 'password',
                'organisation_name' => 'Westfield College',
                'is_super_admin' => false,
                'is_active' => true,
                'logo' => UploadedFile::fake()->image('crest.png'),
            ]);

        $response->assertRedirect(route('users.index'));

        $this->assertDatabaseHas('users', [
            'email' => 'manager@example.com',
            'organisation_name' => 'Westfield College',
            'is_super_admin' => false,
            'is_active' => true,
        ]);

        $createdUser = User::where('email', 'manager@example.com')->firstOrFail();

        $this->assertNotNull($createdUser->logo_path);
        $this->assertFileExists(public_path($createdUser->logo_path));
    }

    public function test_super_admin_can_update_a_user_without_replacing_password(): void
    {
        $superAdmin = User::factory()->superAdmin()->create();
        $user = User::factory()->create([
            'password' => 'password',
            'is_active' => true,
        ]);

        $response = $this
            ->actingAs($superAdmin)
            ->put(route('users.update', $user), [
                'name' => 'Updated User',
                'email' => $user->email,
                'password' => '',
                'password_confirmation' => '',
                'organisation_name' => 'Updated Organisation',
                'is_super_admin' => true,
                'is_active' => false,
            ]);

        $response->assertRedirect(route('users.index'));

        $user->refresh();

        $this->assertSame('Updated User', $user->name);
        $this->assertSame('Updated Organisation', $user->organisation_name);
        $this->assertTrue($user->is_super_admin);
        $this->assertFalse($user->is_active);
    }

    public function test_super_admin_can_delete_a_user(): void
    {
        $superAdmin = User::factory()->superAdmin()->create();
        $user = User::factory()->create();

        $response = $this
            ->actingAs($superAdmin)
            ->delete(route('users.destroy', $user));

        $response->assertRedirect(route('users.index'));
        $this->assertDatabaseMissing('users', ['id' => $user->id]);
    }
}
