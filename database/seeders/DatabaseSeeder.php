<?php

namespace Database\Seeders;

use App\Models\User;
// use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $this->call(CategorySeeder::class);
        $this->call(HonourBoardTemplateSeeder::class);
        $this->call(CategoryTemplateSeeder::class);
        $this->call(MedalPrototypeTemplateSeeder::class);
        $this->call(PlaquePrototypeTemplateSeeder::class);
        $this->call(PublicCatalogTemplateSeeder::class);
        $this->call(QuotationWorkflowSeeder::class);

        User::query()->firstOrCreate(
            ['email' => 'test@example.com'],
            [
                'name' => 'Test User',
                'password' => bcrypt('password'),
            ],
        );
    }
}
