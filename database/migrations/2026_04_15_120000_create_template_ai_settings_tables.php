<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('template_ai_settings', function (Blueprint $table): void {
            $table->id();
            $table->boolean('enabled')->default(true);
            $table->boolean('router_enabled')->default(true);
            $table->string('router_strategy')->default('priority_failover');
            $table->unsignedSmallInteger('max_provider_attempts')->default(4);
            $table->string('default_provider')->nullable();
            $table->timestamps();
        });

        Schema::create('template_ai_provider_settings', function (Blueprint $table): void {
            $table->id();
            $table->string('provider')->unique();
            $table->boolean('enabled')->default(false);
            $table->unsignedSmallInteger('priority')->default(100);
            $table->string('model')->nullable();
            $table->string('base_url')->nullable();
            $table->unsignedSmallInteger('timeout')->nullable();
            $table->text('api_key')->nullable();
            $table->string('account_id')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('template_ai_provider_settings');
        Schema::dropIfExists('template_ai_settings');
    }
};
