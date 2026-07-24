<?php

namespace Tests\Unit\Templates;

use App\Support\Templates\ProductTemplateSchemaValidator;
use Database\Seeders\MedalPrototypeTemplateSeeder;
use Database\Seeders\PublicCatalogTemplateSeeder;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

class ProductTemplateSchemaValidatorTest extends TestCase
{
    #[Test]
    public function valid_object_based_medal_satisfies_the_production_contract(): void
    {
        $validator = new ProductTemplateSchemaValidator;
        [$schema, $zones, $payload] = $this->validMedalData();

        $errors = $validator->validateProductionTemplate('medal', $schema, $zones, $payload);

        $this->assertSame([], $errors);
    }

    #[Test]
    public function image_product_body_is_rejected(): void
    {
        $validator = new ProductTemplateSchemaValidator;
        [$schema, $zones, $payload] = $this->validMedalData();
        $payload['objects'][0]['type'] = 'image';

        $errors = $validator->validateProductionTemplate('medal', $schema, $zones, $payload);

        $this->assertArrayHasKey('template_payload.objects.0.type', $errors);
    }

    #[Test]
    public function editable_zone_without_an_object_mapping_is_rejected(): void
    {
        $validator = new ProductTemplateSchemaValidator;
        [$schema, $zones, $payload] = $this->validMedalData();
        unset($zones[0]['object_name']);

        $errors = $validator->validateProductionTemplate('medal', $schema, $zones, $payload);

        $this->assertArrayHasKey('editable_zones.0.object_name', $errors);
    }

    #[Test]
    public function missing_required_product_part_is_rejected(): void
    {
        $validator = new ProductTemplateSchemaValidator;
        [$schema, $zones, $payload] = $this->validMedalData();
        $payload['objects'] = array_values(array_filter(
            $payload['objects'],
            fn (array $object): bool => $object['name'] !== 'medal_inner_ring',
        ));

        $errors = $validator->validateProductionTemplate('medal', $schema, $zones, $payload);

        $this->assertArrayHasKey('template_payload.objects.medal_inner_ring', $errors);
    }

    #[Test]
    public function every_seeded_public_non_honour_template_satisfies_the_production_contract(): void
    {
        $validator = new ProductTemplateSchemaValidator;
        $templates = [
            ...$this->invokeTemplateFactory(new MedalPrototypeTemplateSeeder, 'medalTemplates'),
            ...$this->invokeTemplateFactory(new PublicCatalogTemplateSeeder, 'templates'),
        ];
        $errors = [];

        foreach ($templates as $template) {
            $errors[$template['legacy_template_key']] = $validator->validateProductionTemplate(
                $template['template_type'] ?? 'medal',
                $template['template_schema'],
                $template['editable_zones'],
                $template['template_payload'],
            );
        }

        $this->assertSame([], array_filter($errors));
    }

    /**
     * @return array{0: array<string, mixed>, 1: array<int, array<string, mixed>>, 2: array<string, mixed>}
     */
    private function validMedalData(): array
    {
        $zones = [
            ['key' => 'title', 'label' => 'Award Title', 'type' => 'text', 'required' => true, 'object_name' => 'medal_title'],
            ['key' => 'recipient', 'label' => 'Recipient', 'type' => 'text', 'required' => true, 'object_name' => 'medal_recipient'],
            ['key' => 'date', 'label' => 'Date', 'type' => 'text', 'required' => false, 'object_name' => 'medal_date'],
            ['key' => 'logo', 'label' => 'Logo', 'type' => 'logo', 'required' => false, 'object_name' => 'medal_logo_placeholder'],
        ];

        $shape = fn (string $name): array => ['type' => 'circle', 'name' => $name];
        $text = fn (string $name): array => ['type' => 'textbox', 'name' => $name, 'text' => $name];

        return [
            ['version' => 1, 'editableZones' => $zones],
            $zones,
            [
                'width' => 720,
                'height' => 760,
                'objects' => [
                    $shape('medal_body'),
                    $shape('medal_inner_ring'),
                    $shape('medal_center_badge'),
                    ['type' => 'rect', 'name' => 'medal_logo_placeholder'],
                    $text('medal_title'),
                    $text('medal_recipient'),
                    $text('medal_date'),
                ],
            ],
        ];
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function invokeTemplateFactory(object $seeder, string $method): array
    {
        $reflection = new \ReflectionMethod($seeder, $method);

        return $reflection->invoke($seeder);
    }
}
