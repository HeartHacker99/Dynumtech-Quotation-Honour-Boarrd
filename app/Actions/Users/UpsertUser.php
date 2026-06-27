<?php

namespace App\Actions\Users;

use App\Models\User;
use App\Support\Storage\PublicAssetStorage;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;

class UpsertUser
{
    public function __construct(
        protected PublicAssetStorage $publicAssetStorage,
    ) {
    }

    /**
     * @param  array<string, mixed>  $attributes
     */
    public function handle(array $attributes, ?User $user = null): User
    {
        $user ??= new User;

        return DB::transaction(function () use ($attributes, $user): User {
            $logo = $attributes['logo'] ?? null;
            $profilePhoto = $attributes['profile_photo'] ?? null;
            $removeLogo = (bool) ($attributes['remove_logo'] ?? false);
            $removeProfilePhoto = (bool) ($attributes['remove_profile_photo'] ?? false);

            unset(
                $attributes['logo'],
                $attributes['profile_photo'],
                $attributes['remove_logo'],
                $attributes['remove_profile_photo'],
            );

            if (blank($attributes['password'] ?? null)) {
                unset($attributes['password'], $attributes['password_confirmation']);
            } else {
                unset($attributes['password_confirmation']);
            }

            $shouldResetEmailVerification = ($attributes['email'] ?? null) !== null
                && $attributes['email'] !== $user->email;

            if ($logo instanceof UploadedFile) {
                if ($user->logo_path) {
                    $this->publicAssetStorage->delete($user->logo_path);
                }

                $attributes['logo_path'] = $this->publicAssetStorage->storeUploaded($logo, 'uploads/users/logos');
            } elseif ($removeLogo && $user->logo_path) {
                $this->publicAssetStorage->delete($user->logo_path);
                $attributes['logo_path'] = null;
            }

            if ($profilePhoto instanceof UploadedFile) {
                if ($user->profile_photo_path) {
                    $this->publicAssetStorage->delete($user->profile_photo_path);
                }

                $attributes['profile_photo_path'] = $this->publicAssetStorage->storeUploaded($profilePhoto, 'uploads/users/profile-photos');
            } elseif ($removeProfilePhoto && $user->profile_photo_path) {
                $this->publicAssetStorage->delete($user->profile_photo_path);
                $attributes['profile_photo_path'] = null;
            }

            $user->fill($attributes);

            if ($shouldResetEmailVerification) {
                $user->email_verified_at = null;
            }

            $user->save();

            return $user->refresh();
        });
    }
}
