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
            $table->string('board_size_key')->nullable()->after('board_style_key');
            $table->index(
                ['is_global', 'user_id', 'board_type_key', 'board_style_key', 'board_size_key'],
                'templates_board_variant_lookup_index',
            );
        });

        DB::table('templates')
            ->select(['id', 'pricing_data', 'template_payload'])
            ->whereNull('board_size_key')
            ->whereNotNull('board_type_key')
            ->whereNotNull('board_style_key')
            ->orderBy('id')
            ->chunkById(100, function ($templates): void {
                foreach ($templates as $template) {
                    $pricing = is_string($template->pricing_data) ? json_decode($template->pricing_data, true) : $template->pricing_data;
                    $payload = is_string($template->template_payload) ? json_decode($template->template_payload, true) : $template->template_payload;
                    $sizeKey = trim((string) (($pricing['default_size'] ?? '') ?: ''));

                    if ($sizeKey === '' && is_array($payload)) {
                        $iterator = new RecursiveIteratorIterator(new RecursiveArrayIterator($payload));
                        foreach ($iterator as $key => $value) {
                            if ($key === 'boardSizeKey' && trim((string) $value) !== '') {
                                $sizeKey = trim((string) $value);
                                break;
                            }
                        }
                    }

                    DB::table('templates')->where('id', $template->id)->update([
                        'board_size_key' => $sizeKey !== '' ? $sizeKey : '1200x1200',
                    ]);
                }
            });
    }

    public function down(): void
    {
        Schema::table('templates', function (Blueprint $table): void {
            $table->dropIndex('templates_board_variant_lookup_index');
            $table->dropColumn('board_size_key');
        });
    }
};
