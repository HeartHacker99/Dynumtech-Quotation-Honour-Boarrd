<?php

namespace Tests\Feature\Authorization;

use App\Models\Image;
use App\Models\Slide;
use App\Models\Template;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Gate;
use Tests\TestCase;

class HonourBoardAuthorizationTest extends TestCase
{
    use RefreshDatabase;

    public function test_super_admin_can_manage_every_phase_one_resource(): void
    {
        $superAdmin = User::factory()->superAdmin()->create();
        $otherUser = User::factory()->create();

        $template = Template::create([
            'user_id' => $otherUser->id,
            'name' => 'Private Template',
            'template_payload' => ['objects' => []],
            'is_global' => false,
        ]);

        $image = Image::create([
            'title' => 'Crest',
            'file_path' => 'images/crest.png',
        ]);

        $slide = Slide::create([
            'user_id' => $otherUser->id,
            'name' => 'Assembly',
        ]);

        $this->assertTrue(Gate::forUser($superAdmin)->allows('viewAny', User::class));
        $this->assertTrue(Gate::forUser($superAdmin)->allows('update', $template));
        $this->assertTrue(Gate::forUser($superAdmin)->allows('delete', $image));
        $this->assertTrue(Gate::forUser($superAdmin)->allows('update', $slide));
    }

    public function test_normal_user_cannot_access_other_users_private_content_or_manage_users_and_images(): void
    {
        $user = User::factory()->create();
        $otherUser = User::factory()->create();

        $privateTemplate = Template::create([
            'user_id' => $otherUser->id,
            'name' => 'Other Private Template',
            'template_payload' => ['objects' => []],
            'is_global' => false,
        ]);

        $otherSlide = Slide::create([
            'user_id' => $otherUser->id,
            'name' => 'Other Slide',
        ]);

        $image = Image::create([
            'title' => 'Shared Crest',
            'file_path' => 'images/shared-crest.png',
        ]);

        $this->assertFalse(Gate::forUser($user)->allows('viewAny', User::class));
        $this->assertFalse(Gate::forUser($user)->allows('view', $privateTemplate));
        $this->assertFalse(Gate::forUser($user)->allows('update', $otherSlide));
        $this->assertFalse(Gate::forUser($user)->allows('viewAny', Image::class));
        $this->assertFalse(Gate::forUser($user)->allows('delete', $image));
    }
}
