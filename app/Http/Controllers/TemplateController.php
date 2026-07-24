<?php

namespace App\Http\Controllers;

use App\Actions\Templates\DeleteTemplate;
use App\Actions\Templates\MoveTemplate;
use App\Actions\Templates\ReorderTemplates;
use App\Actions\Templates\UpsertTemplate;
use App\Http\Requests\ReorderTemplatesRequest;
use App\Http\Requests\StoreTemplateRequest;
use App\Http\Requests\UpdateTemplateRequest;
use App\Models\Category;
use App\Models\Template;
use App\Models\User;
use App\Support\Templates\TemplateCatalog;
use App\Support\Templates\TemplateCategorySchema;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class TemplateController extends Controller
{
    public function __construct(
        protected TemplateCatalog $templateCatalog,
        protected TemplateCategorySchema $templateCategorySchema,
    ) {
    }

    public function index(Request $request): Response
    {
        $this->authorize('viewAny', Template::class);

        $user = $request->user();

        $allowedScopes = $user->is_super_admin
            ? ['all', 'global', 'private']
            : ['all', 'global', 'mine'];

        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
            'scope' => ['nullable', Rule::in($allowedScopes)],
            'user_id' => ['nullable', 'integer', Rule::exists(User::class, 'id')],
            'category_slug' => ['nullable', Rule::exists(Category::class, 'slug')],
        ]);

        $scope = $filters['scope'] ?? 'all';
        $templates = Template::query()
            ->with(['user:id,name', 'creator:id,name', 'category:id,name,slug,icon'])
            ->visibleTo($user)
            ->when($filters['search'] ?? null, function ($query, string $search): void {
                $query->where(function ($builder) use ($search): void {
                    $builder
                        ->where('name', 'like', "%{$search}%")
                        ->orWhere('description', 'like', "%{$search}%");
                });
            })
            ->when($scope === 'global', fn ($query) => $query->global())
            ->when($scope === 'mine', fn ($query) => $query->ownedBy($user))
            ->when($scope === 'private', fn ($query) => $query->where('is_global', false))
            ->when(
                $user->is_super_admin && ! empty($filters['user_id']),
                function ($query) use ($filters): void {
                    $userId = (int) $filters['user_id'];

                    $query->where(function ($builder) use ($userId): void {
                        $builder
                            ->where('user_id', $userId)
                            ->orWhere(function ($sharedBuilder) use ($userId): void {
                                $sharedBuilder
                                    ->where('is_global', true)
                                    ->where('created_by_user_id', $userId);
                            });
                    });
                }
            )
            ->when(
                ! empty($filters['category_slug']),
                fn ($query) => $query->forCategorySlug($filters['category_slug']),
            )
            ->ordered()
            ->paginate(12)
            ->through(fn (Template $template): array => [
                'id' => $template->id,
                'name' => $template->name,
                'description' => $template->description,
                'category_id' => $template->category_id,
                'category_name' => $template->category?->name,
                'category_slug' => $template->category?->slug,
                'category_icon' => $template->category?->icon,
                'is_global' => $template->is_global,
                'order_column' => $template->order_column,
                'thumbnail_path' => $template->thumbnail_path,
                'thumbnail_url' => $template->thumbnailUrl(),
                'board_type_key' => $template->board_type_key,
                'board_style_key' => $template->board_style_key,
                'board_size_key' => $template->board_size_key,
                'category_data' => $template->category_data,
                'template_payload' => $template->template_payload,
                'template_type' => $template->template_type,
                'editor_mode' => $template->editor_mode,
                'visibility' => $template->visibility,
                'readiness_status' => $template->readiness_status,
                'is_active' => $template->is_active,
                'editable_zones' => $template->editable_zones,
                'template_schema' => $template->template_schema,
                'product_options' => $template->product_options,
                'width_mm' => $template->width_mm,
                'height_mm' => $template->height_mm,
                'variant_size_key' => $template->variant_size_key,
                'variant_size_label' => $template->variant_size_label,
                'default_finish_key' => $template->default_finish_key,
                'price' => $template->price !== null ? (float) $template->price : null,
                'price_on_application' => $template->price_on_application,
                'pricing_data' => $template->pricing_data,
                'owner_name' => $template->is_global
                    ? ($template->creator?->name ?? 'Super Admin')
                    : $template->user?->name,
                'user_id' => $template->user_id,
                'reorder_scope_key' => $template->is_global
                    ? 'global'
                    : "user-{$template->user_id}",
                'updated_at' => $template->updated_at?->toDateTimeString(),
                'can_manage' => $user->can('update', $template),
                'can_move_up' => $this->canMove($template, 'up'),
                'can_move_down' => $this->canMove($template, 'down'),
            ])
            ->withQueryString();

        return Inertia::render('Templates/Index', [
            'filters' => [
                'search' => $filters['search'] ?? '',
                'scope' => $scope,
                'user_id' => $filters['user_id'] ?? null,
                'category_slug' => $filters['category_slug'] ?? '',
            ],
            'scopeOptions' => $allowedScopes,
            'categories' => $this->categoryOptions(),
            'users' => $this->userOptions($user),
            'templates' => $templates,
            'isSuperAdmin' => $user->is_super_admin,
            'categorySchema' => $this->templateCategorySchema->definitions(),
        ]);
    }
    public function create(Request $request): Response
    {
        $this->authorize('create', Template::class);

        return Inertia::render('Templates/Create', [
            'isSuperAdmin' => $request->user()->is_super_admin,
            'editorLaunchUrl' => route('editor.templates.create'),
            'templateCatalog' => $this->templateCatalog->options(),
            'categories' => $this->categoryOptions(),
            'categorySchema' => $this->templateCategorySchema->definitions(),
        ]);
    }

    public function store(StoreTemplateRequest $request, UpsertTemplate $upsertTemplate): RedirectResponse
    {
        $upsertTemplate->handle($request->validated(), $request->user());

        return to_route('templates.index');
    }

    public function edit(Request $request, Template $template): Response
    {
        $this->authorize('update', $template);

        return Inertia::render('Templates/Edit', [
            'isSuperAdmin' => $request->user()->is_super_admin,
            'editorLaunchUrl' => route('editor.templates.edit', $template),
            'templateCatalog' => $this->templateCatalog->options(),
            'categories' => $this->categoryOptions(),
            'categorySchema' => $this->templateCategorySchema->definitions(),
            'templateRecord' => [
                'id' => $template->id,
                'name' => $template->name,
                'description' => $template->description,
                'category_id' => $template->category_id,
                'category_name' => $template->category?->name,
                'category_slug' => $template->category?->slug,
                'is_global' => $template->is_global,
                'thumbnail_path' => $template->thumbnail_path,
                'thumbnail_url' => $template->thumbnailUrl(),
                'board_type_key' => $template->board_type_key,
                'board_style_key' => $template->board_style_key,
                'category_data' => $template->category_data,
                'template_payload' => $template->template_payload,
                'template_type' => $template->template_type,
                'editor_mode' => $template->editor_mode,
                'visibility' => $template->visibility,
                'readiness_status' => $template->readiness_status,
                'is_active' => $template->is_active,
                'editable_zones' => $template->editable_zones,
                'template_schema' => $template->template_schema,
                'product_options' => $template->product_options,
                'width_mm' => $template->width_mm,
                'height_mm' => $template->height_mm,
                'variant_size_key' => $template->variant_size_key,
                'variant_size_label' => $template->variant_size_label,
                'default_finish_key' => $template->default_finish_key,
                'price' => $template->price !== null ? (float) $template->price : null,
                'price_on_application' => $template->price_on_application,
                'pricing_data' => $template->pricing_data,
            ],
        ]);
    }

    public function update(
        UpdateTemplateRequest $request,
        Template $template,
        UpsertTemplate $upsertTemplate,
    ): RedirectResponse {
        $upsertTemplate->handle($request->validated(), $request->user(), $template);

        return to_route('templates.index');
    }

    public function destroy(
        Request $request,
        Template $template,
        DeleteTemplate $deleteTemplate,
    ): RedirectResponse
    {
        $this->authorize('delete', $template);

        $deleteTemplate->handle($template);

        return redirect()
            ->to($this->resolveRedirectAfterDelete($request))
            ->with('status', 'Template deleted successfully.');
    }

    private function resolveRedirectAfterDelete(Request $request): string
    {
        $fallback = route('templates.index');
        $returnTo = trim((string) $request->input('return_to', ''));

        if ($returnTo === '') {
            return $fallback;
        }

        if (str_starts_with($returnTo, '//')) {
            return $fallback;
        }

        if (str_starts_with($returnTo, '/')) {
            return $returnTo;
        }

        return $fallback;
    }

    public function reorder(Request $request, Template $template, MoveTemplate $moveTemplate): RedirectResponse
    {
        $this->authorize('update', $template);

        $data = $request->validate([
            'direction' => ['required', Rule::in(['up', 'down'])],
        ]);

        $moveTemplate->handle($template, $data['direction']);

        return back();
    }

    public function reorderBulk(
        ReorderTemplatesRequest $request,
        ReorderTemplates $reorderTemplates,
    ): RedirectResponse {
        $templateIds = $request->validated('template_ids');

        $templates = Template::query()
            ->visibleTo($request->user())
            ->whereIn('id', $templateIds)
            ->get();

        abort_unless($templates->count() === count($templateIds), 403);

        $firstTemplate = $templates->first();

        abort_unless($firstTemplate !== null, 422);
        abort_unless($templates->every(fn (Template $template): bool => $request->user()->can('update', $template)), 403);
        abort_unless(
            $templates->every(
                fn (Template $template): bool => $template->is_global === $firstTemplate->is_global
                    && $template->user_id === $firstTemplate->user_id,
            ),
            422,
        );

        $reorderTemplates->handle($templateIds);

        return back();
    }

    protected function canMove(Template $template, string $direction): bool
    {
        $comparison = $direction === 'up' ? '<' : '>';

        $query = Template::query()
            ->where('is_global', $template->is_global)
            ->where('order_column', $comparison, $template->order_column);

        if ($template->is_global) {
            $query->whereNull('user_id');
        } else {
            $query->where('user_id', $template->user_id);
        }

        return $query->exists();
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

    /**
     * @return array<int, array{id: int, name: string, slug: string, icon: string|null}>
     */
    protected function categoryOptions(): array
    {
        return Category::query()
            ->active()
            ->ordered()
            ->get(['id', 'name', 'slug', 'icon'])
            ->map(fn (Category $category): array => [
                'id' => $category->id,
                'name' => $category->name,
                'slug' => $category->slug,
                'icon' => $category->icon,
            ])
            ->all();
    }
}
