<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('slides', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('template_id')->nullable()->constrained()->nullOnDelete();
            $table->string('name');
            $table->unsignedInteger('duration')->default(10);
            $table->unsignedInteger('order_column')->default(0);
            $table->string('preview_image_path')->nullable();
            $table->json('slide_payload')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['user_id', 'order_column']);
            $table->index('template_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('slides');
    }
};
