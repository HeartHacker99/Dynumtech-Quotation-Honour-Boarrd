<?php

namespace App\Support\Templates;

class ProductTemplateSchemaValidator
{
    public const ALLOWED_ZONE_TYPES = [
        'text',
        'image',
        'logo',
        'shape',
    ];

    public const ALLOWED_PRODUCT_OBJECT_TYPES = [
        'rect',
        'circle',
        'ellipse',
        'polygon',
        'textbox',
        'text',
        'i-text',
        'image',
    ];

    /**
     * @param  array<string, mixed>|null  $templateSchema
     * @param  array<int, mixed>|null  $editableZones
     * @return array<string, string>
     */
    public function validatePlaque(array|null $templateSchema, array|null $editableZones): array
    {
        return $this->validateTemplateSchema('Plaque', $templateSchema, $editableZones);
    }

    public function validateMedal(array|null $templateSchema, array|null $editableZones): array
    {
        return $this->validateTemplateSchema('Medal', $templateSchema, $editableZones);
    }

    /**
     * @param  array<string, mixed>|null  $templateSchema
     * @param  array<int, mixed>|null  $editableZones
     * @return array<string, string>
     */
    public function validateTemplateSchema(string $templateLabel, array|null $templateSchema, array|null $editableZones): array
    {
        $errors = [];

        if (! is_array($templateSchema)) {
            $errors['template_schema'] = "{$templateLabel} templates require a template schema.";
        }

        $zones = $this->resolveEditableZones($templateSchema, $editableZones);

        if ($zones === []) {
            $errors['editable_zones'] = "{$templateLabel} templates require at least one editable zone.";
            return $errors;
        }

        $seenKeys = [];

        foreach ($zones as $index => $zone) {
            if (! is_array($zone)) {
                $errors["editable_zones.{$index}"] = 'Each editable zone must be an object.';
                continue;
            }

            $key = trim((string) ($zone['key'] ?? ''));
            $label = trim((string) ($zone['label'] ?? ''));
            $type = trim((string) ($zone['type'] ?? ''));

            if ($key === '') {
                $errors["editable_zones.{$index}.key"] = 'Each editable zone needs a key.';
            } elseif (array_key_exists($key, $seenKeys)) {
                $errors["editable_zones.{$index}.key"] = 'Editable zone keys must be unique.';
            } else {
                $seenKeys[$key] = true;
            }

            if ($label === '') {
                $errors["editable_zones.{$index}.label"] = 'Each editable zone needs a label.';
            }

            if ($type === '' || ! in_array($type, self::ALLOWED_ZONE_TYPES, true)) {
                $errors["editable_zones.{$index}.type"] = 'Editable zone type must be text, image, logo, or shape.';
            }

            if (! array_key_exists('required', $zone) || ! is_bool($zone['required'])) {
                $errors["editable_zones.{$index}.required"] = 'Editable zone required must be true or false.';
            }
        }

        return $errors;
    }

    /**
     * Validate the stronger contract required before a non-honour template is
     * exposed to customers.
     *
     * @param  array<string, mixed>|null  $templateSchema
     * @param  array<int, mixed>|null  $editableZones
     * @param  array<string, mixed>|null  $templatePayload
     * @return array<string, string>
     */
    public function validateProductionTemplate(
        string $templateType,
        array|null $templateSchema,
        array|null $editableZones,
        array|null $templatePayload,
    ): array {
        $label = str($templateType)->replace('_', ' ')->title()->toString();
        $errors = $this->validateTemplateSchema($label, $templateSchema, $editableZones);
        $objects = is_array($templatePayload['objects'] ?? null)
            ? $templatePayload['objects']
            : [];

        if ($objects === []) {
            $errors['template_payload'] = "{$label} production templates require Fabric objects.";

            return $errors;
        }

        $objectsByName = [];

        foreach ($objects as $index => $object) {
            if (! is_array($object)) {
                $errors["template_payload.objects.{$index}"] = 'Each Fabric object must be an object.';
                continue;
            }

            $type = trim((string) ($object['type'] ?? ''));
            $name = trim((string) ($object['name'] ?? ''));

            if (! in_array($type, self::ALLOWED_PRODUCT_OBJECT_TYPES, true)) {
                $errors["template_payload.objects.{$index}.type"] = 'Production product bodies must use editable Fabric shapes and text.';
            }

            if ($type === 'image' && ! str_contains(strtolower($name), 'logo')) {
                $errors["template_payload.objects.{$index}.type"] = 'Images are only allowed for editable logo zones, not the product body.';
            }

            if ($name !== '') {
                $objectsByName[$name] = $object;
            }
        }

        $zones = $this->resolveEditableZones($templateSchema, $editableZones);

        foreach ($zones as $index => $zone) {
            if (! is_array($zone)) {
                continue;
            }

            $objectName = trim((string) ($zone['object_name'] ?? ''));
            if ($objectName === '') {
                $errors["editable_zones.{$index}.object_name"] = 'Each production editable zone must map to a Fabric object name.';
                continue;
            }

            if (! isset($objectsByName[$objectName])) {
                $errors["editable_zones.{$index}.object_name"] = "Editable zone object [{$objectName}] does not exist in the template payload.";
                continue;
            }

            if (($zone['type'] ?? null) === 'text' && ! in_array(
                (string) ($objectsByName[$objectName]['type'] ?? ''),
                ['textbox', 'text', 'i-text'],
                true,
            )) {
                $errors["editable_zones.{$index}.object_name"] = 'Text zones must map to Fabric text or textbox objects.';
            }
        }

        foreach ($this->requiredObjectNames($templateType) as $requiredName) {
            if (! isset($objectsByName[$requiredName])) {
                $errors["template_payload.objects.{$requiredName}"] = "Production template is missing required object [{$requiredName}].";
            }
        }

        return $errors;
    }

    /** @return array<int, string> */
    protected function requiredObjectNames(string $templateType): array
    {
        return match ($templateType) {
            'medal' => [
                'medal_body', 'medal_inner_ring', 'medal_center_badge',
                'medal_logo_placeholder', 'medal_title', 'medal_recipient', 'medal_date',
            ],
            'plaque' => [
                'plaque_base', 'plaque_plate', 'plaque_title', 'plaque_recipient',
                'plaque_message', 'plaque_date', 'plaque_logo_placeholder',
            ],
            'trophy' => [
                'trophy_cup', 'trophy_stem', 'trophy_base', 'trophy_plate',
                'trophy_title', 'trophy_recipient', 'trophy_date', 'trophy_logo_placeholder',
            ],
            'corporate_award', 'award' => [
                'award_body', 'award_panel', 'award_accent', 'award_title',
                'award_recipient', 'award_date', 'award_logo_placeholder',
            ],
            default => [],
        };
    }

    /**
     * @param  array<string, mixed>|null  $templateSchema
     * @param  array<int, mixed>|null  $editableZones
     * @return array<int, mixed>
     */
    protected function resolveEditableZones(array|null $templateSchema, array|null $editableZones): array
    {
        if (is_array($editableZones) && $editableZones !== []) {
            return $editableZones;
        }

        $zones = data_get($templateSchema, 'editableZones');

        return is_array($zones) ? $zones : [];
    }
}
