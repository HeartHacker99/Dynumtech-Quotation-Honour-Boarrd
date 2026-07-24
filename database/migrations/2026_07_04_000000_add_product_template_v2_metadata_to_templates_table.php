<?php

use App\Models\Template;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('templates', function (Blueprint $table): void {
            if (! Schema::hasColumn('templates', 'template_type')) {
                $table->string('template_type')->nullable()->after('category_id')->default('custom_product');
            }

            if (! Schema::hasColumn('templates', 'editor_mode')) {
                $table->string('editor_mode')->nullable()->after('template_type')->default('flat_award_editor');
            }

            if (! Schema::hasColumn('templates', 'visibility')) {
                $table->string('visibility')->nullable()->after('editor_mode')->default('admin_only');
            }

            if (! Schema::hasColumn('templates', 'readiness_status')) {
                $table->string('readiness_status')->nullable()->after('visibility')->default('prototype');
            }

            if (! Schema::hasColumn('templates', 'is_active')) {
                $table->boolean('is_active')->default(true)->after('readiness_status');
            }

            if (! Schema::hasColumn('templates', 'editable_zones')) {
                $table->json('editable_zones')->nullable()->after('is_active');
            }

            if (! Schema::hasColumn('templates', 'template_schema')) {
                $table->json('template_schema')->nullable()->after('editable_zones');
            }

            if (! Schema::hasColumn('templates', 'product_options')) {
                $table->json('product_options')->nullable()->after('template_schema');
            }
        });

        try {
            Schema::table('templates', function (Blueprint $table): void {
                $table->index(['is_active', 'visibility', 'readiness_status'], 'templates_template_visibility_index');
                $table->index(['template_type', 'editor_mode'], 'templates_template_type_editor_mode_index');
            });
        } catch (\Throwable) {
            // Some local databases may already have one or both indexes from a partial run.
        }

        $categorySlugs = DB::table('categories')->pluck('slug', 'id');

        DB::table('templates')
            ->orderBy('id')
            ->chunkById(100, function ($templates) use ($categorySlugs): void {
                foreach ($templates as $template) {
                    $slug = $categorySlugs[$template->category_id] ?? 'custom_product';
                    $defaults = Template::defaultMetadataForCategorySlug($slug);

                    DB::table('templates')
                        ->where('id', $template->id)
                        ->update([
                            'template_type' => $defaults['template_type'],
                            'editor_mode' => $defaults['editor_mode'],
                            'visibility' => $defaults['visibility'],
                            'readiness_status' => $defaults['readiness_status'],
                            'is_active' => $defaults['is_active'],
                        ]);
                }
            });
    }

    public function down(): void
    {
        Schema::table('templates', function (Blueprint $table): void {
            try {
                $table->dropIndex('templates_template_visibility_index');
            } catch (\Throwable) {
            }

            try {
                $table->dropIndex('templates_template_type_editor_mode_index');
            } catch (\Throwable) {
            }

            foreach ([
                'template_type',
                'editor_mode',
                'visibility',
                'readiness_status',
                'is_active',
                'editable_zones',
                'template_schema',
                'product_options',
            ] as $column) {
                if (Schema::hasColumn('templates', $column)) {
                    $table->dropColumn($column);
                }
            }
        });
    }
};
