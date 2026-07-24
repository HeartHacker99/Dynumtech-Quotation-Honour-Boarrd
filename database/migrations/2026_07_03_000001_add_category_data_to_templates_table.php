<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('templates', function (Blueprint $table): void {
            if (! Schema::hasColumn('templates', 'category_data')) {
                $table->json('category_data')->nullable()->after('description');
            }
        });

        DB::table('templates')
            ->whereNotNull('board_type_key')
            ->whereNotNull('board_style_key')
            ->orderBy('id')
            ->chunkById(100, function ($templates): void {
                foreach ($templates as $template) {
                    DB::table('templates')
                        ->where('id', $template->id)
                        ->update([
                            'category_data' => json_encode([
                                'board_family' => $template->board_type_key,
                                'board_style' => $template->board_style_key,
                                'finish' => $template->default_finish_key,
                                'width_mm' => $template->width_mm,
                                'height_mm' => $template->height_mm,
                                'generated_key' => $template->variant_size_key,
                                'generated_label' => $template->variant_size_label,
                                'price' => $template->price,
                                'price_on_application' => $template->price_on_application,
                            ]),
                        ]);
                }
            });
    }

    public function down(): void
    {
        Schema::table('templates', function (Blueprint $table): void {
            if (Schema::hasColumn('templates', 'category_data')) {
                $table->dropColumn('category_data');
            }
        });
    }
};
