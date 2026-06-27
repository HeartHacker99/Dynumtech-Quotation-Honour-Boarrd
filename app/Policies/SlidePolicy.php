<?php

namespace App\Policies;

use App\Models\Slide;
use App\Models\User;

class SlidePolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, Slide $slide): bool
    {
        return $slide->user_id === $user->id;
    }

    public function create(User $user): bool
    {
        return true;
    }

    public function update(User $user, Slide $slide): bool
    {
        return $slide->user_id === $user->id;
    }

    public function delete(User $user, Slide $slide): bool
    {
        return $slide->user_id === $user->id;
    }

    public function restore(User $user, Slide $slide): bool
    {
        return $slide->user_id === $user->id;
    }

    public function forceDelete(User $user, Slide $slide): bool
    {
        return $slide->user_id === $user->id;
    }
}
