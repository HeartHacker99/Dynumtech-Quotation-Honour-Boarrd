<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('export_settings', function (Blueprint $table): void {
            $table->string('pdf_title')->default('Quotation')->after('quote_subtitle');
            $table->string('pdf_subtitle')->nullable()->after('pdf_title');
        });

        DB::table('export_settings')->update([
            'pdf_title' => DB::raw('COALESCE(NULLIF(quote_title, \'\'), \'Quotation\')'),
            'pdf_subtitle' => DB::raw('quote_subtitle'),
        ]);
    }

    public function down(): void
    {
        Schema::table('export_settings', function (Blueprint $table): void {
            $table->dropColumn([
                'pdf_title',
                'pdf_subtitle',
            ]);
        });
    }
};
