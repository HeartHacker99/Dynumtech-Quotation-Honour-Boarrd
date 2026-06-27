<?php

namespace App\Actions\Users;

use App\Models\User;

class EnsurePresentationSlug
{
    public function handle(User $user): string
    {
        return $user->ensurePresentationSlug();
    }
}
