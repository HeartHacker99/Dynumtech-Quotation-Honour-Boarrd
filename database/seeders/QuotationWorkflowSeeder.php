<?php

namespace Database\Seeders;

use App\Models\DeliveryOption;
use App\Models\ExportSetting;
use App\Models\Quotation;
use App\Models\Template;
use Illuminate\Database\Seeder;

class QuotationWorkflowSeeder extends Seeder
{
    public function run(): void
    {
        DeliveryOption::query()->updateOrCreate(
            ['name' => 'Under 100 miles'],
            [
                'distance_label' => 'Under 100 miles',
                'description' => 'Local delivery band for nearby installations.',
                'price' => 95,
                'order_column' => 1,
                'is_active' => true,
            ],
        );

        DeliveryOption::query()->updateOrCreate(
            ['name' => 'More than 100 miles'],
            [
                'distance_label' => 'More than 100 miles',
                'description' => 'Extended delivery band for longer travel distances.',
                'price' => 180,
                'order_column' => 2,
                'is_active' => true,
            ],
        );

        $exportSetting = ExportSetting::current();
        $exportSetting->forceFill([
            'quote_title' => 'Quote Client Boards Quotation',
            'quote_subtitle' => 'Here is a copy of your designed board and pricing, any questions please feel free to call 01327 437160',
            'quote_footer' => 'All quotations remain subject to artwork approval and final production review.',
            'watermark_enabled' => true,
            'watermark_text' => 'Quote Client Boards',
            'watermark_rows' => 2,
            'watermark_columns' => 3,
            'watermark_opacity' => 14,
            'watermark_rotation' => -24,
            'watermark_font_size' => 42,
            'watermark_include_in_editor' => true,
            'watermark_include_in_exports' => true,
            'mid_oak_finish_price' => 0,
            'dark_oak_finish_price' => 118.50,
        ])->save();

        $template = Template::query()
            ->where('board_size_key', '1200x1200')
            ->ordered()
            ->first()
            ?? Template::query()->ordered()->first();
        $deliveryOption = DeliveryOption::query()->ordered()->first();

        if (! $template) {
            return;
        }

        $sizeKey = trim((string) ($template->board_size_key ?: data_get($template->pricing_data, 'default_size', '1200x1200')));
        if ($sizeKey === '') {
            $sizeKey = '1200x1200';
        }

        Quotation::query()->updateOrCreate(
            ['customer_email' => 'office@example.com'],
            [
                'template_id' => $template->id,
                'delivery_option_id' => $deliveryOption?->id,
                'customer_name' => 'Facilities Team',
                'customer_phone' => '01234 567890',
                'organization_name' => 'Greenfield College',
                'status' => 'draft',
                'board_type_key' => $template->board_type_key,
                'board_style_key' => $template->board_style_key,
                'finish_key' => $template->default_finish_key,
                'size_key' => $sizeKey,
                'extras' => ['logo' => true],
                'base_total' => 895,
                'extras_total' => 65,
                'delivery_total' => (float) ($deliveryOption?->price ?? 0),
                'total' => 960 + (float) ($deliveryOption?->price ?? 0),
                'quote_payload' => [
                    'organization_name' => 'Greenfield College',
                    'email' => 'office@example.com',
                    'board_type_key' => $template->board_type_key,
                    'board_style_key' => $template->board_style_key,
                    'finish_key' => $template->default_finish_key,
                    'size_key' => $sizeKey,
                    'extras' => ['logo' => true],
                ],
            ],
        );
    }
}
