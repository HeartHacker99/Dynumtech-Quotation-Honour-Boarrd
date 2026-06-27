<?php

namespace Tests\Feature\Models;

use App\Models\Slide;
use App\Models\Template;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class HonourBoardScopesTest extends TestCase
{
    use RefreshDatabase;

    public function test_normal_users_only_see_global_templates_and_their_own_private_templates(): void
    {
        $user = User::factory()->create();
        $otherUser = User::factory()->create();

        $globalTemplate = Template::create([
            'name' => 'Global Template',
            'template_payload' => ['objects' => []],
            'is_global' => true,
        ]);

        $ownTemplate = Template::create([
            'user_id' => $user->id,
            'name' => 'Own Template',
            'template_payload' => ['objects' => []],
            'is_global' => false,
        ]);

        Template::create([
            'user_id' => $otherUser->id,
            'name' => 'Other Template',
            'template_payload' => ['objects' => []],
            'is_global' => false,
        ]);

        $visibleIds = Template::query()
            ->visibleTo($user)
            ->ordered()
            ->pluck('id')
            ->all();

        $this->assertSame([$globalTemplate->id, $ownTemplate->id], $visibleIds);
    }

    public function test_slides_are_scoped_and_ordered_per_user(): void
    {
        $user = User::factory()->create();
        $otherUser = User::factory()->create();

        $firstSlide = Slide::create([
            'user_id' => $user->id,
            'name' => 'First Slide',
        ]);

        $secondSlide = Slide::create([
            'user_id' => $user->id,
            'name' => 'Second Slide',
        ]);

        $otherSlide = Slide::create([
            'user_id' => $otherUser->id,
            'name' => 'Other User Slide',
        ]);

        $visibleIds = Slide::query()
            ->visibleTo($user)
            ->ordered()
            ->pluck('id')
            ->all();

        $this->assertSame(1, $firstSlide->order_column);
        $this->assertSame(2, $secondSlide->order_column);
        $this->assertSame(1, $otherSlide->order_column);
        $this->assertSame([$firstSlide->id, $secondSlide->id], $visibleIds);
    }
}
