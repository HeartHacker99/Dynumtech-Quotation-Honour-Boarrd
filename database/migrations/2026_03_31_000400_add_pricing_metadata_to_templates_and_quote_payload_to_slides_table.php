<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('templates', function (Blueprint $table): void {
            $table->string('board_type_key')->nullable()->after('description');
            $table->string('board_style_key')->nullable()->after('board_type_key');
            $table->string('default_finish_key')->nullable()->after('board_style_key');
            $table->json('pricing_data')->nullable()->after('template_payload');
        });

        Schema::table('slides', function (Blueprint $table): void {
            $table->json('quote_payload')->nullable()->after('slide_payload');
        });
    }

    public function down(): void
    {
        Schema::table('slides', function (Blueprint $table): void {
            $table->dropColumn('quote_payload');
        });

        Schema::table('templates', function (Blueprint $table): void {
            $table->dropColumn([
                'board_type_key',
                'board_style_key',
                'default_finish_key',
                'pricing_data',
            ]);
        });
    }
};
