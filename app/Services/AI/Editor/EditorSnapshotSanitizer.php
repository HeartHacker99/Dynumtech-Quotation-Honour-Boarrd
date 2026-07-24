<?php

namespace App\Services\AI\Editor;

class EditorSnapshotSanitizer
{
    /**
     * @param  array<string, mixed>  $snapshot
     * @return array<string, mixed>
     */
    public function sanitize(array $snapshot): array
    {
        $textObjects = collect($snapshot['text_objects'] ?? [])
            ->map(fn (mixed $object): ?array => $this->sanitizeTextObject($object))
            ->filter()
            ->values()
            ->all();
        $selectedObject = $this->sanitizeSelectedObject($snapshot['selected_object'] ?? null);
        $semanticObjects = collect($snapshot['semantic_objects'] ?? [])
            ->map(fn (mixed $object): ?array => $this->sanitizeSemanticObject($object))
            ->filter()
            ->values()
            ->all();
        $shapeObjects = collect($snapshot['shape_objects'] ?? [])
            ->map(fn (mixed $object): ?array => $this->sanitizeShapeObject($object))
            ->filter()
            ->values()
            ->all();
        $objectIndexSummary = $this->sanitizeObjectIndexSummary($snapshot['object_index_summary'] ?? null);
        $reservedTargets = [
            'board-background',
            'board-border',
            'printed-logo',
            'selected-shape',
            'active-object',
            'last-shape',
            'title-main',
            'title-sub',
            'title-organization',
            'footer-copy',
            'names-column-1',
            'names-column-2',
            'names-column-3',
            'years-column-1',
            'years-column-2',
            'years-column-3',
            'winner-names',
            'winner-years',
            'winner-rows',
            'winner-entries',
            'selected-object',
        ];

        return [
            'mode' => $this->string($snapshot['mode'] ?? null),
            'template_id' => $this->nullableInt($snapshot['template_id'] ?? null),
            'selected_template_id' => $this->nullableInt($snapshot['selected_template_id'] ?? null),
            'category_id' => $this->nullableInt($snapshot['category_id'] ?? null),
            'category_slug' => $this->safeIdentifier($snapshot['category_slug'] ?? null),
            'category_name' => $this->string($snapshot['category_name'] ?? null),
            'category_data' => is_array($snapshot['category_data'] ?? null) ? $snapshot['category_data'] : [],
            'board_type_key' => $this->string($snapshot['board_type_key'] ?? null),
            'board_style_key' => $this->string($snapshot['board_style_key'] ?? null),
            'finish_key' => $this->string($snapshot['finish_key'] ?? null),
            'size_key' => $this->string($snapshot['size_key'] ?? null),
            'available_finishes' => $this->sanitizeIdentifierList($snapshot['available_finishes'] ?? []),
            'delivery_option_id' => $this->nullableInt($snapshot['delivery_option_id'] ?? null),
            'has_logo' => (bool) ($snapshot['has_logo'] ?? false),
            'extras' => $this->sanitizeExtras($snapshot['extras'] ?? []),
            'selected_object' => $selectedObject,
            'semantic_objects' => $semanticObjects,
            'object_index_summary' => $objectIndexSummary,
            'shape_objects' => $shapeObjects,
            'text_objects' => $textObjects,
            'available_targets' => array_values(array_unique(array_filter([
                is_array($selectedObject) ? ($selectedObject['aiTarget'] ?? null) : null,
                ...array_map(fn (array $object): string => $object['target'], $textObjects),
                ...array_map(fn (array $object): string => $object['target'], $shapeObjects),
                ...array_map(fn (array $object): string => $object['aiTarget'] ?? '', $semanticObjects),
                ...array_map(fn (array $object): string => $object['aiRole'] ?? '', $semanticObjects),
                ...array_map(fn (array $object): string => $object['semanticType'] ?? '', $semanticObjects),
                ...TemplateAiActionSchema::reservedTextTargets(),
                ...$reservedTargets,
            ]))),
        ];
    }

