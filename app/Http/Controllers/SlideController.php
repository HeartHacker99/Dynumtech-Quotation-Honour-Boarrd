<?php

namespace App\Http\Controllers;

use App\Actions\Slides\DeleteSlide;
use App\Actions\Slides\ReorderSlides;
use App\Actions\Slides\UpsertSlide;
use App\Actions\Users\EnsurePresentationSlug;
use App\Http\Requests\ReorderSlidesRequest;
use App\Http\Requests\StoreSlideRequest;
use App\Http\Requests\UpdateSlideRequest;
use App\Models\Slide;
use App\Models\Template;
use App\Models\User;
use App\Support\Storage\PublicAssetStorage;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class SlideController extends Controller
{
    public function __construct(
        protected PublicAssetStorage $publicAssetStorage,
    ) {
    }

    public function index(Request $request, EnsurePresentationSlug $ensurePresentationSlug): Response
    {
        $this->authorize('viewAny', Slide::class);

        $user = $request->user();
        $presentationSlug = $ensurePresentationSlug->handle($user);

        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
            'user_id' => ['nullable', 'integer', Rule::exists(User::class, 'id')],
            'template_id' => ['nullable', 'integer', Rule::exists(Template::class, 'id')],
        ]);

        $slides = Slide::query()
            ->with(['user:id,name', 'template:id,name'])
            ->visibleTo($user)
            ->when($filters['search'] ?? null, function ($query, string $search): void {
                $query->where(function ($builder) use ($search): void {
                    $builder
                        ->where('name', 'like', "%{$search}%");
                });
            })
            ->when($filters['user_id'] ?? null, fn ($query, int $userId) => $query->where('user_id', $userId))
            ->when($filters['template_id'] ?? null, fn ($query, int $templateId) => $query->where('template_id', $templateId))
            ->ordered()
            ->get()
            ->map(fn (Slide $slide): array => [
                'id' => $slide->id,
                'user_id' => $slide->user_id,
                'user_name' => $slide->user?->name,
                'template_id' => $slide->template_id,
                'template_name' => $slide->template?->name,
                'name' => $slide->name,
                'duration' => $slide->duration,
                'order_column' => $slide->order_column,
                'preview_image_path' => $slide->preview_image_path,
                'preview_image_url' => $this->publicAssetStorage->url($slide->preview_image_path),
                'updated_at' => $slide->updated_at?->toDateTimeString(),
                'can_manage' => $user->can('update', $slide),
            ]);

        return Inertia::render('Slides/Index', [
            'filters' => [
                'search' => $filters['search'] ?? '',
                'user_id' => $filters['user_id'] ?? null,
                'template_id' => $filters['template_id'] ?? null,
            ],
            'slides' => $slides,
            'users' => $this->userOptions($user),
            'templates' => $this->templateOptions($user),
            'canReorder' => blank($filters['search'] ?? null) && blank($filters['template_id'] ?? null),
            'isSuperAdmin' => $user->is_super_admin,
            'presentationUrl' => route('presentation.public.viewer', ['user' => $presentationSlug]),
        ]);
    }

    public function create(Request $request): Response
    {
        $this->authorize('create', Slide::class);

        $user = $request->user();

        return Inertia::render('Slides/Create', [
            'isSuperAdmin' => $user->is_super_admin,
            'users' => $this->userOptions($user),
            'templates' => $this->templateOptions($user),
        ]);
    }

    public function store(StoreSlideRequest $request, UpsertSlide $upsertSlide): RedirectResponse
    {
        $upsertSlide->handle($request->validated(), $request->user());

        return to_route('slides.index');
    }

    public function edit(Request $request, Slide $slide): Response
    {
        $this->authorize('update', $slide);

        $user = $request->user();

        return Inertia::render('Slides/Edit', [
            'isSuperAdmin' => $user->is_super_admin,
            'users' => $this->userOptions($user),
            'templates' => $this->templateOptions($user),
            'slideRecord' => [
                'id' => $slide->id,
                'user_id' => $slide->user_id,
                'template_id' => $slide->template_id,
                'name' => $slide->name,
                'duration' => $slide->duration,
                'preview_image_path' => $slide->preview_image_path,
                'preview_image_url' => $this->publicAssetStorage->url($slide->preview_image_path),
            ],
        ]);
    }

    public function update(UpdateSlideRequest $request, Slide $slide, UpsertSlide $upsertSlide): RedirectResponse
    {
        $upsertSlide->handle($request->validated(), $request->user(), $slide);

        return to_route('slides.index');
    }

    public function destroy(Slide $slide, DeleteSlide $deleteSlide): RedirectResponse
    {
        $this->authorize('delete', $slide);

        $deleteSlide->handle($slide);

        return to_route('slides.index');
    }

    public function reorder(ReorderSlidesRequest $request, ReorderSlides $reorderSlides): RedirectResponse
    {
        $slideIds = $request->validated('slide_ids');

        $slides = Slide::query()
            ->visibleTo($request->user())
            ->whereIn('id', $slideIds)
            ->get();

        abort_unless($slides->count() === count($slideIds), 403);

        $ownerId = $slides->first()?->user_id;

        abort_unless($ownerId !== null, 422);
        abort_unless($slides->every(fn (Slide $slide): bool => $slide->user_id === $ownerId), 422);

        $reorderSlides->handle($slideIds, $ownerId);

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
            ->map(fn (User $user): array => [
                'id' => $user->id,
                'name' => $user->name,
            ])
            ->all();
    }

    /**
     * @return array<int, array{id: int, name: string, user_id: int|null, is_global: bool}>
     */
    protected function templateOptions(User $user): array
    {
        return Template::query()
            ->visibleTo($user)
            ->ordered()
            ->get(['id', 'name', 'user_id', 'is_global'])
            ->map(fn (Template $template): array => [
                'id' => $template->id,
                'name' => $template->name,
                'user_id' => $template->user_id,
                'is_global' => $template->is_global,
            ])
            ->all();
    }
}
