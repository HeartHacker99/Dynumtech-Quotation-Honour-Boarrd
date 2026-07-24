<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('categories', function (Blueprint $table): void {
            $table->id();
            $table->string('name');
            $table->string('slug')->unique();
            $table->text('description')->nullable();
            $table->string('icon')->nullable();
            $table->integer('sort_order')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->index(['is_active', 'sort_order']);
        });

        Schema::table('templates', function (Blueprint $table): void {
            $table->foreignId('category_id')
                ->nullable()
                ->after('user_id')
                ->constrained('categories')
                ->nullOnDelete();

            $table->index(['category_id', 'order_column']);
        });

        DB::table('categories')->insert([
            [
                'name' => 'Honour Boards',
                'slug' => 'honour-boards',
                'description' => 'Shared and private honour board templates.',
                'icon' => null,
                'sort_order' => 1,
                'is_active' => true,
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'name' => 'Medals',
                'slug' => 'medals',
                'description' => 'Templates for medals.',
                'icon' => '🏅',
                'sort_order' => 2,
                'is_active' => true,
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'name' => 'Awards',
                'slug' => 'awards',
                'description' => 'Templates for awards.',
                'icon' => null,
                'sort_order' => 3,
                'is_active' => true,
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'name' => 'Trophies',
                'slug' => 'trophies',
                'description' => 'Templates for trophies.',
                'icon' => '🏆',
                'sort_order' => 4,
                'is_active' => true,
                'created_at' => now(),
                'updated_at' => now(),
            ],
        ]);

        $honourBoardCategoryId = DB::table('categories')
            ->where('slug', 'honour-boards')
            ->value('id');

        if ($honourBoardCategoryId !== null) {
            DB::table('templates')->update([
                'category_id' => $honourBoardCategoryId,
            ]);
        }
    }

    public function down(): void
    {
        Schema::table('templates', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('category_id');
        });

        Schema::dropIfExists('categories');
    }
};