    protected function sanitizeTextObject(mixed $object): ?array
    {
        if (! is_array($object)) {
            return null;
        }

        $target = $this->safeIdentifier($object['target'] ?? null);
        $text = trim(strip_tags((string) ($object['text'] ?? '')));

        if ($target === '' || $text === '') {
            return null;
        }

        return array_filter([
            'target' => $target,
            'name' => $this->safeIdentifier($object['name'] ?? null),
            'editor_role' => $this->safeIdentifier($object['editor_role'] ?? null),
            'text' => mb_substr($text, 0, 280),
            'columnIndex' => $this->inferColumnIndex($object, $target),
            'rowIndex' => $this->nullableInt($object['rowIndex'] ?? $object['row_index'] ?? null),
            'font_size' => $this->nullableInt($object['font_size'] ?? null),
            'font_weight' => $this->string($object['font_weight'] ?? null),
            'text_align' => $this->string($object['text_align'] ?? null),
            'left' => $this->nullableNumeric($object['left'] ?? null),
            'top' => $this->nullableNumeric($object['top'] ?? null),
        ], static fn (mixed $value): bool => $value !== null && $value !== '');
    }

    protected function sanitizeSelectedObject(mixed $object): ?array
    {
        if (! is_array($object)) {
            return null;
        }

        $aiTarget = $this->safeIdentifier($object['aiTarget'] ?? ($object['target'] ?? null));
        $name = $this->safeIdentifier($object['name'] ?? null);
        $editorRole = $this->safeIdentifier($object['editorRole'] ?? null);
        $type = $this->safeIdentifier($object['type'] ?? null);

        if ($aiTarget === '' && $name === '' && $editorRole === '' && $type === '') {
            return null;
        }

        return array_filter([
            'id' => $this->safeIdentifier($object['id'] ?? null),
            'name' => $name !== '' ? $name : null,
            'type' => $type !== '' ? $type : null,
            'aiTarget' => $aiTarget !== '' ? $aiTarget : null,
            'editorRole' => $editorRole !== '' ? $editorRole : null,
            'aiRole' => $this->safeIdentifier($object['aiRole'] ?? null) ?: null,
            'aiLayer' => $this->safeIdentifier($object['aiLayer'] ?? null) ?: null,
            'aiProtected' => is_bool($object['aiProtected'] ?? null) ? $object['aiProtected'] : null,
            'semanticType' => $this->safeIdentifier($object['semanticType'] ?? null) ?: null,
            'year' => preg_match('/^\d{4}$/', (string) ($object['year'] ?? '')) === 1 ? (string) $object['year'] : null,
            'columnIndex' => $this->nullableInt($object['columnIndex'] ?? null),
            'rowIndex' => $this->nullableInt($object['rowIndex'] ?? null),
            'sectionName' => $this->safeIdentifier($object['sectionName'] ?? null) ?: null,
            'parentGroupId' => $this->safeIdentifier($object['parentGroupId'] ?? null) ?: null,
            'editableByAi' => is_bool($object['editableByAi'] ?? null) ? $object['editableByAi'] : null,
            'text' => isset($object['text']) ? mb_substr(trim(strip_tags((string) $object['text'])), 0, 280) : null,
            'left' => $this->nullableNumeric($object['left'] ?? null),
            'top' => $this->nullableNumeric($object['top'] ?? null),
            'width' => $this->nullableNumeric($object['width'] ?? null),
            'height' => $this->nullableNumeric($object['height'] ?? null),
            'scaleX' => $this->nullableNumeric($object['scaleX'] ?? null),
            'scaleY' => $this->nullableNumeric($object['scaleY'] ?? null),
            'fontSize' => $this->nullableNumeric($object['fontSize'] ?? null),
            'fill' => $this->string($object['fill'] ?? null),
            'stroke' => $this->string($object['stroke'] ?? null),
            'strokeWidth' => $this->nullableNumeric($object['strokeWidth'] ?? null),
            'opacity' => $this->nullableNumeric($object['opacity'] ?? null),
        ], static fn (mixed $value): bool => $value !== null && $value !== '');
    }

