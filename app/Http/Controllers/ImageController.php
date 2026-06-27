<?php

namespace App\Http\Controllers;

use App\Actions\Images\DeleteImage;
use App\Actions\Images\MoveImage;
use App\Actions\Images\ReorderImages;
use App\Actions\Images\UpsertImage;
use App\Http\Requests\ReorderImagesRequest;
use App\Http\Requests\StoreImageRequest;
use App\Http\Requests\UpdateImageRequest;
use App\Models\Image;
use App\Models\User;
use App\Support\Storage\PublicAssetStorage;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class ImageController extends Controller
{
    public function __construct(
        protected PublicAssetStorage $publicAssetStorage,
    ) {
    }

    public function index(Request $request): Response
    {
        $this->authorize('viewAny', Image::class);

        $user = $request->user();

        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
            'user_id' => ['nullable', 'integer', Rule::exists(User::class, 'id')],
        ]);

        $images = Image::query()
            ->with('creator:id,name')
            ->when($filters['search'] ?? null, function ($query, string $search): void {
                $query->where(function ($builder) use ($search): void {
                    $builder
                        ->where('title', 'like', "%{$search}%")
                        ->orWhere('alt_text', 'like', "%{$search}%");
                });
            })
            ->when(
                $user->is_super_admin && ! empty($filters['user_id']),
                function ($query) use ($filters): void {
                    $query->uploadedBy((int) $filters['user_id']);
                }
            )
            ->ordered()
            ->paginate(15)
            ->through(fn (Image $image): array => [
                'id' => $image->id,
                'title' => $image->title,
                'alt_text' => $image->alt_text,
                'file_path' => $image->file_path,
                'file_url' => $this->publicAssetStorage->url($image->file_path),
                'order_column' => $image->order_column,
                'created_by_user_id' => $image->created_by_user_id,
                'owner_name' => $image->creator?->name,
                'updated_at' => $image->updated_at?->toDateTimeString(),
                'can_move_up' => Image::query()
                    ->where('order_column', '<', $image->order_column)
                    ->exists(),
                'can_move_down' => Image::query()
                    ->where('order_column', '>', $image->order_column)
                    ->exists(),
            ])
            ->withQueryString();

        return Inertia::render('Images/Index', [
            'filters' => [
                'search' => $filters['search'] ?? '',
                'user_id' => $filters['user_id'] ?? null,
            ],
            'images' => $images,
            'users' => $this->userOptions($user),
            'isSuperAdmin' => $user->is_super_admin,
        ]);
    }
    public function create(): Response
    {
        $this->authorize('create', Image::class);

        return Inertia::render('Images/Create');
    }

    public function store(StoreImageRequest $request, UpsertImage $upsertImage): RedirectResponse
    {
        $upsertImage->handle($request->validated(), $request->user());

        return to_route('images.index');
    }

    public function edit(Image $image): Response
    {
        $this->authorize('update', $image);

        return Inertia::render('Images/Edit', [
            'imageRecord' => [
                'id' => $image->id,
                'title' => $image->title,
                'alt_text' => $image->alt_text,
                'file_path' => $image->file_path,
                'file_url' => $this->publicAssetStorage->url($image->file_path),
            ],
        ]);
    }

    public function update(UpdateImageRequest $request, Image $image, UpsertImage $upsertImage): RedirectResponse
    {
        $upsertImage->handle($request->validated(), $request->user(), $image);

        return to_route('images.index');
    }

    public function destroy(Image $image, DeleteImage $deleteImage): RedirectResponse
    {
        $this->authorize('delete', $image);

        $deleteImage->handle($image);

        return to_route('images.index');
    }

    public function reorder(Request $request, Image $image, MoveImage $moveImage): RedirectResponse
    {
        $this->authorize('update', $image);

        $data = $request->validate([
            'direction' => ['required', Rule::in(['up', 'down'])],
        ]);

        $moveImage->handle($image, $data['direction']);

        return back();
    }

    public function reorderBulk(
        ReorderImagesRequest $request,
        ReorderImages $reorderImages,
    ): RedirectResponse {
        $imageIds = $request->validated('image_ids');

        $images = Image::query()
            ->whereIn('id', $imageIds)
            ->get();

        abort_unless($images->count() === count($imageIds), 403);

        $reorderImages->handle($imageIds);

        return back();
    }

    /**
     * @return array<int, array{id: int, name: string}>
     */
    protected function userOptions(User $user): array
    {
        if (! $user->is_super_admin) {
            return [[
                'id' => $user->id,
                'name' => $user->name,
            ]];
        }

        return User::query()
            ->orderBy('name')
            ->get(['id', 'name'])
            ->map(fn (User $listedUser): array => [
                'id' => $listedUser->id,
                'name' => $listedUser->name,
            ])
            ->all();
    }
}
