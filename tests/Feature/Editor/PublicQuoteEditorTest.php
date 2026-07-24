<?php

namespace Tests\Feature\Editor;

use App\Models\DeliveryOption;
use App\Models\Category;
use App\Models\ExportSetting;
use App\Models\Quotation;
use App\Models\Template;
use App\Models\User;
use Database\Seeders\CategorySeeder;
use Database\Seeders\CategoryTemplateSeeder;
use Database\Seeders\HonourBoardTemplateSeeder;
use Database\Seeders\MedalPrototypeTemplateSeeder;
use Database\Seeders\PublicCatalogTemplateSeeder;
use Database\Seeders\PlaquePrototypeTemplateSeeder;
use Illuminate\Support\Collection;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class PublicQuoteEditorTest extends TestCase
{
    use RefreshDatabase;

    public function test_public_quote_editor_route_uses_public_editor_mode(): void
    {
        $this->seed(CategorySeeder::class);
        $this->seed(HonourBoardTemplateSeeder::class);
        $this->seed(MedalPrototypeTemplateSeeder::class);
        $this->seed(PublicCatalogTemplateSeeder::class);

        ExportSetting::current()->update([
            'mid_oak_finish_price' => 72.50,
            'dark_oak_finish_price' => 144.75,
        ]);

        $this->get(route('quote-editor.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Editor/Index')
                ->where('editorConfig.mode', 'public')
                ->where('editorConfig.templateLibraryUrl', fn (string $url): bool => str_contains($url, 'category_slug=honour-boards'))
                ->where('editorConfig.templateCategories', fn (Collection $categories): bool => $categories->keys()->all() === ['honour-boards', 'medals', 'plaque', 'trophies', 'awards'])
                ->where('editorConfig.aiPlanUrl', route('editor.ai.plan'))
                ->where('editorConfig.logoUrl', '/assets/editor/logo-transparent.png')
                ->where('editorConfig.logoHref', route('quote-editor.index'))
                ->where('editorConfig.stylesUrl', fn (string $url): bool => str_contains($url, '/assets/editor/style.css'))
                ->where('editorConfig.scriptUrl', fn (string $url): bool => str_contains($url, '/assets/editor/runtime.js'))
                ->where('editorConfig.exportSettings.optional_extras.darkOakFinish.price', 144.75)
                ->where('editorConfig.exportSettings.finishPricing.0.key', 'clear')
                ->where('editorConfig.exportSettings.finishPricing.0.price', 0)
                ->where('editorConfig.exportSettings.finishPricing.0.included', true)
                ->where('editorConfig.exportSettings.finishPricing.1.key', 'frosted-green-edge')
                ->where('editorConfig.exportSettings.finishPricing.1.price', 0)
                ->where('editorConfig.exportSettings.finishPricing.1.included', true)
                ->where('editorConfig.exportSettings.finishPricing.2.key', 'light-oak')
                ->where('editorConfig.exportSettings.finishPricing.2.price', 0)
                ->where('editorConfig.exportSettings.finishPricing.2.included', true)
                ->where('editorConfig.exportSettings.finishPricing.3.key', 'mid-oak')
                ->where('editorConfig.exportSettings.finishPricing.3.price', 72.50)
                ->where('editorConfig.exportSettings.finishPricing.4.key', 'dark-oak')
                ->where('editorConfig.exportSettings.finishPricing.4.price', 144.75)
                ->missing('editorConfig.exportSettings.optional_extras.bespokeArtwork')
                ->missing('editorConfig.exportSettings.optional_extras.extraArtworkHour')
            );
    }

    public function test_authenticated_editor_index_without_slide_uses_public_quote_mode(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->get(route('editor.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Editor/Index')
                ->where('editorConfig.mode', 'public')
            );
    }

    public function test_legacy_workspace_route_redirects_to_public_quote_editor(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->get(route('editor.workspace'))
            ->assertRedirect(route('quote-editor.index'));
    }

    public function test_public_pdf_export_creates_a_draft_quotation_and_stores_files(): void
    {
        Storage::fake('public');

        ExportSetting::current()->update([
            'dark_oak_finish_price' => 144.75,
        ]);

        $deliveryOption = DeliveryOption::create([
            'name' => 'Site delivery',
            'price' => 42.50,
            'is_active' => true,
        ]);

        $template = Template::create([
            'name' => 'Traditional Straight Top',
            'template_payload' => null,
            'is_global' => true,
            'board_type_key' => 'traditional-wooden',
            'board_style_key' => 'straight-top',
            'pricing_data' => [
                'sizes' => [
                    '1200x1200' => ['label' => '1200 x 1200', 'price' => 577.52],
                ],
                'extras' => [
                    'darkOakFinish' => ['key' => 'darkOakFinish', 'label' => 'Dark Oak Finish', 'type' => 'checkbox', 'price' => 0],
                ],
            ],
        ]);

        $response = $this->post(route('quote-editor.export.pdf'), [
            'template_id' => $template->id,
            'delivery_option_id' => $deliveryOption->id,
            'customer_name' => 'Jane Client',
            'customer_email' => 'jane@example.com',
            'organization_name' => 'Example School',
            'delivery_address' => '221B Test Street',
            'board_type_key' => 'traditional-wooden',
            'board_style_key' => 'straight-top',
            'size_key' => '1200x1200',
            'extras' => ['darkOakFinish' => true],
            'quote_payload' => [
                'size' => ['label' => '1200 x 1200', 'price' => 577.52],
                'delivery_option_id' => $deliveryOption->id,
                'delivery_option' => ['id' => $deliveryOption->id, 'name' => $deliveryOption->name, 'price' => 42.50],
                'delivery_address' => '221B Test Street',
            ],
            'preview_image_file' => UploadedFile::fake()->image('preview.jpg', 1200, 675),
            'pdf_file' => UploadedFile::fake()->create('quote.pdf', 120, 'application/pdf'),
        ]);

        $response->assertCreated();

        $quotation = Quotation::firstOrFail();

        $this->assertSame('draft', $quotation->status);
        $this->assertSame('Jane Client', $quotation->customer_name);
        $this->assertSame('Example School', $quotation->organization_name);
        $this->assertSame('221B Test Street', $quotation->delivery_address);
        $this->assertSame('577.52', $quotation->base_total);
        $this->assertSame('144.75', $quotation->extras_total);
        $this->assertSame('42.50', $quotation->delivery_total);
        $this->assertSame('764.77', $quotation->total);
        $this->assertNotNull($quotation->pdf_path);
        $this->assertNotNull($quotation->preview_image_path);
        Storage::disk('public')->assertExists($quotation->pdf_path);
        Storage::disk('public')->assertExists($quotation->preview_image_path);
        $response->assertJsonPath('data.preview_url', route('quotations.preview', $quotation));
        $response->assertJsonPath('data.pdf_url', route('quotations.download-pdf', $quotation));
        $this->assertSame(144.75, data_get($quotation->quote_payload, 'extras_breakdown.0.unit_price'));
        $this->assertSame(144.75, data_get($quotation->quote_payload, 'extras_total'));
    }

    public function test_public_pdf_export_counts_only_the_selected_paid_finish_once(): void
    {
        Storage::fake('public');

        ExportSetting::current()->update([
            'mid_oak_finish_price' => 72.50,
            'dark_oak_finish_price' => 118.50,
        ]);

        $template = Template::create([
            'name' => 'Traditional Straight Top',
            'template_payload' => null,
            'is_global' => true,
            'board_type_key' => 'traditional-wooden',
            'board_style_key' => 'straight-top',
            'pricing_data' => [
                'sizes_by_finish' => [
                    'jacobean' => [
                        '1200x1200' => ['label' => '1200 x 1200', 'price' => 577.52],
                    ],
                ],
                'extras' => [
                    'midOakFinish' => ['key' => 'midOakFinish', 'label' => 'Mid Oak finish', 'type' => 'checkbox', 'price' => 1],
                    'darkOakFinish' => ['key' => 'darkOakFinish', 'label' => 'Dark Oak finish', 'type' => 'checkbox', 'price' => 1],
                ],
            ],
        ]);

        $response = $this->post(route('quote-editor.export.pdf'), [
            'template_id' => $template->id,
            'customer_name' => 'Jane Client',
            'customer_email' => 'jane@example.com',
            'board_type_key' => 'traditional-wooden',
            'board_style_key' => 'straight-top',
            'finish_key' => 'jacobean',
            'size_key' => '1200x1200',
            'extras' => [
                'midOakFinish' => true,
                'darkOakFinish' => true,
            ],
            'quote_payload' => [
                'size' => ['label' => '1200 x 1200', 'price' => 577.52],
            ],
            'preview_image_data' => 'data:image/png;base64,'.base64_encode('preview-image'),
            'pdf_file' => UploadedFile::fake()->create('quote.pdf', 120, 'application/pdf'),
        ]);

        $response->assertCreated();

        $quotation = Quotation::query()->latest('id')->firstOrFail();

        $this->assertSame('118.50', $quotation->extras_total);
        $this->assertSame('696.02', $quotation->total);
        $this->assertSame(118.50, data_get($quotation->quote_payload, 'extras_breakdown.0.unit_price'));
        $this->assertSame('darkOakFinish', data_get($quotation->quote_payload, 'extras_breakdown.0.key'));
        $this->assertSame(118.50, data_get($quotation->quote_payload, 'extras_total'));
    }

    public function test_public_product_pdf_export_does_not_require_honour_board_fields(): void
    {
        Storage::fake('public');

        $category = Category::query()->firstOrCreate(
            ['slug' => 'medals'],
            [
                'name' => 'Medals',
                'sort_order' => 1,
                'is_active' => true,
            ],
        );

        $template = Template::create([
            'name' => 'QA Medal',
            'category_id' => $category->id,
            'is_global' => true,
            'template_payload' => [
                'version' => '5.3.0',
                'objects' => [
                    ['type' => 'textbox', 'name' => 'medal_title', 'text' => 'Award Title'],
                ],
            ],
            'template_type' => 'medal',
            'editor_mode' => 'flat_award_editor',
            'visibility' => 'public',
            'readiness_status' => 'production_ready',
            'is_active' => true,
            'pricing_data' => ['price' => 25.00],
        ]);

        $response = $this->post(route('quote-editor.export.pdf'), [
            'template_id' => $template->id,
            'customer_name' => 'Medal Client',
            'customer_email' => 'medal@example.com',
            'preview_image_data' => 'data:image/png;base64,'.base64_encode('preview-image'),
            'pdf_file' => UploadedFile::fake()->create('medal-quote.pdf', 120, 'application/pdf'),
        ]);

        $response->assertCreated();
        $this->assertSame('Medal Client', Quotation::query()->latest('id')->value('customer_name'));
    }

    public function test_public_template_library_returns_backend_managed_optional_extra_prices(): void
    {
        ExportSetting::current()->update([
            'mid_oak_finish_price' => 35.00,
            'dark_oak_finish_price' => 189.25,
            'pinstripe_vinyl_border_price' => 99.10,
        ]);

        Template::create([
            'name' => 'Traditional Straight Top',
            'template_payload' => null,
            'is_global' => true,
            'board_type_key' => 'traditional-wooden',
            'board_style_key' => 'straight-top',
            'board_size_key' => '1200x1200',
            'pricing_data' => [
                'extras' => [
                    'darkOakFinish' => ['key' => 'darkOakFinish', 'label' => 'Old dark oak', 'type' => 'checkbox', 'price' => 10],
                    'border' => ['key' => 'border', 'label' => 'Old border', 'type' => 'checkbox', 'price' => 10],
                ],
            ],
        ]);

        $this->getJson(route('quote-editor.library.templates'))
            ->assertOk()
            ->assertJsonPath('data.0.board_size_key', '1200x1200')
            ->assertJsonPath('data.0.category_slug', 'honour-boards')
            ->assertJsonPath('data.0.pricing_data.extras.midOakFinish.price', 35)
            ->assertJsonPath('data.0.pricing_data.extras.darkOakFinish.price', 189.25)
            ->assertJsonPath('data.0.pricing_data.extras.border.price', 99.1);
    }

    public function test_public_template_library_returns_only_public_medal_templates_for_the_medals_category(): void
    {
        $this->seed(CategorySeeder::class);
        $this->seed(MedalPrototypeTemplateSeeder::class);
        $this->seed(PublicCatalogTemplateSeeder::class);
        $this->seed(CategoryTemplateSeeder::class);

        $medals = Category::query()->where('slug', 'medals')->firstOrFail();

        $this->getJson(route('quote-editor.library.templates', ['category_slug' => 'medals']))
            ->assertOk()
            ->assertJsonCount(3, 'data')
            ->assertJsonPath('filters.category_slug', 'medals')
            ->assertJsonPath('data.0.name', 'Round Medal')
            ->assertJsonPath('data.1.name', 'Shield Medal')
            ->assertJsonPath('data.2.name', 'Star Medal')
            ->assertJsonMissing(['name' => 'Heritage Round Medal - Gold Finish'])
            ->assertJsonMissing(['name' => 'Classic Silver Medal - 55mm'])
            ->assertJsonMissing(['name' => 'Bronze Star Medal - 60mm']);

        $this->getJson(route('quote-editor.library.templates'))
            ->assertOk()
            ->assertJsonMissing(['name' => 'Round Medal'])
            ->assertJsonMissing(['name' => 'Shield Medal'])
            ->assertJsonMissing(['name' => 'Star Medal']);
    }

    public function test_public_template_library_returns_only_public_plaque_templates(): void
    {
        $this->seed(CategorySeeder::class);
        $this->seed(PublicCatalogTemplateSeeder::class);
        $this->seed(PlaquePrototypeTemplateSeeder::class);

        $response = $this->getJson(route('quote-editor.library.templates', ['category_slug' => 'plaque']));

        $response->assertOk();
        $response->assertJsonCount(2, 'data');
        $response->assertJsonPath('filters.category_slug', 'plaque');
        $response->assertJsonPath('data.0.name', 'Classic Engraved Plaque');
        $response->assertJsonPath('data.1.name', 'Modern Presentation Plaque');
        $response->assertJsonMissing(['name' => 'Prototype Engraved Plaque']);
        $response->assertJsonMissing(['name' => 'Prototype Plaque']);
    }

    public function test_public_template_library_returns_only_public_trophy_templates(): void
    {
        $this->seed(CategorySeeder::class);
        $this->seed(PublicCatalogTemplateSeeder::class);
        $this->seed(CategoryTemplateSeeder::class);

        $response = $this->getJson(route('quote-editor.library.templates', ['category_slug' => 'trophies']));

        $response->assertOk();
        $response->assertJsonCount(2, 'data');
        $response->assertJsonPath('filters.category_slug', 'trophies');
        $response->assertJsonPath('data.0.name', 'Classic Cup Trophy');
        $response->assertJsonPath('data.1.name', 'Shield Champion Trophy');
        $response->assertJsonMissing(['name' => 'Classic Cup Trophy - 150 x 360']);
        $response->assertJsonMissing(['name' => 'Star Tower Trophy - 170 x 390']);
        $response->assertJsonMissing(['name' => 'Football Hero Trophy - 160 x 340']);
    }

    public function test_public_template_library_returns_only_public_award_templates(): void
    {
        $this->seed(CategorySeeder::class);
        $this->seed(PublicCatalogTemplateSeeder::class);
        $this->seed(CategoryTemplateSeeder::class);

        $response = $this->getJson(route('quote-editor.library.templates', ['category_slug' => 'awards']));

        $response->assertOk();
        $response->assertJsonCount(2, 'data');
        $response->assertJsonPath('filters.category_slug', 'awards');
        $response->assertJsonPath('data.0.name', 'Crystal Prism Award');
        $response->assertJsonPath('data.1.name', 'Prestige Star Award');
        $response->assertJsonMissing(['name' => 'Crystal Column Award - 180 x 260']);
        $response->assertJsonMissing(['name' => 'Glass Arch Award - 190 x 280']);
        $response->assertJsonMissing(['name' => 'Acrylic Star Award - 160 x 240']);
    }

    public function test_public_pdf_export_uses_admin_updated_template_pricing(): void
    {
        Storage::fake('public');

        $admin = User::factory()->create([
            'is_super_admin' => true,
        ]);

        $template = Template::create([
            'name' => 'Traditional Straight Top',
            'template_payload' => null,
            'is_global' => true,
            'board_type_key' => 'traditional-wooden',
            'board_style_key' => 'straight-top',
            'default_finish_key' => 'jacobean',
            'pricing_data' => [
                'sizes_by_finish' => [
                    'jacobean' => [
                        '1200x1200' => ['label' => '1200 x 1200', 'price' => 577.52],
                    ],
                ],
                'default_size' => '1200x1200',
            ],
        ]);

        $this->actingAs($admin)
            ->put(route('templates.update', $template), [
                'name' => 'Traditional Straight Top',
                'template_payload' => json_encode(['objects' => []]),
                'board_type_key' => 'traditional-wooden',
                'board_style_key' => 'straight-top',
                'default_finish_key' => 'jacobean',
                'pricing_form' => [
                    'default_size' => '1500x1200',
                    'sections' => [
                        [
                            'finish_key' => 'jacobean',
                            'sizes' => [
                                [
                                    'key' => '1500x1200',
                                    'label' => '1500 x 1200',
                                    'price' => 725.55,
                                    'is_poa' => false,
                                ],
                            ],
                        ],
                    ],
                ],
            ])
            ->assertRedirect(route('templates.index'));

        $response = $this->post(route('quote-editor.export.pdf'), [
            'template_id' => $template->id,
            'customer_name' => 'Jane Client',
            'customer_email' => 'jane@example.com',
            'board_type_key' => 'traditional-wooden',
            'board_style_key' => 'straight-top',
            'finish_key' => 'jacobean',
            'size_key' => '1500x1200',
            'extras' => [],
            'quote_payload' => [
                'size' => ['label' => '1500 x 1200', 'price' => 725.55],
            ],
            'preview_image_data' => 'data:image/png;base64,'.base64_encode('preview-image'),
            'pdf_file' => UploadedFile::fake()->create('quote.pdf', 120, 'application/pdf'),
        ]);

        $response->assertCreated();

        $quotation = Quotation::query()->latest('id')->firstOrFail();

        $this->assertSame('725.55', $quotation->base_total);
        $this->assertSame('725.55', $quotation->total);
        $this->assertSame(725.55, data_get($quotation->quote_payload, 'size.price'));
    }

    public function test_quotation_preview_route_serves_legacy_storage_paths_without_public_storage_url_access(): void
    {
        Storage::fake('public');

        $admin = User::factory()->create([
            'is_super_admin' => true,
        ]);

        Storage::disk('public')->put('quotations/previews/legacy-preview.png', 'legacy-image');

        $quotation = Quotation::create([
            'customer_name' => 'Legacy Quote',
            'status' => 'draft',
            'preview_image_path' => '/storage/quotations/previews/legacy-preview.png',
            'quote_payload' => [
                'preview_image_path' => 'https://example.com/storage/quotations/previews/legacy-preview.png',
            ],
        ]);

        $this->actingAs($admin)
            ->get(route('quotations.preview', $quotation))
            ->assertOk()
            ->assertHeader('content-type', 'image/png');
    }

    public function test_quotation_show_uses_payload_totals_when_older_record_columns_are_zero(): void
    {
        $admin = User::factory()->create([
            'is_super_admin' => true,
        ]);

        $quotation = Quotation::create([
            'customer_name' => 'Legacy Totals',
            'status' => 'draft',
            'base_total' => 0,
            'extras_total' => 0,
            'delivery_total' => 0,
            'total' => 0,
            'quote_payload' => [
                'base_total' => 577.52,
                'extras_total' => 196.75,
                'delivery_total' => 95.00,
                'total' => 869.27,
            ],
        ]);

        $this->actingAs($admin)
            ->get(route('quotations.show', $quotation))
            ->assertInertia(fn (Assert $page) => $page
                ->component('Quotations/Show')
                ->where('quotation.base_total', 577.52)
                ->where('quotation.extras_total', 196.75)
                ->where('quotation.delivery_total', 95)
                ->where('quotation.total', 869.27)
                ->where('quotation.preview_image_url', null)
            );
    }

    public function test_export_settings_logo_upload_persists_and_is_returned_to_preview(): void
    {
        Storage::fake('public');

        $admin = User::factory()->create([
            'is_super_admin' => true,
        ]);

        $response = $this->actingAs($admin)->put(route('export-settings.update'), [
            'quote_title' => 'Creative Quote',
            'quote_subtitle' => 'Preview subtitle',
            'pdf_title' => 'Creative Quote PDF',
            'pdf_subtitle' => 'PDF subtitle',
            'quote_footer' => 'Footer copy',
            'quote_logo' => UploadedFile::fake()->image('logo.png', 200, 80),
            'watermark_enabled' => true,
            'watermark_text_enabled' => true,
            'watermark_logo_enabled' => true,
            'watermark_text' => 'Quote Client Boards',
            'watermark_rows' => 2,
            'watermark_columns' => 2,
            'watermark_opacity' => 18,
            'watermark_rotation' => -28,
            'watermark_font_size' => 48,
            'watermark_include_in_editor' => true,
            'watermark_include_in_exports' => true,
            'mid_oak_finish_price' => 0.00,
            'dark_oak_finish_price' => 118.50,
            'pinstripe_vinyl_border_price' => 82.40,
            'vinyl_dividing_line_price' => 35.00,
            'full_colour_printed_logo_laminated_price' => 94.00,
            'single_colour_vinyl_logo_price' => 64.05,
            'polished_brass_fixings_price' => 68.98,
            'additional_entries_price' => 2.75,
            'bespoke_artwork_price' => 50.00,
            'extra_artwork_hour_price' => 50.00,
        ]);

        $response->assertRedirect(route('export-settings.edit'));

        $setting = ExportSetting::current();

        $this->assertNotNull($setting->quote_logo_path);
        $this->assertFileExists(public_path($setting->quote_logo_path));

        $this->actingAs($admin)
            ->get(route('export-settings.edit'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('ExportSettings/Edit')
                ->where('exportSetting.pdf_title', 'Creative Quote PDF')
                ->where('exportSetting.pdf_subtitle', 'PDF subtitle')
                ->where('exportSetting.quote_logo_path', $setting->quote_logo_path)
                ->where('exportSetting.quote_logo_url', $setting->logoUrl())
                ->where('exportSetting.optional_extras.0.field', 'mid_oak_finish_price')
                ->where('exportSetting.optional_extras.1.field', 'dark_oak_finish_price')
                ->missing('exportSetting.optional_extras.10')
            );

        $this->assertStringStartsWith('/uploads/export-settings/', $setting->logoUrl());
    }
}
