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
            $table->decimal('dark_oak_finish_price', 10, 2)->default(118.50);
            $table->decimal('pinstripe_vinyl_border_price', 10, 2)->default(82.40);
            $table->decimal('vinyl_dividing_line_price', 10, 2)->default(35.00);
            $table->decimal('full_colour_printed_logo_laminated_price', 10, 2)->default(94.00);
            $table->decimal('single_colour_vinyl_logo_price', 10, 2)->default(64.05);
            $table->decimal('polished_brass_fixings_price', 10, 2)->default(68.98);
            $table->decimal('additional_entries_price', 10, 2)->default(2.75);
            $table->decimal('bespoke_artwork_price', 10, 2)->default(50.00);
            $table->decimal('extra_artwork_hour_price', 10, 2)->default(50.00);
        });

        ExportSetting::query()->each(function (ExportSetting $setting): void {
            $setting->forceFill(ExportSetting::optionalExtraDefaults())->save();
        });
    }

    public function down(): void
    {
        Schema::table('export_settings', function (Blueprint $table): void {
            $table->dropColumn([
                'dark_oak_finish_price',
                'pinstripe_vinyl_border_price',
                'vinyl_dividing_line_price',
                'full_colour_printed_logo_laminated_price',
                'single_colour_vinyl_logo_price',
                'polished_brass_fixings_price',
                'additional_entries_price',
                'bespoke_artwork_price',
                'extra_artwork_hour_price',
            ]);
        });
    }
};
