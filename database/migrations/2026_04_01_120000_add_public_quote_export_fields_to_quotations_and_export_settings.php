<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('quotations', function (Blueprint $table): void {
            $table->text('delivery_address')->nullable()->after('organization_name');
            $table->string('preview_image_path')->nullable()->after('total');
            $table->string('pdf_path')->nullable()->after('preview_image_path');
            $table->timestamp('pdf_generated_at')->nullable()->after('pdf_path');
        });

        Schema::table('export_settings', function (Blueprint $table): void {
            $table->boolean('watermark_text_enabled')->default(true)->after('watermark_enabled');
            $table->boolean('watermark_logo_enabled')->default(true)->after('watermark_text_enabled');
        });
    }

    public function down(): void
    {
        Schema::table('export_settings', function (Blueprint $table): void {
            $table->dropColumn([
                'watermark_text_enabled',
                'watermark_logo_enabled',
            ]);
        });

        Schema::table('quotations', function (Blueprint $table): void {
            $table->dropColumn([
                'delivery_address',
                'preview_image_path',
                'pdf_path',
                'pdf_generated_at',
            ]);
        });
    }
};
