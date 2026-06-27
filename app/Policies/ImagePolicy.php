<?php

namespace App\Policies;

use App\Models\Image;
use App\Models\User;

class ImagePolicy
{
    public function viewAny(User $user): bool
    {
        return $user->is_super_admin;
    }

    public function view(User $user, Image $image): bool
    {
        return $user->is_super_admin;
    }

    public function create(User $user): bool
    {
        return $user->is_super_admin;
    }

    public function update(User $user, Image $image): bool
    {
        return $user->is_super_admin;
    }

    public function delete(User $user, Image $image): bool
    {
        return $user->is_super_admin;
    }

    public function restore(User $user, Image $image): bool
    {
        return $user->is_super_admin;
    }

    public function forceDelete(User $user, Image $image): bool
    {
        return $user->is_super_admin;
    }
}
