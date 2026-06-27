<?php

namespace Tests\Feature\Presentation;

use App\Models\PresentationSession;
use App\Models\Slide;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PublicPresentationViewerTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_can_open_a_users_public_presentation_viewer(): void
    {
        $owner = User::factory()->create(['name' => 'Display Owner']);
        $otherUser = User::factory()->create();

        $firstSlide = Slide::create([
            'user_id' => $owner->id,
            'name' => 'Opening Slide',
            'order_column' => 1,
            'slide_payload' => ['width' => 1080, 'height' => 1920, 'objects' => []],
        ]);

        Slide::create([
            'user_id' => $owner->id,
            'name' => 'Second Slide',
            'order_column' => 2,
            'slide_payload' => ['width' => 1920, 'height' => 1080, 'objects' => []],
        ]);

        Slide::create([
            'user_id' => $otherUser->id,
            'name' => 'Other User Slide',
            'order_column' => 1,
        ]);

        PresentationSession::query()->create([
            'user_id' => $owner->id,
            'project_key' => 'default',
            'active_slide_id' => $firstSlide->id,
            'selected_view' => 'modern',
        ]);

        $response = $this->get(route('presentation.public.viewer', ['user' => $owner->presentation_slug]));

        $response->assertOk();
        $response->assertSee('Display Owner');
        $response->assertSee('Opening Slide');
        $response->assertSee('Second Slide');
        $response->assertDontSee('Other User Slide');
    }

    public function test_guest_state_endpoint_returns_only_the_owner_slides(): void
    {
        $owner = User::factory()->create();
        $otherUser = User::factory()->create();

        $activeSlide = Slide::create([
            'user_id' => $owner->id,
            'name' => 'Owner Slide',
            'order_column' => 1,
            'duration' => 8,
            'slide_payload' => ['width' => 1920, 'height' => 1080, 'objects' => []],
        ]);

        Slide::create([
            'user_id' => $otherUser->id,
            'name' => 'Hidden Slide',
            'order_column' => 1,
        ]);

        PresentationSession::query()->create([
            'user_id' => $owner->id,
            'project_key' => 'lobby-screen',
            'active_slide_id' => $activeSlide->id,
            'selected_view' => 'traditional',
        ]);

        $response = $this->getJson(route('presentation.public.state', [
            'user' => $owner->presentation_slug,
            'project' => 'lobby-screen',
        ]));

        $response->assertOk();
        $response->assertJsonPath('data.active_slide_id', $activeSlide->id);
        $response->assertJsonPath('data.selected_view', 'traditional');
        $response->assertJsonCount(1, 'data.slides');
        $response->assertJsonPath('data.slides.0.name', 'Owner Slide');
    }
}
