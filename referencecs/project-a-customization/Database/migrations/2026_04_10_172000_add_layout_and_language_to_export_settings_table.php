<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('export_settings', function (Blueprint $table) {
            $table->string('layout_mode')->default('comfortable')->after('show_brand_name');
            $table->string('language_default', 10)->default(config('app.locale', 'en'))->after('theme_tokens');
            $table->string('language_fallback', 10)->default(config('app.fallback_locale', 'en'))->after('language_default');
        });
    }

    public function down(): void
    {
        Schema::table('export_settings', function (Blueprint $table) {
            $table->dropColumn([
                'layout_mode',
                'language_default',
                'language_fallback',
            ]);
        });
    }
};
