<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('export_settings', function (Blueprint $table): void {
            $table->id();
            $table->string('quote_title')->default('Quotation');
            $table->string('quote_subtitle')->nullable();
            $table->text('quote_footer')->nullable();
            $table->string('quote_logo_path')->nullable();
            $table->boolean('watermark_enabled')->default(true);
            $table->string('watermark_text')->default('Creative Honour Boards');
            $table->unsignedTinyInteger('watermark_rows')->default(2);
            $table->unsignedTinyInteger('watermark_columns')->default(3);
            $table->unsignedTinyInteger('watermark_opacity')->default(18);
            $table->smallInteger('watermark_rotation')->default(-28);
            $table->unsignedSmallInteger('watermark_font_size')->default(48);
            $table->boolean('watermark_include_in_editor')->default(true);
            $table->boolean('watermark_include_in_exports')->default(true);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('export_settings');
    }
};
