<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('customizations', function (Blueprint $table) {
            $table->id();
            $table->string('brand_name')->default('Dynumtech');
            $table->string('company_name')->nullable();
            $table->string('trading_name')->nullable();
            $table->string('logo_light_path')->nullable();
            $table->string('logo_dark_path')->nullable();
            $table->string('logo_collapsed_path')->nullable();
            $table->string('favicon_path')->nullable();
            $table->string('sidebar_brand_display')->default('logo_and_text');
            $table->string('layout_mode')->default('sidebar');
            $table->string('layout_density')->default('comfortable');
            $table->unsignedTinyInteger('radius')->default(12);
            $table->string('theme_preset')->default('emerald');
            $table->json('theme_tokens')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('customizations');
    }
};
