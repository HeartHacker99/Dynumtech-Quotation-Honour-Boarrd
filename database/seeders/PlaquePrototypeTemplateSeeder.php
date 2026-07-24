<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Template;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class PlaquePrototypeTemplateSeeder extends Seeder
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

        $plaqueCategory = Category::query()->updateOrCreate(
            ['slug' => 'plaque'],
            [
                'name' => 'Plaques',
                'description' => 'Templates for plaques.',
                'icon' => null,
                'sort_order' => 4,
                'is_active' => true,
            ],
        );

        $prototype = $this->prototype();

        Template::withTrashed()->updateOrCreate(
            ['legacy_template_key' => $prototype['legacy_template_key']],
            [
                'name' => $prototype['name'],
                'description' => $prototype['description'],
                'category_id' => $plaqueCategory->id,
                'user_id' => null,
                'created_by_user_id' => $superAdmin->id,
                'is_global' => true,
                'order_column' => 975,
                'thumbnail_path' => null,
                'thumbnail_data' => null,
                'template_payload' => $prototype['template_payload'],
                'category_data' => $prototype['category_data'],
                'template_type' => 'plaque',
                'editor_mode' => 'flat_award_editor',
                'visibility' => 'admin_only',
                'readiness_status' => 'prototype',
                'is_active' => true,
                'editable_zones' => $prototype['editable_zones'],
                'template_schema' => $prototype['template_schema'],
                'product_options' => $prototype['product_options'],
                'board_type_key' => null,
                'board_style_key' => null,
                'board_size_key' => null,
                'default_finish_key' => null,
                'width_mm' => null,
                'height_mm' => null,
                'variant_size_key' => null,
                'variant_size_label' => null,
                'price' => null,
                'price_on_application' => false,
                'pricing_data' => [
                    'currency' => 'GBP',
                    'price' => null,
                    'price_on_application' => false,
                    'prototype' => true,
                ],
            ],
        );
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
                'object_name' => 'plaque-title',
            ],
            [
                'key' => 'recipient',
                'label' => 'Recipient Name',
                'type' => 'text',
                'required' => true,
                'object_name' => 'plaque-recipient',
            ],
            [
                'key' => 'message',
                'label' => 'Message',
                'type' => 'text',
                'required' => false,
                'object_name' => 'plaque-message',
            ],
            [
                'key' => 'date',
                'label' => 'Date / Year',
                'type' => 'text',
                'required' => false,
                'object_name' => 'plaque-date',
            ],
            [
                'key' => 'logo',
                'label' => 'Logo',
                'type' => 'logo',
                'required' => false,
                'object_name' => 'plaque-logo-placeholder',
            ],
        ];

        $templateSchema = [
            'version' => 1,
            'product' => 'plaque',
            'editorMode' => 'flat_award_editor',
            'surface' => [
                'width' => 800,
                'height' => 520,
                'unit' => 'px',
            ],
            'safeArea' => [
                'x' => 60,
                'y' => 50,
                'width' => 680,
                'height' => 420,
            ],
            'engravingArea' => [
                'x' => 90,
                'y' => 90,
                'width' => 620,
                'height' => 340,
            ],
            'vectorParts' => [
                [
                    'key' => 'base',
                    'type' => 'rect',
                    'label' => 'Plaque base',
                    'locked' => false,
                ],
                [
                    'key' => 'inner_plate',
                    'type' => 'rect',
                    'label' => 'Engraving plate',
                    'locked' => false,
                ],
            ],
            'editableZones' => $editableZones,
            'materialOptions' => [
                'wood',
                'black_wood',
                'walnut',
                'gold_plate',
                'silver_plate',
            ],
            'colorOptions' => [],
        ];

        return [
            'legacy_template_key' => 'plaque-template:prototype-engraved-01',
            'name' => 'Prototype Engraved Plaque',
            'description' => 'Admin-only plaque prototype with editable text and logo zones.',
            'template_payload' => $this->buildTemplatePayload(),
            'template_schema' => $templateSchema,
            'editable_zones' => $editableZones,
            'product_options' => [
                'materialOptions' => $templateSchema['materialOptions'],
                'colorOptions' => [],
            ],
            'category_data' => [
                'product_family' => 'prototype-plaque',
                'material_options' => $templateSchema['materialOptions'],
                'canvas_surface' => [
                    'width' => 800,
                    'height' => 520,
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
            'backgroundColor' => '#f1e6d0',
            'width' => 800,
            'height' => 520,
            'objects' => [
                $this->rectObject(
                    left: 18,
                    top: 16,
                    width: 764,
                    height: 488,
                    fill: '#5a3b25',
                    stroke: '#342216',
                    strokeWidth: 0,
                    rx: 22,
                    ry: 22,
                    name: 'plaque-base',
                    selectable: true,
                    evented: true,
                    preview3d: [
                        'role' => 'body',
                        'depth' => 14,
                        'material' => 'wood',
                        'layer' => 1,
                        'render' => true,
                    ],
                ),
                $this->rectObject(
                    left: 54,
                    top: 48,
                    width: 692,
                    height: 424,
                    fill: '#d7c79e',
                    stroke: '#8b7347',
                    strokeWidth: 4,
                    rx: 16,
                    ry: 16,
                    name: 'plaque-inner-plate',
                    selectable: true,
                    evented: true,
                    preview3d: [
                        'role' => 'plate',
                        'depth' => 3,
                        'material' => 'gold',
                        'layer' => 2,
                        'render' => true,
                    ],
                ),
                $this->textbox(
                    left: 116,
                    top: 90,
                    width: 568,
                    height: 52,
                    text: 'Award Title',
                    fontSize: 34,
                    fill: '#2b2012',
                    fontWeight: '700',
                    textAlign: 'center',
                    name: 'plaque-title',
                    editorRole: 'title',
                    preview3d: [
                        'role' => 'text',
                        'depth' => 0.4,
                        'material' => 'engraving',
                        'layer' => 5,
                        'render' => true,
                    ],
                ),
                $this->textbox(
                    left: 116,
                    top: 152,
                    width: 568,
                    height: 48,
                    text: 'Recipient Name',
                    fontSize: 28,
                    fill: '#2b2012',
                    fontWeight: '600',
                    textAlign: 'center',
                    name: 'plaque-recipient',
                    editorRole: 'recipient',
                    preview3d: [
                        'role' => 'text',
                        'depth' => 0.4,
                        'material' => 'engraving',
                        'layer' => 5,
                        'render' => true,
                    ],
                ),
                $this->textbox(
                    left: 116,
                    top: 216,
                    width: 568,
                    height: 96,
                    text: 'Message line one\\nMessage line two',
                    fontSize: 18,
                    fill: '#4b3927',
                    fontWeight: '400',
                    textAlign: 'center',
                    name: 'plaque-message',
                    editorRole: 'message',
                    preview3d: [
                        'role' => 'text',
                        'depth' => 0.4,
                        'material' => 'engraving',
                        'layer' => 5,
                        'render' => true,
                    ],
                ),
                $this->textbox(
                    left: 116,
                    top: 324,
                    width: 260,
                    height: 44,
                    text: 'Date / Year',
                    fontSize: 18,
                    fill: '#4b3927',
                    fontWeight: '600',
                    textAlign: 'left',
                    name: 'plaque-date',
                    editorRole: 'date',
                    preview3d: [
                        'role' => 'text',
                        'depth' => 0.4,
                        'material' => 'engraving',
                        'layer' => 5,
                        'render' => true,
                    ],
                ),
                $this->rectObject(
                    left: 500,
                    top: 312,
                    width: 174,
                    height: 112,
                    fill: 'rgba(255,255,255,0.18)',
                    stroke: '#8b7347',
                    strokeWidth: 3,
                    strokeDashArray: [10, 6],
                    rx: 10,
                    ry: 10,
                    name: 'plaque-logo-placeholder',
                    selectable: true,
                    evented: true,
                    preview3d: [
                        'role' => 'logo',
                        'depth' => 1,
                        'material' => 'decal',
                        'layer' => 4,
                        'render' => true,
                    ],
                ),
                $this->textbox(
                    left: 514,
                    top: 350,
                    width: 146,
                    height: 28,
                    text: 'Logo',
                    fontSize: 16,
                    fill: '#7a6442',
                    fontWeight: '600',
                    textAlign: 'center',
                    name: 'plaque-logo-label',
                    editorRole: 'logo',
                    preview3d: [
                        'role' => 'helper',
                        'depth' => 0,
                        'material' => 'decal',
                        'layer' => 99,
                        'render' => false,
                    ],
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
        int $rx,
        int $ry,
        string $name,
        bool $selectable,
        bool $evented,
        ?array $strokeDashArray = null,
        ?array $preview3d = null,
    ): array {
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
}
