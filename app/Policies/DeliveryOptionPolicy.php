<?php

namespace App\Policies;

use App\Models\DeliveryOption;
use App\Models\User;

class DeliveryOptionPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->is_super_admin;
    }

    public function view(User $user, DeliveryOption $deliveryOption): bool
    {
        return $user->is_super_admin;
    }

    public function create(User $user): bool
    {
        return $user->is_super_admin;
    }

    public function update(User $user, DeliveryOption $deliveryOption): bool
    {
        return $user->is_super_admin;
    }

    public function delete(User $user, DeliveryOption $deliveryOption): bool
    {
        return $user->is_super_admin;
    }
}
