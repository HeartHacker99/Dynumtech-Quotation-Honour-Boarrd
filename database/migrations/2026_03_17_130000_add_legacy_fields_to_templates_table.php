<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('templates', function (Blueprint $table): void {
            $table->string('legacy_template_key')->nullable()->after('description');
            $table->longText('thumbnail_data')->nullable()->after('thumbnail_path');

            $table->index('legacy_template_key');
        });
    }

    public function down(): void
    {
        Schema::table('templates', function (Blueprint $table): void {
            $table->dropIndex(['legacy_template_key']);
            $table->dropColumn(['legacy_template_key', 'thumbnail_data']);
        });
    }
};