    protected function sanitizeSemanticObject(mixed $object): ?array
    {
        if (! is_array($object)) {
            return null;
        }

        $aiTarget = $this->safeIdentifier($object['aiTarget'] ?? ($object['target'] ?? null));
        $name = $this->safeIdentifier($object['name'] ?? null);
        $type = $this->safeIdentifier($object['type'] ?? null);
        $aiRole = $this->safeIdentifier($object['aiRole'] ?? null);
        $aiLayer = $this->safeIdentifier($object['aiLayer'] ?? null);
        $semanticType = $this->safeIdentifier($object['semanticType'] ?? null);
        $sectionName = $this->safeIdentifier($object['sectionName'] ?? null);

        if ($aiTarget === '' && $name === '' && $type === '' && $aiRole === '' && $semanticType === '') {
            return null;
        }

        return array_filter([
            'id' => $this->safeIdentifier($object['id'] ?? null) ?: null,
            'name' => $name !== '' ? $name : null,
            'type' => $type !== '' ? $type : null,
            'aiTarget' => $aiTarget !== '' ? $aiTarget : null,
            'aiRole' => $aiRole !== '' ? $aiRole : null,
            'aiLayer' => $aiLayer !== '' ? $aiLayer : null,
            'semanticType' => $semanticType !== '' ? $semanticType : null,
            'aiProtected' => is_bool($object['aiProtected'] ?? null) ? $object['aiProtected'] : null,
            'editableByAi' => is_bool($object['editableByAi'] ?? null) ? $object['editableByAi'] : null,
            'year' => preg_match('/^\d{4}$/', (string) ($object['year'] ?? '')) === 1 ? (string) $object['year'] : null,
            'columnIndex' => $this->inferColumnIndex($object, $aiTarget !== '' ? $aiTarget : $name),
            'rowIndex' => $this->nullableInt($object['rowIndex'] ?? $object['row_index'] ?? null),
            'sectionName' => $sectionName !== '' ? $sectionName : null,
            'parentGroupId' => $this->safeIdentifier($object['parentGroupId'] ?? null) ?: null,
            'left' => $this->nullableNumeric($object['left'] ?? null),
            'top' => $this->nullableNumeric($object['top'] ?? null),
            'width' => $this->nullableNumeric($object['width'] ?? null),
            'height' => $this->nullableNumeric($object['height'] ?? null),
            'fontSize' => $this->nullableNumeric($object['fontSize'] ?? null),
            'fontWeight' => $this->string($object['fontWeight'] ?? null),
            'fill' => $this->string($object['fill'] ?? null),
            'stroke' => $this->string($object['stroke'] ?? null),
            'textAlign' => $this->string($object['textAlign'] ?? null),
            'opacity' => $this->nullableNumeric($object['opacity'] ?? null),
            'text' => isset($object['text']) ? mb_substr(trim(strip_tags((string) $object['text'])), 0, 280) : null,
        ], static fn (mixed $value): bool => $value !== null && $value !== '');
    }

    protected function sanitizeShapeObject(mixed $object): ?array
    {
        if (! is_array($object)) {
            return null;
        }

        $target = $this->safeIdentifier($object['target'] ?? ($object['aiTarget'] ?? ($object['name'] ?? null)));
        $name = $this->safeIdentifier($object['name'] ?? null);
        $shapeType = $this->safeIdentifier($object['shape_type'] ?? ($object['type'] ?? null));

        if ($target === 'board-divider' && preg_match('/^column-divider-\d+$/', $name) === 1) {
            $target = $name;
        }

        if ($target === '' && $shapeType === '') {
            return null;
        }

        return array_filter([
            'target' => $target !== '' ? $target : null,
            'name' => $name !== '' ? $name : null,
            'editorRole' => $this->safeIdentifier($object['editorRole'] ?? null) ?: null,
            'shape_type' => $shapeType !== '' ? $shapeType : null,
            'left' => $this->nullableNumeric($object['left'] ?? null),
            'top' => $this->nullableNumeric($object['top'] ?? null),
            'width' => $this->nullableNumeric($object['width'] ?? null),
            'height' => $this->nullableNumeric($object['height'] ?? null),
        ], static fn (mixed $value): bool => $value !== null && $value !== '');
    }

