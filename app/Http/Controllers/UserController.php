<?php

namespace App\Http\Controllers;

use App\Actions\Users\DeleteUser;
use App\Actions\Users\UpsertUser;
use App\Http\Requests\StoreUserRequest;
use App\Http\Requests\UpdateUserRequest;
use App\Models\User;
use App\Support\Storage\PublicAssetStorage;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class UserController extends Controller
{
    public function __construct(
        protected PublicAssetStorage $publicAssetStorage,
    ) {
    }

    public function index(Request $request): Response
    {
        $this->authorize('viewAny', User::class);

        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
            'status' => ['nullable', Rule::in(['all', 'active', 'inactive'])],
        ]);

        $users = User::query()
            ->when($filters['search'] ?? null, function ($query, string $search): void {
                $query->where(function ($builder) use ($search): void {
                    $builder
                        ->where('name', 'like', "%{$search}%")
                        ->orWhere('email', 'like', "%{$search}%")
                        ->orWhere('organisation_name', 'like', "%{$search}%");
                });
            })
            ->when(($filters['status'] ?? 'all') !== 'all', function ($query) use ($filters): void {
                $query->where('is_active', ($filters['status'] ?? 'all') === 'active');
            })
            ->latest()
            ->paginate(10)
            ->through(fn (User $user): array => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'organisation_name' => $user->organisation_name,
                'is_super_admin' => $user->is_super_admin,
                'is_active' => $user->is_active,
                'profile_photo_path' => $user->profile_photo_path,
                'profile_photo_url' => $this->publicAssetStorage->url($user->profile_photo_path),
                'logo_path' => $user->logo_path,
                'logo_url' => $this->publicAssetStorage->url($user->logo_path),
                'created_at' => $user->created_at?->toDateTimeString(),
            ])
            ->withQueryString();

        return Inertia::render('Users/Index', [
            'filters' => [
                'search' => $filters['search'] ?? '',
                'status' => $filters['status'] ?? 'all',
            ],
            'users' => $users,
        ]);
    }

    public function create(): Response
    {
        $this->authorize('create', User::class);

        return Inertia::render('Users/Create');
    }

    public function store(StoreUserRequest $request, UpsertUser $upsertUser): RedirectResponse
    {
        $upsertUser->handle($request->validated());

        return to_route('users.index');
    }

    public function edit(User $user): Response
    {
        $this->authorize('update', $user);

        return Inertia::render('Users/Edit', [
            'userRecord' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'organisation_name' => $user->organisation_name,
                'is_super_admin' => $user->is_super_admin,
                'is_active' => $user->is_active,
                'profile_photo_path' => $user->profile_photo_path,
                'profile_photo_url' => $this->publicAssetStorage->url($user->profile_photo_path),
                'logo_path' => $user->logo_path,
                'logo_url' => $this->publicAssetStorage->url($user->logo_path),
            ],
        ]);
    }

    public function update(UpdateUserRequest $request, User $user, UpsertUser $upsertUser): RedirectResponse
    {
        $upsertUser->handle($request->validated(), $user);

        return to_route('users.index');
    }

    public function destroy(User $user, DeleteUser $deleteUser): RedirectResponse
    {
        $this->authorize('delete', $user);

        $deleteUser->handle($user);

        return to_route('users.index');
    }
}
