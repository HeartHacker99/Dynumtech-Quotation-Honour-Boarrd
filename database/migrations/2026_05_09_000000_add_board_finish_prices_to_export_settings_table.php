<?php

use App\Models\ExportSetting;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('export_settings', function (Blueprint $table): void {
            $table->decimal('mid_oak_finish_price', 10, 2)->default(0)->after('watermark_include_in_exports');
            $table->decimal('wood_red_finish_price', 10, 2)->default(0)->after('dark_oak_finish_price');
        });

        ExportSetting::query()->each(function (ExportSetting $setting): void {
            $setting->forceFill([
                'mid_oak_finish_price' => $setting->mid_oak_finish_price ?? 0,
                'wood_red_finish_price' => $setting->wood_red_finish_price ?? 0,
            ])->save();
        });
    }

    public function down(): void
    {
        Schema::table('export_settings', function (Blueprint $table): void {
            $table->dropColumn([
                'mid_oak_finish_price',
                'wood_red_finish_price',
            ]);
        });
    }
};
