<?php

namespace App\Actions\Users;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use App\Support\Storage\PublicAssetStorage;

class DeleteUser
{
    public function __construct(
        protected PublicAssetStorage $publicAssetStorage,
    ) {
    }

    public function handle(User $user): void
    {
        DB::transaction(function () use ($user): void {
            if ($user->logo_path) {
                $this->publicAssetStorage->delete($user->logo_path);
            }

            if ($user->profile_photo_path) {
                $this->publicAssetStorage->delete($user->profile_photo_path);
            }

            $user->delete();
        });
    }
}
