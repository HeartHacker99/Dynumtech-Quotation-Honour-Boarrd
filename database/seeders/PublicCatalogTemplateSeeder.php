<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Template;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class PublicCatalogTemplateSeeder extends Seeder
{
    public function run(): void
    {
        $superAdmin = $this->ensureSuperAdmin();

        foreach ($this->templates() as $index => $templateData) {
            $category = Category::query()
                ->where('slug', $templateData['category_slug'])
                ->first();

            if (! $category) {
                continue;
            }

            $attributes = [
                'name' => $templateData['name'],
                'description' => $templateData['description'],
                'category_id' => $category->id,
                'user_id' => null,
                'created_by_user_id' => $superAdmin->id,
                'is_global' => true,
                'order_column' => 980 + $index,
                'thumbnail_path' => null,
                'thumbnail_data' => null,
                'template_payload' => $templateData['template_payload'],
                'category_data' => $templateData['category_data'],
                'template_type' => $templateData['template_type'],
                'editor_mode' => $templateData['editor_mode'],
                'visibility' => 'public',
                'readiness_status' => 'production_ready',
                'is_active' => true,
                'editable_zones' => $templateData['editable_zones'],
                'template_schema' => $templateData['template_schema'],
                'product_options' => $templateData['product_options'],
                'board_type_key' => null,
                'board_style_key' => null,
                'board_size_key' => null,
                'default_finish_key' => null,
                'width_mm' => $templateData['width_mm'],
                'height_mm' => $templateData['height_mm'],
                'variant_size_key' => $templateData['variant_size_key'],
                'variant_size_label' => $templateData['variant_size_label'],
                'price' => $templateData['price'],
                'price_on_application' => false,
                'pricing_data' => [
                    'currency' => 'GBP',
                    'price' => $templateData['price'],
                    'price_on_application' => false,
                    'variant_size_key' => $templateData['variant_size_key'],
                    'variant_size_label' => $templateData['variant_size_label'],
                    'width_mm' => $templateData['width_mm'],
                    'height_mm' => $templateData['height_mm'],
                    'display_price' => sprintf('£%.2f', $templateData['price']),
                ],
            ];

            $template = Template::withTrashed()->updateOrCreate(
                ['legacy_template_key' => $templateData['legacy_template_key']],
                $attributes,
            );

            if ($template->trashed()) {
                $template->restore();
            }
        }
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    protected function templates(): array
    {
        return array_merge(
            $this->plaqueTemplates(),
            $this->trophyTemplates(),
            $this->awardTemplates(),
        );
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    protected function plaqueTemplates(): array
    {
        return [
            [
                'category_slug' => 'plaque',
                'legacy_template_key' => 'public-template:plaque:classic-engraved-01',
                'name' => 'Classic Engraved Plaque',
                'description' => 'A warm walnut plaque with a gold plate and a clean, production-ready engraving layout.',
                'width_mm' => 280,
                'height_mm' => 360,
                'variant_size_key' => '280x360',
                'variant_size_label' => '280mm x 360mm',
                'price' => 58.50,
                'thumbnail_label' => 'Classic Plaque',
                'thumbnail_accent' => '#8b5a2b',
                'template_type' => 'plaque',
                'editor_mode' => 'flat_award_editor',
                'template_payload' => $this->plaquePayload(
                    baseFill: '#5b3d26',
                    plateFill: '#ddc995',
                    title: 'Award Title',
                    recipient: 'Recipient Name',
                    message: 'Message line one'."\n".'Message line two',
                    date: 'Date / Year',
                ),
                'template_schema' => $this->plaqueSchema(
                    baseKey: 'plaque_base',
                    plateKey: 'plaque_plate',
                    titleKey: 'plaque_title',
                    recipientKey: 'plaque_recipient',
                    messageKey: 'plaque_message',
                    dateKey: 'plaque_date',
                    logoKey: 'plaque_logo_placeholder',
                ),
                'editable_zones' => [
                    ['key' => 'title', 'label' => 'Award Title', 'type' => 'text', 'required' => true, 'object_name' => 'plaque_title'],
                    ['key' => 'recipient', 'label' => 'Recipient Name', 'type' => 'text', 'required' => true, 'object_name' => 'plaque_recipient'],
                    ['key' => 'message', 'label' => 'Message', 'type' => 'text', 'required' => false, 'object_name' => 'plaque_message'],
                    ['key' => 'date', 'label' => 'Date / Year', 'type' => 'text', 'required' => false, 'object_name' => 'plaque_date'],
                    ['key' => 'logo', 'label' => 'Logo', 'type' => 'logo', 'required' => false, 'object_name' => 'plaque_logo_placeholder'],
                ],
                'category_data' => [
                    'plaque_type' => 'classic-engraved',
                    'style' => 'portrait',
                    'material' => 'walnut',
                    'finish' => 'gold-plate',
                    'base_finish' => 'walnut',
                    'engraving_option' => 'laser-engraved',
                ],
                'product_options' => [
                    'materialOptions' => ['walnut', 'mahogany', 'black_wood'],
                    'finishOptions' => ['gold-plate', 'silver-plate', 'satin', 'matte'],
                    'styleOptions' => ['portrait', 'landscape'],
                    'colorOptions' => [
                        'base' => ['#5b3d26', '#432f1d', '#1f1a17'],
                        'plate' => ['#ddc995', '#f0e0b4', '#d8dbe1'],
                    ],
                ],
            ],
            [
                'category_slug' => 'plaque',
                'legacy_template_key' => 'public-template:plaque:modern-presentation-02',
                'name' => 'Modern Presentation Plaque',
                'description' => 'A clean matte plaque with a bright centre plate and a more contemporary presentation feel.',
                'width_mm' => 300,
                'height_mm' => 380,
                'variant_size_key' => '300x380',
                'variant_size_label' => '300mm x 380mm',
                'price' => 61.25,
                'thumbnail_label' => 'Modern Plaque',
                'thumbnail_accent' => '#44515c',
                'template_type' => 'plaque',
                'editor_mode' => 'flat_award_editor',
                'template_payload' => $this->plaquePayload(
                    baseFill: '#2f3a42',
                    plateFill: '#eef1ea',
                    title: 'Award Title',
                    recipient: 'Recipient Name',
                    message: 'Recognition message goes here',
                    date: 'Date / Year',
                    includeHeaderBand: true,
                    headerBandFill: '#74808a',
                ),
                'template_schema' => $this->plaqueSchema(
                    baseKey: 'plaque_base',
                    plateKey: 'plaque_plate',
                    titleKey: 'plaque_title',
                    recipientKey: 'plaque_recipient',
                    messageKey: 'plaque_message',
                    dateKey: 'plaque_date',
                    logoKey: 'plaque_logo_placeholder',
                    includeHeaderBand: true,
                ),
                'editable_zones' => [
                    ['key' => 'title', 'label' => 'Award Title', 'type' => 'text', 'required' => true, 'object_name' => 'plaque_title'],
                    ['key' => 'recipient', 'label' => 'Recipient Name', 'type' => 'text', 'required' => true, 'object_name' => 'plaque_recipient'],
                    ['key' => 'message', 'label' => 'Message', 'type' => 'text', 'required' => false, 'object_name' => 'plaque_message'],
                    ['key' => 'date', 'label' => 'Date / Year', 'type' => 'text', 'required' => false, 'object_name' => 'plaque_date'],
                    ['key' => 'logo', 'label' => 'Logo', 'type' => 'logo', 'required' => false, 'object_name' => 'plaque_logo_placeholder'],
                ],
                'category_data' => [
                    'plaque_type' => 'modern-presentation',
                    'style' => 'landscape',
                    'material' => 'black_wood',
                    'finish' => 'silver-plate',
                    'base_finish' => 'charcoal',
                    'engraving_option' => 'etched-plate',
                ],
                'product_options' => [
                    'materialOptions' => ['black_wood', 'walnut', 'oak'],
                    'finishOptions' => ['silver-plate', 'gold-plate', 'satin', 'matte'],
                    'styleOptions' => ['portrait', 'landscape'],
                    'colorOptions' => [
                        'base' => ['#2f3a42', '#5a6067', '#1f2328'],
                        'plate' => ['#eef1ea', '#dce4e8', '#f5f1dc'],
                    ],
                ],
            ],
        ];
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    protected function trophyTemplates(): array
    {
        return [
            [
                'category_slug' => 'trophies',
                'legacy_template_key' => 'public-template:trophies:classic-cup-01',
                'name' => 'Classic Cup Trophy',
                'description' => 'A clean cup trophy with twin handles, a bright stem, and a presentation plate.',
                'width_mm' => 180,
                'height_mm' => 420,
                'variant_size_key' => '180x420',
                'variant_size_label' => '180mm x 420mm',
                'price' => 132.00,
                'thumbnail_label' => 'Classic Trophy',
                'thumbnail_accent' => '#c79a2b',
                'template_type' => 'trophy',
                'editor_mode' => 'trophy_editor',
                'template_payload' => $this->trophyPayload(
                    cupFill: '#d7b34a',
                    stemFill: '#c89e31',
                    baseFill: '#3d3024',
                    plateFill: '#f1e3ad',
                    title: 'Trophy Title',
                    recipient: 'Recipient Name',
                    date: 'Date / Year',
                ),
                'template_schema' => $this->trophySchema(
                    cupKey: 'trophy_cup',
                    handleLeftKey: 'trophy_handle_left',
                    handleRightKey: 'trophy_handle_right',
                    stemKey: 'trophy_stem',
                    baseKey: 'trophy_base',
                    plateKey: 'trophy_plate',
                    titleKey: 'trophy_title',
                    recipientKey: 'trophy_recipient',
                    dateKey: 'trophy_date',
                    logoKey: 'trophy_logo_placeholder',
                ),
                'editable_zones' => [
                    ['key' => 'title', 'label' => 'Award Title', 'type' => 'text', 'required' => true, 'object_name' => 'trophy_title'],
                    ['key' => 'recipient', 'label' => 'Recipient Name', 'type' => 'text', 'required' => true, 'object_name' => 'trophy_recipient'],
                    ['key' => 'date', 'label' => 'Date / Year', 'type' => 'text', 'required' => false, 'object_name' => 'trophy_date'],
                    ['key' => 'logo', 'label' => 'Logo', 'type' => 'logo', 'required' => false, 'object_name' => 'trophy_logo_placeholder'],
                ],
                'category_data' => [
                    'trophy_type' => 'classic-cup',
                    'style' => 'competition',
                    'material' => 'metal',
                    'finish' => 'gold-polished',
                    'base_option' => 'black-base',
                    'topper_option' => 'cup',
                    'engraving_plate_option' => 'front-plate',
                ],
                'product_options' => [
                    'materialOptions' => ['metal', 'acrylic'],
                    'finishOptions' => ['gold-polished', 'silver-polished', 'brushed', 'matte'],
                    'styleOptions' => ['competition', 'classic'],
                    'colorOptions' => [
                        'cup' => ['#d7b34a', '#c79a2b', '#f0d98b'],
                        'base' => ['#3d3024', '#251d15'],
                    ],
                ],
            ],
            [
                'category_slug' => 'trophies',
                'legacy_template_key' => 'public-template:trophies:shield-champion-02',
                'name' => 'Shield Champion Trophy',
                'description' => 'A shield-style trophy with bold lines, a premium crest, and a broad display base.',
                'width_mm' => 190,
                'height_mm' => 430,
                'variant_size_key' => '190x430',
                'variant_size_label' => '190mm x 430mm',
                'price' => 145.75,
                'thumbnail_label' => 'Shield Trophy',
                'thumbnail_accent' => '#8c6a13',
                'template_type' => 'trophy',
                'editor_mode' => 'trophy_editor',
                'template_payload' => $this->trophyPayload(
                    cupFill: '#c6a126',
                    stemFill: '#9f7a16',
                    baseFill: '#54422d',
                    plateFill: '#f0de9a',
                    title: 'Champion Trophy',
                    recipient: 'Recipient Name',
                    date: 'Date / Year',
                    useShieldBody: true,
                ),
                'template_schema' => $this->trophySchema(
                    cupKey: 'trophy_cup',
                    handleLeftKey: 'trophy_handle_left',
                    handleRightKey: 'trophy_handle_right',
                    stemKey: 'trophy_stem',
                    baseKey: 'trophy_base',
                    plateKey: 'trophy_plate',
                    titleKey: 'trophy_title',
                    recipientKey: 'trophy_recipient',
                    dateKey: 'trophy_date',
                    logoKey: 'trophy_logo_placeholder',
                ),
                'editable_zones' => [
                    ['key' => 'title', 'label' => 'Award Title', 'type' => 'text', 'required' => true, 'object_name' => 'trophy_title'],
                    ['key' => 'recipient', 'label' => 'Recipient Name', 'type' => 'text', 'required' => true, 'object_name' => 'trophy_recipient'],
                    ['key' => 'date', 'label' => 'Date / Year', 'type' => 'text', 'required' => false, 'object_name' => 'trophy_date'],
                    ['key' => 'logo', 'label' => 'Logo', 'type' => 'logo', 'required' => false, 'object_name' => 'trophy_logo_placeholder'],
                ],
                'category_data' => [
                    'trophy_type' => 'shield-champion',
                    'style' => 'championship',
                    'material' => 'metal',
                    'finish' => 'championship-gold',
                    'base_option' => 'walnut-base',
                    'topper_option' => 'shield',
                    'engraving_plate_option' => 'front-plate',
                ],
                'product_options' => [
                    'materialOptions' => ['metal', 'resin'],
                    'finishOptions' => ['championship-gold', 'gold-polished', 'brushed', 'matte'],
                    'styleOptions' => ['championship', 'shield'],
                    'colorOptions' => [
                        'cup' => ['#c6a126', '#9f7a16', '#f0d98b'],
                        'base' => ['#54422d', '#33271b'],
                    ],
                ],
            ],
        ];
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    protected function awardTemplates(): array
    {
        return [
            [
                'category_slug' => 'awards',
                'legacy_template_key' => 'public-template:awards:crystal-prism-01',
                'name' => 'Crystal Prism Award',
                'description' => 'A tall crystal-style award with a central panel and polished accent band.',
                'width_mm' => 180,
                'height_mm' => 280,
                'variant_size_key' => '180x280',
                'variant_size_label' => '180mm x 280mm',
                'price' => 96.00,
                'thumbnail_label' => 'Crystal Award',
                'thumbnail_accent' => '#3f6477',
                'template_type' => 'corporate_award',
                'editor_mode' => 'flat_award_editor',
                'template_payload' => $this->awardPayload(
                    bodyFill: '#d7e4ea',
                    panelFill: '#f8f4ea',
                    accentFill: '#3f6477',
                    title: 'Award Title',
                    recipient: 'Recipient Name',
                    date: 'Date / Year',
                ),
                'template_schema' => $this->awardSchema(
                    bodyKey: 'award_body',
                    panelKey: 'award_panel',
                    accentKey: 'award_accent',
                    titleKey: 'award_title',
                    recipientKey: 'award_recipient',
                    dateKey: 'award_date',
                    logoKey: 'award_logo_placeholder',
                ),
                'editable_zones' => [
                    ['key' => 'title', 'label' => 'Award Title', 'type' => 'text', 'required' => true, 'object_name' => 'award_title'],
                    ['key' => 'recipient', 'label' => 'Recipient Name', 'type' => 'text', 'required' => true, 'object_name' => 'award_recipient'],
                    ['key' => 'date', 'label' => 'Date / Year', 'type' => 'text', 'required' => false, 'object_name' => 'award_date'],
                    ['key' => 'logo', 'label' => 'Logo', 'type' => 'logo', 'required' => false, 'object_name' => 'award_logo_placeholder'],
                ],
                'category_data' => [
                    'award_type' => 'crystal-prism',
                    'style' => 'tall-prism',
                    'material' => 'crystal',
                    'finish' => 'clear',
                    'base_option' => 'glass-base',
                    'engraving_option' => 'front-panel',
                ],
                'product_options' => [
                    'materialOptions' => ['crystal', 'glass', 'acrylic'],
                    'finishOptions' => ['clear', 'frosted', 'polished', 'matte'],
                    'styleOptions' => ['tall-prism', 'presentation'],
                    'colorOptions' => [
                        'body' => ['#d7e4ea', '#c6dce4', '#eef3f6'],
                        'accent' => ['#3f6477', '#64798a', '#9aa6ae'],
                    ],
                ],
            ],
            [
                'category_slug' => 'awards',
                'legacy_template_key' => 'public-template:awards:prestige-star-02',
                'name' => 'Prestige Star Award',
                'description' => 'A refined star award with a broad presentation base and a strong centre panel.',
                'width_mm' => 190,
                'height_mm' => 300,
                'variant_size_key' => '190x300',
                'variant_size_label' => '190mm x 300mm',
                'price' => 108.50,
                'thumbnail_label' => 'Star Award',
                'thumbnail_accent' => '#7a5e2f',
                'template_type' => 'corporate_award',
                'editor_mode' => 'flat_award_editor',
                'template_payload' => $this->awardPayload(
                    bodyFill: '#f1deb0',
                    panelFill: '#fff7df',
                    accentFill: '#7a5e2f',
                    title: 'Award Title',
                    recipient: 'Recipient Name',
                    date: 'Date / Year',
                    useStarBody: true,
                ),
                'template_schema' => $this->awardSchema(
                    bodyKey: 'award_body',
                    panelKey: 'award_panel',
                    accentKey: 'award_accent',
                    titleKey: 'award_title',
                    recipientKey: 'award_recipient',
                    dateKey: 'award_date',
                    logoKey: 'award_logo_placeholder',
                ),
                'editable_zones' => [
                    ['key' => 'title', 'label' => 'Award Title', 'type' => 'text', 'required' => true, 'object_name' => 'award_title'],
                    ['key' => 'recipient', 'label' => 'Recipient Name', 'type' => 'text', 'required' => true, 'object_name' => 'award_recipient'],
                    ['key' => 'date', 'label' => 'Date / Year', 'type' => 'text', 'required' => false, 'object_name' => 'award_date'],
                    ['key' => 'logo', 'label' => 'Logo', 'type' => 'logo', 'required' => false, 'object_name' => 'award_logo_placeholder'],
                ],
                'category_data' => [
                    'award_type' => 'prestige-star',
                    'style' => 'presentation',
                    'material' => 'acrylic',
                    'finish' => 'frosted-gold',
                    'base_option' => 'walnut-base',
                    'engraving_option' => 'front-panel',
                ],
                'product_options' => [
                    'materialOptions' => ['acrylic', 'glass', 'crystal'],
                    'finishOptions' => ['frosted-gold', 'clear', 'polished', 'matte'],
                    'styleOptions' => ['presentation', 'star'],
                    'colorOptions' => [
                        'body' => ['#f1deb0', '#fff2cb', '#d2c4a3'],
                        'accent' => ['#7a5e2f', '#9b7b42', '#4f4030'],
                    ],
                ],
            ],
        ];
    }

    /**
     * @param  array<string, mixed>  $templateData
     * @return array<string, mixed>
     */
    protected function plaquePayload(
        string $baseFill,
        string $plateFill,
        string $title,
        string $recipient,
        string $message,
        string $date,
        bool $includeHeaderBand = false,
        ?string $headerBandFill = null,
    ): array {
        $objects = [
            $this->rectObject(18, 18, 864, 584, $baseFill, '#342216', 0, 24, 24, 'plaque_base', true, true),
            $this->rectObject(60, 60, 780, 500, $plateFill, '#8b7347', 4, 18, 18, 'plaque_plate', true, true),
        ];

        if ($includeHeaderBand) {
            $objects[] = $this->rectObject(90, 88, 720, 16, $headerBandFill ?? '#74808a', '#74808a', 0, 6, 6, 'plaque_header_band', true, true);
        }

        return [
            'version' => '5.3.0',
            'backgroundColor' => '#f4ead9',
            'width' => 900,
            'height' => 620,
            'objects' => array_values(array_filter(array_merge($objects, [
                $this->textbox(120, 104, 660, 48, $title, 32, '#2b2012', '700', 'center', 'plaque_title', 'title'),
                $this->textbox(120, 168, 660, 46, $recipient, 28, '#2b2012', '600', 'center', 'plaque_recipient', 'recipient'),
                $this->textbox(120, 232, 660, 92, $message, 18, '#4b3927', '400', 'center', 'plaque_message', 'message'),
                $this->textbox(120, 348, 250, 40, $date, 18, '#4b3927', '600', 'left', 'plaque_date', 'date'),
                $this->rectObject(586, 330, 196, 126, 'rgba(255,255,255,0.18)', '#8b7347', 3, 12, 12, 'plaque_logo_placeholder', true, true, [10, 6]),
                $this->textbox(600, 372, 168, 28, 'Logo', 16, '#7a6442', '600', 'center', 'plaque_logo_label', 'logo', [
                    'role' => 'helper',
                    'depth' => 0,
                    'material' => 'decal',
                    'layer' => 99,
                    'render' => false,
                ]),
            ]))),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    protected function plaqueSchema(
        string $baseKey,
        string $plateKey,
        string $titleKey,
        string $recipientKey,
        string $messageKey,
        string $dateKey,
        string $logoKey,
        bool $includeHeaderBand = false,
    ): array {
        $vectorParts = [
            ['key' => $baseKey, 'type' => 'rect', 'label' => 'Plaque base', 'locked' => false],
            ['key' => $plateKey, 'type' => 'rect', 'label' => 'Plaque plate', 'locked' => false],
        ];

        if ($includeHeaderBand) {
            $vectorParts[] = ['key' => 'plaque_header_band', 'type' => 'rect', 'label' => 'Header band', 'locked' => false];
        }

        $vectorParts[] = ['key' => $logoKey, 'type' => 'rect', 'label' => 'Logo placeholder', 'locked' => false];

        return [
            'version' => 1,
            'product' => 'plaque',
            'editorMode' => 'flat_award_editor',
            'surface' => [
                'width' => 900,
                'height' => 620,
                'unit' => 'px',
            ],
            'safeArea' => [
                'x' => 60,
                'y' => 60,
                'width' => 780,
                'height' => 500,
            ],
            'engravingArea' => [
                'x' => 120,
                'y' => 104,
                'width' => 660,
                'height' => 310,
            ],
            'vectorParts' => $vectorParts,
            'editableZones' => [
                ['key' => 'title', 'label' => 'Award Title', 'type' => 'text', 'required' => true, 'object_name' => $titleKey],
                ['key' => 'recipient', 'label' => 'Recipient Name', 'type' => 'text', 'required' => true, 'object_name' => $recipientKey],
                ['key' => 'message', 'label' => 'Message', 'type' => 'text', 'required' => false, 'object_name' => $messageKey],
                ['key' => 'date', 'label' => 'Date / Year', 'type' => 'text', 'required' => false, 'object_name' => $dateKey],
                ['key' => 'logo', 'label' => 'Logo', 'type' => 'logo', 'required' => false, 'object_name' => $logoKey],
            ],
            'materialOptions' => ['walnut', 'mahogany', 'black_wood', 'gold_plate', 'silver_plate'],
            'finishOptions' => ['gold-plate', 'silver-plate', 'satin', 'matte'],
            'styleOptions' => ['portrait', 'landscape'],
            'colorOptions' => [
                'base' => ['#5b3d26', '#2f3a42'],
                'plate' => ['#ddc995', '#eef1ea'],
            ],
        ];
    }

    /**
     * @param  array<string, mixed>  $templateData
     * @return array<string, mixed>
     */
    protected function trophyPayload(
        string $cupFill,
        string $stemFill,
        string $baseFill,
        string $plateFill,
        string $title,
        string $recipient,
        string $date,
        bool $useShieldBody = false,
    ): array {
        $bodyPoints = $useShieldBody
            ? [
                ['x' => 240, 'y' => 150],
                ['x' => 580, 'y' => 150],
                ['x' => 620, 'y' => 310],
                ['x' => 410, 'y' => 390],
                ['x' => 200, 'y' => 310],
            ]
            : [
                ['x' => 245, 'y' => 150],
                ['x' => 555, 'y' => 150],
                ['x' => 600, 'y' => 290],
                ['x' => 200, 'y' => 290],
            ];

        return [
            'version' => '5.3.0',
            'backgroundColor' => '#f7f1e7',
            'width' => 820,
            'height' => 960,
            'objects' => [
                $this->polygonObject($bodyPoints, $cupFill, '#8d6d1d', 5, 'trophy_cup', true, true),
                $this->ellipseObject(150, 160, 140, 170, 'transparent', '#c79a2b', 18, 'trophy_handle_left', true, true),
                $this->ellipseObject(530, 160, 140, 170, 'transparent', '#c79a2b', 18, 'trophy_handle_right', true, true),
                $this->rectObject(388, 292, 44, 138, $stemFill, '#8d6d1d', 0, 12, 12, 'trophy_stem', true, true),
                $this->rectObject(250, 524, 320, 112, $baseFill, '#251d15', 0, 16, 16, 'trophy_base', true, true),
                $this->rectObject(300, 560, 220, 42, $plateFill, '#b89c58', 3, 8, 8, 'trophy_plate', true, true),
                $this->rectObject(330, 222, 160, 98, 'rgba(255,255,255,0.18)', '#f4e4aa', 3, 14, 14, 'trophy_logo_placeholder', true, true, [8, 5]),
                $this->textbox(340, 254, 140, 28, 'Logo', 16, '#6e5a2c', '600', 'center', 'trophy_logo_label', 'logo', [
                    'role' => 'helper',
                    'depth' => 0,
                    'material' => 'decal',
                    'layer' => 99,
                    'render' => false,
                ]),
                $this->textbox(230, 650, 360, 52, $title, 30, '#2a2012', '700', 'center', 'trophy_title', 'title'),
                $this->textbox(230, 702, 360, 42, $recipient, 22, '#5b472c', '600', 'center', 'trophy_recipient', 'recipient'),
                $this->textbox(310, 750, 200, 34, $date, 18, '#5b472c', '600', 'center', 'trophy_date', 'date'),
            ],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    protected function trophySchema(
        string $cupKey,
        string $handleLeftKey,
        string $handleRightKey,
        string $stemKey,
        string $baseKey,
        string $plateKey,
        string $titleKey,
        string $recipientKey,
        string $dateKey,
        string $logoKey,
    ): array {
        return [
            'version' => 1,
            'product' => 'trophy',
            'editorMode' => 'trophy_editor',
            'surface' => [
                'width' => 820,
                'height' => 960,
                'unit' => 'px',
            ],
            'safeArea' => [
                'x' => 120,
                'y' => 140,
                'width' => 580,
                'height' => 700,
            ],
            'engravingArea' => [
                'x' => 230,
                'y' => 640,
                'width' => 360,
                'height' => 160,
            ],
            'vectorParts' => [
                ['key' => $cupKey, 'type' => 'polygon', 'label' => 'Trophy cup', 'locked' => false],
                ['key' => $handleLeftKey, 'type' => 'ellipse', 'label' => 'Left handle', 'locked' => false],
                ['key' => $handleRightKey, 'type' => 'ellipse', 'label' => 'Right handle', 'locked' => false],
                ['key' => $stemKey, 'type' => 'rect', 'label' => 'Stem', 'locked' => false],
                ['key' => $baseKey, 'type' => 'rect', 'label' => 'Base', 'locked' => false],
                ['key' => $plateKey, 'type' => 'rect', 'label' => 'Plate', 'locked' => false],
                ['key' => $logoKey, 'type' => 'rect', 'label' => 'Logo placeholder', 'locked' => false],
            ],
            'editableZones' => [
                ['key' => 'title', 'label' => 'Award Title', 'type' => 'text', 'required' => true, 'object_name' => $titleKey],
                ['key' => 'recipient', 'label' => 'Recipient Name', 'type' => 'text', 'required' => true, 'object_name' => $recipientKey],
                ['key' => 'date', 'label' => 'Date / Year', 'type' => 'text', 'required' => false, 'object_name' => $dateKey],
                ['key' => 'logo', 'label' => 'Logo', 'type' => 'logo', 'required' => false, 'object_name' => $logoKey],
            ],
            'materialOptions' => ['metal', 'resin'],
            'finishOptions' => ['gold-polished', 'silver-polished', 'brushed', 'matte'],
            'styleOptions' => ['competition', 'championship', 'shield'],
            'colorOptions' => [
                'cup' => ['#d7b34a', '#c79a2b', '#f0d98b'],
                'base' => ['#3d3024', '#54422d'],
            ],
        ];
    }

    /**
     * @param  array<string, mixed>  $templateData
     * @return array<string, mixed>
     */
    protected function awardPayload(
        string $bodyFill,
        string $panelFill,
        string $accentFill,
        string $title,
        string $recipient,
        string $date,
        bool $useStarBody = false,
    ): array {
        $bodyPoints = $useStarBody
            ? [
                ['x' => 380, 'y' => 72],
                ['x' => 430, 'y' => 180],
                ['x' => 545, 'y' => 180],
                ['x' => 455, 'y' => 252],
                ['x' => 488, 'y' => 372],
                ['x' => 380, 'y' => 304],
                ['x' => 272, 'y' => 372],
                ['x' => 305, 'y' => 252],
                ['x' => 215, 'y' => 180],
                ['x' => 330, 'y' => 180],
            ]
            : [
                ['x' => 380, 'y' => 72],
                ['x' => 500, 'y' => 182],
                ['x' => 472, 'y' => 392],
                ['x' => 288, 'y' => 392],
                ['x' => 260, 'y' => 182],
            ];

        return [
            'version' => '5.3.0',
            'backgroundColor' => '#f5f1e8',
            'width' => 760,
            'height' => 980,
            'objects' => [
                $this->polygonObject($bodyPoints, $bodyFill, '#6f8d98', 5, 'award_body', true, true),
                $this->rectObject(250, 300, 260, 180, $panelFill, '#a79f8b', 3, 14, 14, 'award_panel', true, true),
                $this->rectObject(300, 150, 160, 16, $accentFill, '#6f8d98', 0, 8, 8, 'award_accent', true, true),
                $this->rectObject(300, 318, 160, 94, 'rgba(255,255,255,0.20)', '#a79f8b', 3, 12, 12, 'award_logo_placeholder', true, true, [8, 5]),
                $this->textbox(314, 350, 132, 28, 'Logo', 16, '#6d675a', '600', 'center', 'award_logo_label', 'logo', [
                    'role' => 'helper',
                    'depth' => 0,
                    'material' => 'decal',
                    'layer' => 99,
                    'render' => false,
                ]),
                $this->textbox(190, 530, 380, 54, $title, 30, '#1b2730', '700', 'center', 'award_title', 'title'),
                $this->textbox(190, 584, 380, 44, $recipient, 22, '#4f5f67', '600', 'center', 'award_recipient', 'recipient'),
                $this->textbox(250, 636, 260, 34, $date, 18, '#4f5f67', '600', 'center', 'award_date', 'date'),
            ],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    protected function awardSchema(
        string $bodyKey,
        string $panelKey,
        string $accentKey,
        string $titleKey,
        string $recipientKey,
        string $dateKey,
        string $logoKey,
    ): array {
        return [
            'version' => 1,
            'product' => 'award',
            'editorMode' => 'flat_award_editor',
            'surface' => [
                'width' => 760,
                'height' => 980,
                'unit' => 'px',
            ],
            'safeArea' => [
                'x' => 140,
                'y' => 120,
                'width' => 480,
                'height' => 760,
            ],
            'engravingArea' => [
                'x' => 190,
                'y' => 520,
                'width' => 380,
                'height' => 180,
            ],
            'vectorParts' => [
                ['key' => $bodyKey, 'type' => 'polygon', 'label' => 'Award body', 'locked' => false],
                ['key' => $panelKey, 'type' => 'rect', 'label' => 'Award panel', 'locked' => false],
                ['key' => $accentKey, 'type' => 'rect', 'label' => 'Award accent', 'locked' => false],
                ['key' => $logoKey, 'type' => 'rect', 'label' => 'Logo placeholder', 'locked' => false],
            ],
            'editableZones' => [
                ['key' => 'title', 'label' => 'Award Title', 'type' => 'text', 'required' => true, 'object_name' => $titleKey],
                ['key' => 'recipient', 'label' => 'Recipient Name', 'type' => 'text', 'required' => true, 'object_name' => $recipientKey],
                ['key' => 'date', 'label' => 'Date / Year', 'type' => 'text', 'required' => false, 'object_name' => $dateKey],
                ['key' => 'logo', 'label' => 'Logo', 'type' => 'logo', 'required' => false, 'object_name' => $logoKey],
            ],
            'materialOptions' => ['crystal', 'glass', 'acrylic'],
            'finishOptions' => ['clear', 'frosted', 'polished', 'matte'],
            'styleOptions' => ['tall-prism', 'presentation', 'star'],
            'colorOptions' => [
                'body' => ['#d7e4ea', '#f1deb0', '#fff2cb'],
                'accent' => ['#3f6477', '#7a5e2f', '#9aa6ae'],
            ],
        ];
    }

    protected function rectObject(
        int $left,
        int $top,
        int $width,
        int $height,
        string $fill,
        string $stroke,
        int $strokeWidth,
        int $rx,
        int $ry,
        string $name,
        bool $selectable,
        bool $evented,
        ?array $strokeDashArray = null,
        ?array $preview3d = null,
    ): array {
        $preview3d ??= $this->inferPreview3dMetadata($name, 'rect', $fill);

        return array_filter([
            'type' => 'rect',
            'version' => '5.3.0',
            'originX' => 'left',
            'originY' => 'top',
            'left' => $left,
            'top' => $top,
            'width' => $width,
            'height' => $height,
            'fill' => $fill,
            'stroke' => $stroke,
            'strokeWidth' => $strokeWidth,
            'strokeDashArray' => $strokeDashArray,
            'rx' => $rx,
            'ry' => $ry,
            'angle' => 0,
            'opacity' => 1,
            'selectable' => $selectable,
            'evented' => $evented,
            'hasControls' => $selectable,
            'hasBorders' => $selectable,
            'lockMovementX' => ! $selectable,
            'lockMovementY' => ! $selectable,
            'lockScalingX' => ! $selectable,
            'lockScalingY' => ! $selectable,
            'lockRotation' => ! $selectable,
            'excludeFromExport' => false,
            'name' => $name,
            'preview3d' => $preview3d,
        ], static fn (mixed $value): bool => $value !== null);
    }

    protected function ellipseObject(
        int $left,
        int $top,
        int $width,
        int $height,
        string $fill,
        string $stroke,
        int $strokeWidth,
        string $name,
        bool $selectable,
        bool $evented,
        ?array $preview3d = null,
    ): array {
        $preview3d ??= $this->inferPreview3dMetadata($name, 'ellipse', $fill);

        return array_filter([
            'type' => 'ellipse',
            'version' => '5.3.0',
            'originX' => 'left',
            'originY' => 'top',
            'left' => $left,
            'top' => $top,
            'width' => $width,
            'height' => $height,
            'fill' => $fill,
            'stroke' => $stroke,
            'strokeWidth' => $strokeWidth,
            'angle' => 0,
            'opacity' => 1,
            'selectable' => $selectable,
            'evented' => $evented,
            'hasControls' => $selectable,
            'hasBorders' => $selectable,
            'lockMovementX' => ! $selectable,
            'lockMovementY' => ! $selectable,
            'lockScalingX' => ! $selectable,
            'lockScalingY' => ! $selectable,
            'lockRotation' => ! $selectable,
            'excludeFromExport' => false,
            'name' => $name,
            'preview3d' => $preview3d,
        ], static fn (mixed $value): bool => $value !== null);
    }

    /**
     * @param  array<int, array{x: int, y: int}>  $points
     */
    protected function polygonObject(
        array $points,
        string $fill,
        string $stroke,
        int $strokeWidth,
        string $name,
        bool $selectable,
        bool $evented,
        ?array $preview3d = null,
    ): array {
        $preview3d ??= $this->inferPreview3dMetadata($name, 'polygon', $fill);

        $minX = min(array_map(static fn (array $point): int => (int) $point['x'], $points));
        $minY = min(array_map(static fn (array $point): int => (int) $point['y'], $points));
        $normalizedPoints = array_map(
            static fn (array $point): array => [
                'x' => (int) $point['x'] - $minX,
                'y' => (int) $point['y'] - $minY,
            ],
            $points,
        );

        return array_filter([
            'type' => 'polygon',
            'version' => '5.3.0',
            'originX' => 'left',
            'originY' => 'top',
            'left' => $minX,
            'top' => $minY,
            'points' => $normalizedPoints,
            'fill' => $fill,
            'stroke' => $stroke,
            'strokeWidth' => $strokeWidth,
            'angle' => 0,
            'opacity' => 1,
            'selectable' => $selectable,
            'evented' => $evented,
            'hasControls' => $selectable,
            'hasBorders' => $selectable,
            'lockMovementX' => ! $selectable,
            'lockMovementY' => ! $selectable,
            'lockScalingX' => ! $selectable,
            'lockScalingY' => ! $selectable,
            'lockRotation' => ! $selectable,
            'excludeFromExport' => false,
            'name' => $name,
            'preview3d' => $preview3d,
        ], static fn (mixed $value): bool => $value !== null);
    }

    protected function textbox(
        int $left,
        int $top,
        int $width,
        int $height,
        string $text,
        int $fontSize,
        string $fill,
        string $fontWeight = '400',
        string $textAlign = 'center',
        ?string $name = null,
        ?string $editorRole = null,
        ?array $preview3d = null,
    ): array {
        $resolvedName = $name ?? '';
        if ($preview3d === null) {
            $preview3d = str_contains(strtolower($resolvedName), 'label')
                ? [
                    'role' => 'helper',
                    'depth' => 0,
                    'material' => 'decal',
                    'layer' => 99,
                    'render' => false,
                ]
                : $this->inferPreview3dMetadata($resolvedName, 'textbox', $fill, $editorRole);
        }

        return array_filter([
            'type' => 'textbox',
            'version' => '5.3.0',
            'originX' => 'left',
            'originY' => 'top',
            'left' => $left,
            'top' => $top,
            'width' => $width,
            'height' => $height,
            'text' => $text,
            'fontSize' => $fontSize,
            'fontFamily' => 'Georgia',
            'fontWeight' => $fontWeight,
            'fill' => $fill,
            'textAlign' => $textAlign,
            'selectable' => true,
            'evented' => true,
            'editable' => true,
            'styles' => (object) [],
            'name' => $name,
            'editorRole' => $editorRole,
            'preview3d' => $preview3d,
        ], static fn (mixed $value): bool => $value !== null);
    }

    protected function inferPreview3dMetadata(
        string $name,
        string $type,
        string $fill = '',
        ?string $editorRole = null,
    ): array {
        $normalizedName = strtolower($name);
        $normalizedFill = strtolower($fill);

        $role = match (true) {
            str_contains($normalizedName, 'label') => 'helper',
            str_contains($normalizedName, 'logo_placeholder') => 'logo',
            str_contains($normalizedName, 'logo') => 'logo',
            str_contains($normalizedName, 'title'),
            str_contains($normalizedName, 'recipient'),
            str_contains($normalizedName, 'date'),
            str_contains($normalizedName, 'message') => 'text',
            str_contains($normalizedName, 'body'),
            str_contains($normalizedName, 'base'),
            str_contains($normalizedName, 'cup'),
            str_contains($normalizedName, 'shield'),
            str_contains($normalizedName, 'star'),
            str_contains($normalizedName, 'panel'),
            str_contains($normalizedName, 'plate') => 'body',
            str_contains($normalizedName, 'accent'),
            str_contains($normalizedName, 'ring'),
            str_contains($normalizedName, 'badge'),
            str_contains($normalizedName, 'stem'),
            str_contains($normalizedName, 'ribbon') => 'decoration',
            default => match ($type) {
                'textbox', 'text', 'i-text' => 'text',
                'image' => 'logo',
                default => 'decoration',
            },
        };

        if ($editorRole === 'logo' && ! str_contains($normalizedName, 'label')) {
            $role = 'logo';
        }

        $material = match (true) {
            $role === 'helper' => 'decal',
            $role === 'text' => 'engraving',
            $role === 'logo' => 'decal',
            str_contains($normalizedFill, 'd7b34a'),
            str_contains($normalizedFill, 'f0d98b'),
            str_contains($normalizedFill, 'c6a126'),
            str_contains($normalizedFill, 'f1deb0'),
            str_contains($normalizedFill, 'f6e9bd'),
            str_contains($normalizedFill, 'd7e4ea'),
            str_contains($normalizedFill, 'eef1ea'),
            str_contains($normalizedFill, 'c6dce4') => 'gold',
            str_contains($normalizedFill, '3f6477'),
            str_contains($normalizedFill, '64798a'),
            str_contains($normalizedFill, '9aa6ae'),
            str_contains($normalizedFill, 'eef3f6') => 'silver',
            str_contains($normalizedFill, '7a5e2f'),
            str_contains($normalizedFill, '54422d'),
            str_contains($normalizedFill, '5b3d26'),
            str_contains($normalizedFill, '3d3024'),
            str_contains($normalizedFill, '2f3a42'),
            str_contains($normalizedFill, '251d15') => 'wood',
            default => 'metal',
        };

        $depth = match ($role) {
            'body' => 14,
            'text' => 0.4,
            'logo' => 1,
            'helper' => 0,
            default => 2,
        };

        $layer = match ($role) {
            'body' => 1,
            'decoration' => 3,
            'logo' => 4,
            'text' => 5,
            'helper' => 99,
            default => 10,
        };

        return [
            'role' => $role,
            'depth' => $depth,
            'material' => $material,
            'layer' => $layer,
            'render' => $role !== 'helper',
        ];
    }

    protected function ensureSuperAdmin(): User
    {
        $superAdmin = User::query()->find(1);

        $payload = [
            'name' => 'Super Admin',
            'email' => 'admin@dynumtech.com',
            'password' => Hash::make('admin123'),
            'is_super_admin' => true,
            'is_active' => true,
            'email_verified_at' => now(),
        ];

        if ($superAdmin) {
            $superAdmin->forceFill($payload)->save();

            return $superAdmin;
        }

        $superAdmin = new User();
        $superAdmin->forceFill(['id' => 1] + $payload);
        $superAdmin->save();

        return $superAdmin;
    }
}
