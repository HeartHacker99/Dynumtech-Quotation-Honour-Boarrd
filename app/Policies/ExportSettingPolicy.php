<?php

namespace App\Policies;

use App\Models\ExportSetting;
use App\Models\User;

class ExportSettingPolicy
{
    public function view(User $user, ExportSetting $exportSetting): bool
    {
        return $user->is_super_admin;
    }

    public function update(User $user, ExportSetting $exportSetting): bool
    {
        return $user->is_super_admin;
    }
}
