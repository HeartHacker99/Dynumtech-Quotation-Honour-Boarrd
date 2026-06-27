<?php

namespace Tests\Feature\Images;

use App\Models\Image;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ImageManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_super_admin_can_create_shared_image_assets(): void
    {
        Storage::fake('public');

        $superAdmin = User::factory()->superAdmin()->create();

        $response = $this
            ->actingAs($superAdmin)
            ->post(route('images.store'), [
                'title' => 'School Crest',
                'alt_text' => 'Green and gold shield crest',
                'file' => UploadedFile::fake()->image('crest.png'),
            ]);

        $response->assertRedirect(route('images.index'));

        $image = Image::firstOrFail();

        $this->assertSame('School Crest', $image->title);
        $this->assertSame('Green and gold shield crest', $image->alt_text);
        $this->assertNotNull($image->file_path);
        $this->assertFileExists(public_path($image->file_path));
    }

    public function test_normal_users_cannot_access_image_management(): void
    {
        $user = User::factory()->create();

        $response = $this
            ->actingAs($user)
            ->get(route('images.index'));

        $response->assertForbidden();
    }

    public function test_super_admin_can_update_image_metadata_and_replace_file(): void
    {
        Storage::fake('public');

        $superAdmin = User::factory()->superAdmin()->create();
        $image = Image::create([
            'title' => 'Initial Asset',
            'alt_text' => 'Initial alt',
            'file_path' => UploadedFile::fake()->image('initial.png')->store('images/assets', 'public'),
        ]);

        $oldPath = $image->file_path;

        $response = $this
            ->actingAs($superAdmin)
            ->put(route('images.update', $image), [
                'title' => 'Updated Asset',
                'alt_text' => 'Updated alt',
                'file' => UploadedFile::fake()->image('updated.png'),
            ]);

        $response->assertRedirect(route('images.index'));

        $image->refresh();

        $this->assertSame('Updated Asset', $image->title);
        $this->assertSame('Updated alt', $image->alt_text);
        $this->assertNotSame($oldPath, $image->file_path);
        Storage::disk('public')->assertMissing($oldPath);
        $this->assertFileExists(public_path($image->file_path));
    }

    public function test_reordering_images_swaps_global_asset_order(): void
    {
        $superAdmin = User::factory()->superAdmin()->create();

        $first = Image::create([
            'title' => 'First Asset',
            'file_path' => 'images/assets/first.png',
        ]);

        $second = Image::create([
            'title' => 'Second Asset',
            'file_path' => 'images/assets/second.png',
        ]);

        $response = $this
            ->actingAs($superAdmin)
            ->patch(route('images.reorder', $second), [
                'direction' => 'up',
            ]);

        $response->assertRedirect();

        $this->assertSame(1, $second->refresh()->order_column);
        $this->assertSame(2, $first->refresh()->order_column);
    }

    public function test_deleting_image_removes_database_record_and_file(): void
    {
        Storage::fake('public');

        $superAdmin = User::factory()->superAdmin()->create();
        $path = UploadedFile::fake()->image('asset.png')->store('images/assets', 'public');

        $image = Image::create([
            'title' => 'Disposable Asset',
            'file_path' => $path,
        ]);

        $response = $this
            ->actingAs($superAdmin)
            ->delete(route('images.destroy', $image));

        $response->assertRedirect(route('images.index'));
        $this->assertSoftDeleted('images', ['id' => $image->id]);
        Storage::disk('public')->assertMissing($path);
    }
}
