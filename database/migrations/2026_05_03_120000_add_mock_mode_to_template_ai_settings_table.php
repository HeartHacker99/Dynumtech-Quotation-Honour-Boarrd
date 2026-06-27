<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('template_ai_settings', function (Blueprint $table): void {
            $table->boolean('mock_mode')->default(false)->after('enabled');
        });
    }

    public function down(): void
    {
        Schema::table('template_ai_settings', function (Blueprint $table): void {
            $table->dropColumn('mock_mode');
        });
    }
};
