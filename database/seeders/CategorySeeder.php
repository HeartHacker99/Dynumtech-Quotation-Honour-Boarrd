<?php

namespace Database\Seeders;

use App\Models\Category;
use Illuminate\Database\Seeder;

class CategorySeeder extends Seeder
{
    public function run(): void
    {
        foreach ($this->categories() as $category) {
            Category::query()->updateOrCreate(
                ['slug' => $category['slug']],
                $category,
            );
        }
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    protected function categories(): array
    {
        return [
            [
                'name' => 'Honour Boards',
                'slug' => 'honour-boards',
                'description' => 'Shared and private honour board templates.',
                'icon' => null,
                'sort_order' => 1,
                'is_active' => true,
            ],
            [
                'name' => 'Medals',
                'slug' => 'medals',
                'description' => 'Templates for medals.',
                'icon' => '🏅',
                'sort_order' => 2,
                'is_active' => true,
            ],
            [
                'name' => 'Awards',
                'slug' => 'awards',
                'description' => 'Templates for awards.',
                'icon' => null,
                'sort_order' => 3,
                'is_active' => true,
            ],
            [
                'name' => 'Plaques',
                'slug' => 'plaque',
                'description' => 'Templates for plaques.',
                'icon' => null,
                'sort_order' => 4,
                'is_active' => true,
            ],
            [
                'name' => 'Trophies',
                'slug' => 'trophies',
                'description' => 'Templates for trophies.',
                'icon' => '🏆',
                'sort_order' => 5,
                'is_active' => true,
            ],
        ];
    }
}
