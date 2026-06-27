<?php

namespace Tests\Feature\Slides;

use App\Models\Slide;
use App\Models\Template;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class SlideManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_normal_user_only_sees_their_own_slides_in_the_index(): void
    {
        $user = User::factory()->create();
        $otherUser = User::factory()->create();

        Slide::create([
            'user_id' => $user->id,
            'name' => 'My Slide',
        ]);

        Slide::create([
            'user_id' => $otherUser->id,
            'name' => 'Other Slide',
        ]);

        $response = $this
            ->actingAs($user)
            ->get(route('slides.index'));

        $response->assertOk();
        $response->assertSee('My Slide');
        $response->assertDontSee('Other Slide');
    }

    public function test_super_admin_sees_all_slides_and_can_filter_by_owner(): void
    {
        $superAdmin = User::factory()->superAdmin()->create();
        $firstUser = User::factory()->create(['name' => 'Alpha User']);
        $secondUser = User::factory()->create(['name' => 'Beta User']);

        Slide::create([
            'user_id' => $firstUser->id,
            'name' => 'Alpha Slide',
        ]);

        Slide::create([
            'user_id' => $secondUser->id,
            'name' => 'Beta Slide',
        ]);

        $response = $this
            ->actingAs($superAdmin)
            ->get(route('slides.index', ['user_id' => $firstUser->id]));

        $response->assertOk();
        $response->assertSee('Alpha Slide');
        $response->assertDontSee('Beta Slide');
    }

    public function test_user_can_create_a_slide_with_preview_image_and_allowed_template(): void
    {
        Storage::fake('public');

        $user = User::factory()->create();
        $template = Template::create([
            'name' => 'Shared Template',
            'template_payload' => ['objects' => []],
            'is_global' => true,
        ]);

        $response = $this
            ->actingAs($user)
            ->post(route('slides.store'), [
                'template_id' => $template->id,
                'name' => 'Sports Day',
                'duration' => 15,
                'slide_payload' => json_encode(['objects' => [['type' => 'text']]]),
                'preview_image' => UploadedFile::fake()->image('preview.png'),
            ]);

        $response->assertRedirect(route('slides.index'));

        $slide = Slide::firstOrFail();

        $this->assertSame($user->id, $slide->user_id);
        $this->assertSame($template->id, $slide->template_id);
        $this->assertSame(15, $slide->duration);
        $this->assertSame(['objects' => [['type' => 'text']]], $slide->slide_payload);
        $this->assertNotNull($slide->preview_image_path);
        $this->assertFileExists(public_path($slide->preview_image_path));
    }

    public function test_super_admin_can_create_slides_for_any_user(): void
    {
        $superAdmin = User::factory()->superAdmin()->create();
        $owner = User::factory()->create();

        $response = $this
            ->actingAs($superAdmin)
            ->post(route('slides.store'), [
                'user_id' => $owner->id,
                'name' => 'Admin Managed Slide',
                'duration' => 20,
                'slide_payload' => json_encode(['objects' => []]),
            ]);

        $response->assertRedirect(route('slides.index'));

        $this->assertDatabaseHas('slides', [
            'user_id' => $owner->id,
            'name' => 'Admin Managed Slide',
            'duration' => 20,
        ]);
    }

    public function test_reordering_slides_is_scoped_per_user(): void
    {
        $superAdmin = User::factory()->superAdmin()->create();
        $firstUser = User::factory()->create();
        $secondUser = User::factory()->create();

        $firstA = Slide::create([
            'user_id' => $firstUser->id,
            'name' => 'First A',
        ]);

        $firstB = Slide::create([
            'user_id' => $firstUser->id,
            'name' => 'First B',
        ]);

        $secondA = Slide::create([
            'user_id' => $secondUser->id,
            'name' => 'Second A',
        ]);

        $response = $this
            ->actingAs($superAdmin)
            ->patch(route('slides.reorder'), [
                'slide_ids' => [$firstB->id, $firstA->id],
            ]);

        $response->assertRedirect();

        $this->assertSame(1, $firstB->refresh()->order_column);
        $this->assertSame(2, $firstA->refresh()->order_column);
        $this->assertSame(1, $secondA->refresh()->order_column);
    }

    public function test_normal_user_cannot_reorder_other_users_slides(): void
    {
        $user = User::factory()->create();
        $otherUser = User::factory()->create();

        $otherSlide = Slide::create([
            'user_id' => $otherUser->id,
            'name' => 'Other Slide',
        ]);

        $response = $this
            ->actingAs($user)
            ->patch(route('slides.reorder'), [
                'slide_ids' => [$otherSlide->id],
            ]);

        $response->assertForbidden();
    }
}
