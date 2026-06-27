<?php

namespace App\Http\Controllers;

use App\Actions\Templates\DeleteTemplate;
use App\Actions\Templates\MoveTemplate;
use App\Actions\Templates\ReorderTemplates;
use App\Actions\Templates\UpsertTemplate;
use App\Http\Requests\ReorderTemplatesRequest;
use App\Http\Requests\StoreTemplateRequest;
use App\Http\Requests\UpdateTemplateRequest;
use App\Models\Template;
use App\Models\User;
use App\Support\Templates\TemplateCatalog;
use App\Support\Templates\TemplatePricingData;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class TemplateController extends Controller
{
    public function __construct(
        protected TemplateCatalog $templateCatalog,
        protected TemplatePricingData $templatePricingData,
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
        ]);

        $scope = $filters['scope'] ?? 'all';
        $hasHonourBoardTemplates = Template::query()
            ->whereNotNull('board_type_key')
            ->whereNotNull('board_style_key')
            ->exists();

        $templates = Template::query()
            ->with(['user:id,name', 'creator:id,name'])
            ->visibleTo($user)
            ->when(
                $hasHonourBoardTemplates,
                fn ($query) => $query->whereNotNull('board_type_key')->whereNotNull('board_style_key'),
            )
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
            ->ordered()
            ->paginate(12)
            ->through(fn (Template $template): array => [
                'id' => $template->id,
                'name' => $template->name,
                'description' => $template->description,
                'is_global' => $template->is_global,
                'order_column' => $template->order_column,
                'thumbnail_path' => $template->thumbnail_path,
                'thumbnail_url' => $template->thumbnailUrl(),
                'board_type_key' => $template->board_type_key,
                'board_style_key' => $template->board_style_key,
                'default_finish_key' => $template->default_finish_key,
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
            ],
            'scopeOptions' => $allowedScopes,
            'users' => $this->userOptions($user),
            'templates' => $templates,
            'isSuperAdmin' => $user->is_super_admin,
        ]);
    }
    public function create(Request $request): Response
    {
        $this->authorize('create', Template::class);

        return Inertia::render('Templates/Create', [
            'isSuperAdmin' => $request->user()->is_super_admin,
            'editorLaunchUrl' => route('editor.templates.create'),
            'templateCatalog' => $this->templateCatalog->options(),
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
            'templateRecord' => [
                'id' => $template->id,
                'name' => $template->name,
                'description' => $template->description,
                'is_global' => $template->is_global,
                'thumbnail_path' => $template->thumbnail_path,
                'thumbnail_url' => $template->thumbnailUrl(),
                'board_type_key' => $template->board_type_key,
                'board_style_key' => $template->board_style_key,
                'default_finish_key' => $template->default_finish_key,
                'pricing_data' => $template->pricing_data,
                'pricing_form' => $this->templatePricingData->toFormData($template->pricing_data),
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
}
