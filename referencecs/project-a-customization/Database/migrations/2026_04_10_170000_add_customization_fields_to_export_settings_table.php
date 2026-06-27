<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('export_settings', function (Blueprint $table) {
            $table->string('brand_name')->nullable()->after('quote_logo_path');
            $table->string('app_logo_path')->nullable()->after('brand_name');
            $table->string('favicon_path')->nullable()->after('app_logo_path');
            $table->boolean('show_brand_name')->default(true)->after('favicon_path');
            $table->string('theme_preset')->default(config('customization.default_theme_preset', 'dynumtech'))->after('show_brand_name');
            $table->json('theme_tokens')->nullable()->after('theme_preset');
        });
    }

    public function down(): void
    {
        Schema::table('export_settings', function (Blueprint $table) {
            $table->dropColumn([
                'brand_name',
                'app_logo_path',
                'favicon_path',
                'show_brand_name',
                'theme_preset',
                'theme_tokens',
            ]);
        });
    }
};
