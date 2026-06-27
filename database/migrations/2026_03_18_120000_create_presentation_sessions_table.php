<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('presentation_sessions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('project_key')->default('default');
            $table->foreignId('active_slide_id')->nullable()->constrained('slides')->nullOnDelete();
            $table->string('selected_view')->nullable();
            $table->timestamp('last_seen_at')->nullable();
            $table->timestamps();

            $table->unique(['user_id', 'project_key']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('presentation_sessions');
    }
};