    /**
     * @param  array<string, mixed>  $object
     */
    protected function inferColumnIndex(array $object, string $fallbackIdentifier = ''): ?int
    {
        foreach ([
            $object['columnIndex'] ?? null,
            $object['column_index'] ?? null,
        ] as $candidate) {
            if (is_numeric($candidate) && (int) $candidate > 0) {
                return (int) $candidate;
            }
        }

        $candidate = $this->safeIdentifier($fallbackIdentifier);
        if ($candidate === '') {
            $candidate = $this->safeIdentifier($object['name'] ?? null);
        }

        if ($candidate !== '' && preg_match('/(?:^|[-_])(?:column-heading|years-column|names-column|column-divider|winner-name-column|winner-year-column)-(\d+)$/', $candidate, $matches) === 1) {
            return max(1, (int) $matches[1]);
        }

        if ($candidate !== '' && preg_match('/(?:^|[-_])column[-_]?(\d+)$/', $candidate, $matches) === 1) {
            return max(1, (int) $matches[1]);
        }

        return null;
    }

    protected function sanitizeObjectIndexSummary(mixed $summary): array
    {
        if (! is_array($summary)) {
            return [];
        }

        return array_filter([
            'total_objects' => $this->nullableInt($summary['total_objects'] ?? null),
            'text_objects' => $this->nullableInt($summary['text_objects'] ?? null),
            'shape_objects' => $this->nullableInt($summary['shape_objects'] ?? null),
            'editable_objects' => $this->nullableInt($summary['editable_objects'] ?? null),
            'protected_objects' => $this->nullableInt($summary['protected_objects'] ?? null),
            'has_title' => is_bool($summary['has_title'] ?? null) ? $summary['has_title'] : null,
            'has_subtitle' => is_bool($summary['has_subtitle'] ?? null) ? $summary['has_subtitle'] : null,
            'has_footer' => is_bool($summary['has_footer'] ?? null) ? $summary['has_footer'] : null,
            'has_background' => is_bool($summary['has_background'] ?? null) ? $summary['has_background'] : null,
            'winner_year_groups' => $this->nullableInt($summary['winner_year_groups'] ?? null),
            'winner_columns' => $this->nullableInt($summary['winner_columns'] ?? null),
        ], static fn (mixed $value): bool => $value !== null);
    }

    /**
     * @return array<string, int|bool>
     */
    protected function sanitizeExtras(mixed $extras): array
    {
        if (! is_array($extras)) {
            return [];
        }

        $sanitized = [];

        foreach ($extras as $key => $value) {
            $safeKey = $this->safeIdentifier($key);

            if ($safeKey === '') {
                continue;
            }

            if (is_bool($value)) {
                $sanitized[$safeKey] = $value;

                continue;
            }

            if (is_numeric($value)) {
                $sanitized[$safeKey] = max(0, (int) $value);
            }
        }

        return $sanitized;
    }

    /**
     * @return array<int, string>
     */
    protected function sanitizeIdentifierList(mixed $values): array
    {
        if (! is_array($values)) {
            return [];
        }

        return array_values(array_unique(array_filter(array_map(
            fn (mixed $value): string => $this->safeIdentifier($value),
            $values,
        ))));
    }

    protected function string(mixed $value): string
    {
        return trim(strip_tags((string) $value));
    }

    protected function safeIdentifier(mixed $value): string
    {
        return (string) preg_replace('/[^a-zA-Z0-9:_-]/', '', $this->string($value));
    }

    protected function nullableInt(mixed $value): ?int
    {
        return is_numeric($value) ? (int) $value : null;
    }

    protected function nullableNumeric(mixed $value): int|float|null
    {
        return is_numeric($value) ? $value + 0 : null;
    }
}
