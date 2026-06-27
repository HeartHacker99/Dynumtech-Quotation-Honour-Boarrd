<?php

namespace App\Policies;

use App\Models\Quotation;
use App\Models\User;

class QuotationPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->is_super_admin;
    }

    public function view(User $user, Quotation $quotation): bool
    {
        return $user->is_super_admin;
    }

    public function create(User $user): bool
    {
        return $user->is_super_admin;
    }

    public function update(User $user, Quotation $quotation): bool
    {
        return $user->is_super_admin;
    }

    public function delete(User $user, Quotation $quotation): bool
    {
        return $user->is_super_admin;
    }
}
