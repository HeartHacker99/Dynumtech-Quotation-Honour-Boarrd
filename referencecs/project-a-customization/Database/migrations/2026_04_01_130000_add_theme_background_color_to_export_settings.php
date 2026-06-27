<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('export_settings', function (Blueprint $table): void {
            $table->string('theme_background_color', 20)
                ->default('#E6F4E7')
                ->after('quote_logo_path');
        });
    }

    public function down(): void
    {
        Schema::table('export_settings', function (Blueprint $table): void {
            $table->dropColumn('theme_background_color');
        });
    }
};
