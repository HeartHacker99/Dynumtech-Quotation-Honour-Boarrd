<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('quotations', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('template_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('delivery_option_id')->nullable()->constrained()->nullOnDelete();
            $table->string('customer_name');
            $table->string('customer_email')->nullable();
            $table->string('customer_phone')->nullable();
            $table->string('organization_name')->nullable();
            $table->string('status')->default('draft');
            $table->string('board_type_key')->nullable();
            $table->string('board_style_key')->nullable();
            $table->string('finish_key')->nullable();
            $table->string('size_key')->nullable();
            $table->json('extras')->nullable();
            $table->decimal('base_total', 10, 2)->default(0);
            $table->decimal('extras_total', 10, 2)->default(0);
            $table->decimal('delivery_total', 10, 2)->default(0);
            $table->decimal('total', 10, 2)->default(0);
            $table->json('quote_payload')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('quotations');
    }
};
