<?php

namespace App\Actions\Presentations;

use App\Models\PresentationSession;
use App\Models\User;

class ResolvePresentationSession
{
    public function handle(User $user, string $projectKey = 'default'): PresentationSession
    {
        return PresentationSession::query()->firstOrCreate(
            [
                'user_id' => $user->id,
                'project_key' => $projectKey,
            ],
            [
                'selected_view' => 'modern',
            ],
        );
    }
}
