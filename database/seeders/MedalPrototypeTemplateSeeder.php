<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Template;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class MedalPrototypeTemplateSeeder extends Seeder
{
    public function run(): void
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
        } else {
            $superAdmin = new User();
            $superAdmin->forceFill(['id' => 1] + $payload);
            $superAdmin->save();
        }

        $medalCategory = Category::query()->updateOrCreate(
            ['slug' => 'medals'],
            [
                'name' => 'Medals',
                'description' => 'Templates for medals.',
                'icon' => '🏅',
                'sort_order' => 2,
                'is_active' => true,
            ],
        );

        foreach ($this->medalTemplates() as $templateData) {
            $template = Template::withTrashed()->updateOrCreate(
                ['legacy_template_key' => $templateData['legacy_template_key']],
                [
                    'name' => $templateData['name'],
                    'description' => $templateData['description'],
                    'category_id' => $medalCategory->id,
                    'user_id' => null,
                    'created_by_user_id' => $superAdmin->id,
                    'is_global' => true,
                    'order_column' => $templateData['order_column'],
                    'thumbnail_path' => null,
                    'thumbnail_data' => null,
                    'template_payload' => $templateData['template_payload'],
                    'category_data' => $templateData['category_data'],
                    'template_type' => 'medal',
                    'editor_mode' => 'medal_editor',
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
                        'production_ready' => true,
                        'variant_size_key' => $templateData['variant_size_key'],
                        'variant_size_label' => $templateData['variant_size_label'],
                    ],
                ],
            );

            if ($template->trashed()) {
                $template->restore();
            }
        }
    }

    /**
     * @return array<string, mixed>
     */
    protected function medalTemplates(): array
    {
        return [
            $this->buildMedalTemplate(
                legacyTemplateKey: 'medal-template:prototype-round-01',
                name: 'Round Medal',
                description: 'Public MVP-ready round medal with layered ribbon, ring, badge, and editable text zones.',
                orderColumn: 970,
                widthMm: 60,
                heightMm: 60,
                variantSizeKey: '60x60',
                variantSizeLabel: '60mm diameter',
                price: 12.50,
                templatePayload: $this->buildRoundMedalPayload(),
                categoryData: [
                    'product_family' => 'public-round-medal',
                    'medal_type' => 'round',
                    'shape' => 'round',
                    'material' => 'metal',
                    'finish' => 'gold',
                    'ribbon_option' => 'royal-blue',
                    'engraving_option' => 'center-badge',
                    'diameter_mm' => 60,
                ],
            ),
            $this->buildMedalTemplate(
                legacyTemplateKey: 'medal-template:public-shield-01',
                name: 'Shield Medal',
                description: 'Public MVP-ready shield medal with strong vector geometry and editable branding zones.',
                orderColumn: 971,
                widthMm: 66,
                heightMm: 74,
                variantSizeKey: '66x74',
                variantSizeLabel: '66mm x 74mm',
                price: 15.75,
                templatePayload: $this->buildShieldMedalPayload(),
                categoryData: [
                    'product_family' => 'public-shield-medal',
                    'medal_type' => 'shield',
                    'shape' => 'shield',
                    'material' => 'metal',
                    'finish' => 'silver',
                    'ribbon_option' => 'red-navy',
                    'engraving_option' => 'crest-badge',
                    'width_mm' => 66,
                    'height_mm' => 74,
                ],
            ),
            $this->buildMedalTemplate(
                legacyTemplateKey: 'medal-template:public-star-01',
                name: 'Star Medal',
                description: 'Public MVP-ready star medal with layered points, ring detail, and editable presentation text.',
                orderColumn: 972,
                widthMm: 70,
                heightMm: 70,
                variantSizeKey: '70x70',
                variantSizeLabel: '70mm diameter',
                price: 16.90,
                templatePayload: $this->buildStarMedalPayload(),
                categoryData: [
                    'product_family' => 'public-star-medal',
                    'medal_type' => 'star',
                    'shape' => 'star',
                    'material' => 'metal',
                    'finish' => 'bronze',
                    'ribbon_option' => 'crimson',
                    'engraving_option' => 'star-badge',
                    'diameter_mm' => 70,
                ],
            ),
        ];
    }

    /**
     * @param  array<string, mixed>  $categoryData
     * @return array<string, mixed>
     */
    protected function buildMedalTemplate(
        string $legacyTemplateKey,
        string $name,
        string $description,
        int $orderColumn,
        int $widthMm,
        int $heightMm,
        string $variantSizeKey,
        string $variantSizeLabel,
        float $price,
        array $templatePayload,
        array $categoryData,
    ): array {
        $editableZones = $this->editableZones();
        $templateSchema = [
            'version' => 1,
            'product' => 'medal',
            'editorMode' => 'medal_editor',
            'surface' => [
                'width' => 720,
                'height' => 760,
                'unit' => 'px',
            ],
            'safeArea' => [
                'x' => 80,
                'y' => 120,
                'width' => 560,
                'height' => 500,
            ],
            'editableZones' => $editableZones,
            'vectorParts' => [
                [
                    'key' => 'ribbon_left',
                    'type' => 'rect',
                    'label' => 'Ribbon left',
                    'locked' => false,
                ],
                [
                    'key' => 'ribbon_right',
                    'type' => 'rect',
                    'label' => 'Ribbon right',
                    'locked' => false,
                ],
                [
                    'key' => 'medal_body',
                    'type' => 'vector',
                    'label' => 'Medal body',
                    'locked' => false,
                ],
                [
                    'key' => 'medal_inner_ring',
                    'type' => 'vector',
                    'label' => 'Inner ring',
                    'locked' => false,
                ],
                [
                    'key' => 'medal_center_badge',
                    'type' => 'vector',
                    'label' => 'Center badge',
                    'locked' => false,
                ],
                [
                    'key' => 'medal_logo_placeholder',
                    'type' => 'rect',
                    'label' => 'Logo placeholder',
                    'locked' => false,
                ],
            ],
            'materialOptions' => [
                'gold',
                'silver',
                'bronze',
                'antique-brass',
            ],
            'finishOptions' => [
                'polished',
                'brushed',
                'antique',
                'matte',
            ],
            'shapeOptions' => [
                'round',
                'shield',
                'star',
            ],
            'ribbonOptions' => [
                'royal-blue',
                'red-navy',
                'crimson',
                'green',
                'black',
                'white',
                'tri-colour',
            ],
            'colorOptions' => [
                'ribbon' => ['navy', 'red', 'green', 'black', 'white', 'tri-colour'],
                'body' => ['gold', 'silver', 'bronze'],
            ],
        ];

        return [
            'legacy_template_key' => $legacyTemplateKey,
            'name' => $name,
            'description' => $description,
            'order_column' => $orderColumn,
            'width_mm' => $widthMm,
            'height_mm' => $heightMm,
            'variant_size_key' => $variantSizeKey,
            'variant_size_label' => $variantSizeLabel,
            'price' => $price,
            'template_payload' => $templatePayload,
            'template_schema' => $templateSchema,
            'editable_zones' => $editableZones,
            'product_options' => [
                'materialOptions' => $templateSchema['materialOptions'],
                'finishOptions' => $templateSchema['finishOptions'],
                'shapeOptions' => $templateSchema['shapeOptions'],
                'ribbonOptions' => $templateSchema['ribbonOptions'],
                'colorOptions' => $templateSchema['colorOptions'],
            ],
            'category_data' => array_merge($categoryData, [
                'canvas_surface' => [
                    'width' => 720,
                    'height' => 760,
                    'unit' => 'px',
                ],
                'generated_key' => $variantSizeKey,
                'generated_label' => $variantSizeLabel,
                'price' => $price,
                'price_on_application' => false,
            ]),
        ];
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    protected function editableZones(): array
    {
        return [
            [
                'key' => 'title',
                'label' => 'Award Title',
                'type' => 'text',
                'required' => true,
                'object_name' => 'medal_title',
            ],
            [
                'key' => 'recipient',
                'label' => 'Recipient Name',
                'type' => 'text',
                'required' => true,
                'object_name' => 'medal_recipient',
            ],
            [
                'key' => 'date',
                'label' => 'Date / Year',
                'type' => 'text',
                'required' => false,
                'object_name' => 'medal_date',
            ],
            [
                'key' => 'logo',
                'label' => 'Logo',
                'type' => 'logo',
                'required' => false,
                'object_name' => 'medal_logo_placeholder',
            ],
            [
                'key' => 'center_badge',
                'label' => 'Center badge',
                'type' => 'shape',
                'required' => false,
                'object_name' => 'medal_center_badge',
            ],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    protected function buildRoundMedalPayload(): array
    {
        return [
            'version' => '5.3.0',
            'backgroundColor' => '#f7f2e7',
            'width' => 720,
            'height' => 760,
            'objects' => [
                $this->rectObject(160, 40, 120, 160, '#254b8d', '#17315d', 2, 'ribbon_left', true, true, -8),
                $this->rectObject(440, 40, 120, 160, '#254b8d', '#17315d', 2, 'ribbon_right', true, true, 8),
                $this->ellipseObject(188, 142, 344, 344, '#d7b34a', '#9a7523', 6, 'medal_body', true, true),
                $this->ellipseObject(224, 178, 272, 272, 'rgba(255,255,255,0.08)', '#f4e4aa', 8, 'medal_inner_ring', true, true),
                $this->ellipseObject(286, 240, 148, 148, '#f6e9bd', '#9a7523', 4, 'medal_center_badge', true, true),
                $this->rectObject(304, 260, 112, 92, 'rgba(255,255,255,0.16)', '#9a7523', 3, 'medal_logo_placeholder', true, true, null, [8, 6], 10, 10),
                $this->textbox(300, 292, 120, 30, 'Logo Placeholder', 15, '#6b5b45', '600', 'center', 'medal_logo_label', [
                    'role' => 'helper',
                    'depth' => 0,
                    'material' => 'decal',
                    'layer' => 99,
                    'render' => false,
                ]),
                $this->textbox(108, 514, 504, 54, 'Award Title', 34, '#261d11', '700', 'center', 'medal_title'),
                $this->textbox(108, 574, 504, 44, 'Recipient Name', 26, '#261d11', '600', 'center', 'medal_recipient'),
                $this->textbox(108, 628, 504, 34, 'Date / Year', 18, '#564632', '600', 'center', 'medal_date'),
            ],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    protected function buildShieldMedalPayload(): array
    {
        return [
            'version' => '5.3.0',
            'backgroundColor' => '#f7f2e7',
            'width' => 720,
            'height' => 760,
            'objects' => [
                $this->rectObject(168, 34, 106, 170, '#a73447', '#6f2130', 2, 'ribbon_left', true, true, -12),
                $this->rectObject(446, 34, 106, 170, '#1f4c7f', '#17315d', 2, 'ribbon_right', true, true, 12),
                $this->polygonObject(180, 136, 360, 356, [
                    ['x' => 180, 'y' => 18],
                    ['x' => 314, 'y' => 64],
                    ['x' => 334, 'y' => 176],
                    ['x' => 270, 'y' => 300],
                    ['x' => 180, 'y' => 338],
                    ['x' => 90, 'y' => 300],
                    ['x' => 26, 'y' => 176],
                    ['x' => 46, 'y' => 64],
                ], '#d9b15e', '#8d6730', 6, 'medal_body'),
                $this->polygonObject(210, 166, 300, 292, [
                    ['x' => 150, 'y' => 14],
                    ['x' => 268, 'y' => 52],
                    ['x' => 280, 'y' => 148],
                    ['x' => 240, 'y' => 244],
                    ['x' => 150, 'y' => 274],
                    ['x' => 60, 'y' => 244],
                    ['x' => 20, 'y' => 148],
                    ['x' => 32, 'y' => 52],
                ], 'rgba(255,255,255,0.08)', '#f5e3af', 8, 'medal_inner_ring'),
                $this->ellipseObject(286, 240, 148, 148, '#f6e9bd', '#8d6730', 4, 'medal_center_badge', true, true),
                $this->rectObject(304, 260, 112, 92, 'rgba(255,255,255,0.16)', '#8d6730', 3, 'medal_logo_placeholder', true, true, null, [8, 6], 10, 10),
                $this->textbox(300, 292, 120, 30, 'Logo Placeholder', 15, '#6b5b45', '600', 'center', 'medal_logo_label', [
                    'role' => 'helper',
                    'depth' => 0,
                    'material' => 'decal',
                    'layer' => 99,
                    'render' => false,
                ]),
                $this->textbox(108, 514, 504, 54, 'Award Title', 34, '#261d11', '700', 'center', 'medal_title'),
                $this->textbox(108, 574, 504, 44, 'Recipient Name', 26, '#261d11', '600', 'center', 'medal_recipient'),
                $this->textbox(108, 628, 504, 34, 'Date / Year', 18, '#564632', '600', 'center', 'medal_date'),
            ],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    protected function buildStarMedalPayload(): array
    {
        return [
            'version' => '5.3.0',
            'backgroundColor' => '#f7f2e7',
            'width' => 720,
            'height' => 760,
            'objects' => [
                $this->rectObject(160, 38, 118, 156, '#b83343', '#7d2130', 2, 'ribbon_left', true, true, -10),
                $this->rectObject(442, 38, 118, 156, '#b83343', '#7d2130', 2, 'ribbon_right', true, true, 10),
                $this->polygonObject(176, 136, 368, 352, [
                    ['x' => 184, 'y' => 14],
                    ['x' => 224, 'y' => 122],
                    ['x' => 340, 'y' => 122],
                    ['x' => 244, 'y' => 192],
                    ['x' => 280, 'y' => 300],
                    ['x' => 184, 'y' => 236],
                    ['x' => 88, 'y' => 300],
                    ['x' => 124, 'y' => 192],
                    ['x' => 28, 'y' => 122],
                    ['x' => 144, 'y' => 122],
                ], '#d7b34a', '#9a7523', 6, 'medal_body'),
                $this->ellipseObject(226, 176, 268, 268, 'rgba(255,255,255,0.1)', '#f4e4aa', 8, 'medal_inner_ring', true, true),
                $this->ellipseObject(286, 238, 148, 148, '#f6e9bd', '#9a7523', 4, 'medal_center_badge', true, true),
                $this->rectObject(304, 260, 112, 92, 'rgba(255,255,255,0.16)', '#9a7523', 3, 'medal_logo_placeholder', true, true, null, [8, 6], 10, 10),
                $this->textbox(300, 292, 120, 30, 'Logo Placeholder', 15, '#6b5b45', '600', 'center', 'medal_logo_label', [
                    'role' => 'helper',
                    'depth' => 0,
                    'material' => 'decal',
                    'layer' => 99,
                    'render' => false,
                ]),
                $this->textbox(108, 514, 504, 54, 'Award Title', 34, '#261d11', '700', 'center', 'medal_title'),
                $this->textbox(108, 574, 504, 44, 'Recipient Name', 26, '#261d11', '600', 'center', 'medal_recipient'),
                $this->textbox(108, 628, 504, 34, 'Date / Year', 18, '#564632', '600', 'center', 'medal_date'),
            ],
        ];
    }

    /**
     * @param  array<array{ x: int, y: int }>  $points
     */
    protected function polygonObject(
        int $left,
        int $top,
        int $width,
        int $height,
        array $points,
        string $fill,
        string $stroke,
        int $strokeWidth,
        string $name,
        ?array $preview3d = null,
    ): array {
        $preview3d ??= $this->inferPreview3dMetadata($name, 'polygon', $fill);

        return array_filter([
            'type' => 'polygon',
            'version' => '5.3.0',
            'originX' => 'left',
            'originY' => 'top',
            'left' => $left,
            'top' => $top,
            'width' => $width,
            'height' => $height,
            'points' => $points,
            'fill' => $fill,
            'stroke' => $stroke,
            'strokeWidth' => $strokeWidth,
            'angle' => 0,
            'opacity' => 1,
            'selectable' => true,
            'evented' => true,
            'hasControls' => true,
            'hasBorders' => true,
            'lockMovementX' => false,
            'lockMovementY' => false,
            'lockScalingX' => false,
            'lockScalingY' => false,
            'lockRotation' => false,
            'excludeFromExport' => false,
            'name' => $name,
            'preview3d' => $preview3d,
        ], static fn (mixed $value): bool => $value !== null);
    }

    /**
     * @return array<string, mixed>
     */
    protected function prototype(): array
    {
        $editableZones = [
            [
                'key' => 'title',
                'label' => 'Award Title',
                'type' => 'text',
                'required' => true,
                'object_name' => 'medal_title',
            ],
            [
                'key' => 'recipient',
                'label' => 'Recipient Name',
                'type' => 'text',
                'required' => true,
                'object_name' => 'medal_recipient',
            ],
            [
                'key' => 'date',
                'label' => 'Date / Year',
                'type' => 'text',
                'required' => false,
                'object_name' => 'medal_date',
            ],
            [
                'key' => 'logo',
                'label' => 'Logo',
                'type' => 'logo',
                'required' => false,
                'object_name' => 'medal_logo_placeholder',
            ],
            [
                'key' => 'center_badge',
                'label' => 'Center badge',
                'type' => 'shape',
                'required' => false,
                'object_name' => 'medal_center_badge',
            ],
        ];

        $templateSchema = [
            'version' => 1,
            'product' => 'medal',
            'editorMode' => 'medal_editor',
            'surface' => [
                'width' => 720,
                'height' => 760,
                'unit' => 'px',
            ],
            'safeArea' => [
                'x' => 80,
                'y' => 120,
                'width' => 560,
                'height' => 500,
            ],
            'editableZones' => $editableZones,
            'vectorParts' => [
                [
                    'key' => 'ribbon_left',
                    'type' => 'rect',
                    'label' => 'Ribbon left',
                    'locked' => false,
                ],
                [
                    'key' => 'ribbon_right',
                    'type' => 'rect',
                    'label' => 'Ribbon right',
                    'locked' => false,
                ],
                [
                    'key' => 'medal_body',
                    'type' => 'ellipse',
                    'label' => 'Medal body',
                    'locked' => false,
                ],
                [
                    'key' => 'medal_inner_ring',
                    'type' => 'ellipse',
                    'label' => 'Inner ring',
                    'locked' => false,
                ],
                [
                    'key' => 'medal_center_badge',
                    'type' => 'ellipse',
                    'label' => 'Center badge',
                    'locked' => false,
                ],
                [
                    'key' => 'medal_logo_placeholder',
                    'type' => 'rect',
                    'label' => 'Logo placeholder',
                    'locked' => false,
                ],
            ],
            'materialOptions' => [
                'gold',
                'silver',
                'bronze',
                'antique-brass',
            ],
            'colorOptions' => [
                'ribbon' => ['navy', 'red', 'green', 'black', 'tri-colour'],
                'body' => ['gold', 'silver', 'bronze'],
            ],
        ];

        return [
            'legacy_template_key' => 'medal-template:prototype-round-01',
            'name' => 'Prototype Round Medal',
            'description' => 'Admin-only medal prototype with editable ribbon, body, badge, logo, and text zones.',
            'template_payload' => $this->buildTemplatePayload(),
            'template_schema' => $templateSchema,
            'editable_zones' => $editableZones,
            'product_options' => [
                'materialOptions' => $templateSchema['materialOptions'],
                'colorOptions' => $templateSchema['colorOptions'],
            ],
            'category_data' => [
                'product_family' => 'prototype-round-medal',
                'material_options' => $templateSchema['materialOptions'],
                'canvas_surface' => [
                    'width' => 720,
                    'height' => 760,
                    'unit' => 'px',
                ],
            ],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    protected function buildTemplatePayload(): array
    {
        return [
            'version' => '5.3.0',
            'backgroundColor' => '#f7f2e7',
            'width' => 720,
            'height' => 760,
            'objects' => [
                $this->rectObject(
                    left: 160,
                    top: 40,
                    width: 120,
                    height: 160,
                    fill: '#254b8d',
                    stroke: '#17315d',
                    strokeWidth: 2,
                    angle: -8,
                    name: 'ribbon_left',
                    selectable: true,
                    evented: true,
                ),
                $this->rectObject(
                    left: 440,
                    top: 40,
                    width: 120,
                    height: 160,
                    fill: '#254b8d',
                    stroke: '#17315d',
                    strokeWidth: 2,
                    angle: 8,
                    name: 'ribbon_right',
                    selectable: true,
                    evented: true,
                ),
                $this->ellipseObject(
                    left: 188,
                    top: 142,
                    width: 344,
                    height: 344,
                    fill: '#d7b34a',
                    stroke: '#9a7523',
                    strokeWidth: 6,
                    name: 'medal_body',
                    selectable: true,
                    evented: true,
                ),
                $this->ellipseObject(
                    left: 224,
                    top: 178,
                    width: 272,
                    height: 272,
                    fill: 'rgba(255,255,255,0.08)',
                    stroke: '#f4e4aa',
                    strokeWidth: 8,
                    name: 'medal_inner_ring',
                    selectable: true,
                    evented: true,
                ),
                $this->ellipseObject(
                    left: 286,
                    top: 240,
                    width: 148,
                    height: 148,
                    fill: '#f6e9bd',
                    stroke: '#9a7523',
                    strokeWidth: 4,
                    name: 'medal_center_badge',
                    selectable: true,
                    evented: true,
                ),
                $this->rectObject(
                    left: 304,
                    top: 260,
                    width: 112,
                    height: 92,
                    fill: 'rgba(255,255,255,0.16)',
                    stroke: '#9a7523',
                    strokeWidth: 3,
                    strokeDashArray: [8, 6],
                    rx: 10,
                    ry: 10,
                    name: 'medal_logo_placeholder',
                    selectable: true,
                    evented: true,
                ),
                $this->textbox(
                    left: 300,
                    top: 292,
                    width: 120,
                    height: 30,
                    text: 'Logo Placeholder',
                    fontSize: 15,
                    fill: '#6b5b45',
                    fontWeight: '600',
                    textAlign: 'center',
                    name: 'medal_logo_label',
                ),
                $this->textbox(
                    left: 108,
                    top: 514,
                    width: 504,
                    height: 54,
                    text: 'Award Title',
                    fontSize: 34,
                    fill: '#261d11',
                    fontWeight: '700',
                    textAlign: 'center',
                    name: 'medal_title',
                ),
                $this->textbox(
                    left: 108,
                    top: 574,
                    width: 504,
                    height: 44,
                    text: 'Recipient Name',
                    fontSize: 26,
                    fill: '#261d11',
                    fontWeight: '600',
                    textAlign: 'center',
                    name: 'medal_recipient',
                ),
                $this->textbox(
                    left: 108,
                    top: 628,
                    width: 504,
                    height: 34,
                    text: 'Date / Year',
                    fontSize: 18,
                    fill: '#564632',
                    fontWeight: '600',
                    textAlign: 'center',
                    name: 'medal_date',
                ),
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
        string $name,
        bool $selectable,
        bool $evented,
        ?float $angle = null,
        ?array $strokeDashArray = null,
        int $rx = 0,
        int $ry = 0,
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
            'angle' => $angle ?? 0,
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
            'rx' => $width / 2,
            'ry' => $height / 2,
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
                : $this->inferPreview3dMetadata($resolvedName, 'textbox', $fill);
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
            'preview3d' => $preview3d,
        ], static fn (mixed $value): bool => $value !== null);
    }

    protected function inferPreview3dMetadata(string $name, string $type, string $fill = ''): array
    {
        $normalizedName = strtolower($name);
        $normalizedFill = strtolower($fill);

        $role = match (true) {
            str_contains($normalizedName, 'label') => 'helper',
            str_contains($normalizedName, 'logo_placeholder') => 'logo',
            str_contains($normalizedName, 'logo') => 'logo',
            str_contains($normalizedName, 'title'),
            str_contains($normalizedName, 'recipient'),
            str_contains($normalizedName, 'date') => 'text',
            str_contains($normalizedName, 'body'),
            str_contains($normalizedName, 'base'),
            str_contains($normalizedName, 'cup'),
            str_contains($normalizedName, 'shield'),
            str_contains($normalizedName, 'star') => 'body',
            str_contains($normalizedName, 'center_badge'),
            str_contains($normalizedName, 'inner_ring'),
            str_contains($normalizedName, 'ring'),
            str_contains($normalizedName, 'ribbon'),
            str_contains($normalizedName, 'badge') => 'decoration',
            default => match ($type) {
                'textbox', 'text', 'i-text' => 'text',
                'image' => 'logo',
                default => 'decoration',
            },
        };

        $material = match (true) {
            $role === 'helper' => 'decal',
            $role === 'text' => 'engraving',
            $role === 'logo' => 'decal',
            str_contains($normalizedFill, 'd7b34a'),
            str_contains($normalizedFill, 'f0d98b'),
            str_contains($normalizedFill, 'c6a126'),
            str_contains($normalizedFill, 'f1deb0'),
            str_contains($normalizedFill, 'f6e9bd') => 'gold',
            str_contains($normalizedFill, 'd7e4ea'),
            str_contains($normalizedFill, 'eef1ea'),
            str_contains($normalizedFill, 'c6dce4'),
            str_contains($normalizedFill, 'ffffff') => 'silver',
            str_contains($normalizedFill, 'b83343'),
            str_contains($normalizedFill, 'a73447'),
            str_contains($normalizedFill, '8d6d1d'),
            str_contains($normalizedFill, '8d6730') => 'bronze',
            default => 'metal',
        };

        $depth = match ($role) {
            'body' => 10,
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
}
