<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('images', function (Blueprint $table): void {
            $table->foreignId('created_by_user_id')
                ->nullable()
                ->after('id')
                ->constrained('users')
                ->nullOnDelete();
        });

        $fallbackUserId = DB::table('users')
            ->where('is_super_admin', true)
            ->orderBy('id')
            ->value('id');

        if (! $fallbackUserId) {
            $fallbackUserId = DB::table('users')->orderBy('id')->value('id');
        }

        if ($fallbackUserId) {
            DB::table('images')
                ->whereNull('created_by_user_id')
                ->update(['created_by_user_id' => $fallbackUserId]);
        }
    }

    public function down(): void
    {
        Schema::table('images', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('created_by_user_id');
        });
    }
};
