<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Template;
use Illuminate\Database\Seeder;

class CategoryTemplateSeeder extends Seeder
{
    /**
     * This seeder used to create medal/award/trophy templates from SVG artwork.
     * Those rows were not micro-editable in Fabric because the product body was
     * a single image/SVG layer. PublicCatalogTemplateSeeder and
     * MedalPrototypeTemplateSeeder now create the object-based templates instead.
     */
    public function run(): void
    {
        $categoryIds = Category::query()
            ->whereIn('slug', ['medals', 'awards', 'trophies', 'plaque'])
            ->pluck('id');

        Template::withTrashed()
            ->where('is_global', true)
            ->where(function ($query): void {
                $query
                    ->where('legacy_template_key', 'like', 'category-template:%')
                    ->orWhere('legacy_template_key', 'like', 'legacy-category-template:%');
            })
            ->when($categoryIds->isNotEmpty(), fn ($query) => $query->whereIn('category_id', $categoryIds))
            ->forceDelete();
    }
}
