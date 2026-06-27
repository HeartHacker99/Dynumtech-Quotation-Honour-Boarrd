<?php

namespace App\Services\AI\Editor;

use Illuminate\Support\Arr;
use Illuminate\Support\Str;

class TargetSelectorResolver
{
    /**
     * @param  array<int, array<string, mixed>>  $selectors
     * @param  array<string, mixed>  $context
     * @return array<string, mixed>
     */
    public function resolve(array $selectors, array $context): array
    {
        $currentState = is_array(Arr::get($context, 'current_state')) ? Arr::get($context, 'current_state') : [];
        $textObjects = array_values(array_filter(Arr::get($currentState, 'text_objects', []), static fn (mixed $object): bool => is_array($object)));
        $shapeObjects = array_values(array_filter(Arr::get($currentState, 'shape_objects', []), static fn (mixed $object): bool => is_array($object)));
        $semanticObjects = array_values(array_filter(Arr::get($currentState, 'semantic_objects', []), static fn (mixed $object): bool => is_array($object)));
        $selectedObject = is_array(Arr::get($currentState, 'selected_object')) ? Arr::get($currentState, 'selected_object') : [];
        $allObjects = array_merge($textObjects, $shapeObjects, $semanticObjects);

        $resolved = [];
        $selectorResults = [];
        $ambiguous = false;
        $missing = false;

        foreach ($selectors as $selector) {
            $selectorType = strtolower(trim((string) Arr::get($selector, 'selector_type', '')));

            if ($selectorType === '') {
                $missing = true;
                $selectorResults[] = [
                    'selector' => $selector,
                    'status' => 'missing',
                    'targets' => [],
                ];

                continue;
            }

            $matches = $this->resolveSelector($selectorType, $selector, $allObjects, $textObjects, $selectedObject);
            $targets = array_values(array_unique(array_filter(array_map(
                fn (array $object): string => $this->targetForObject($object),
                $matches,
            ))));
            $isGroupSelector = in_array($selectorType, [
                'all_text',
                'board_background',
                'footer',
                'title',
                'headings',
                'winner_names',
                'winner_years',
                'by_column',
                'by_row',
                'by_year',
            ], true);

            if ($targets === []) {
                $missing = true;
                $selectorResults[] = [
                    'selector' => $selector,
                    'status' => 'missing',
                    'targets' => [],
                ];

                continue;
            }

            if (count($targets) > 1 && ! $isGroupSelector) {
                $ambiguous = true;
                $selectorResults[] = [
                    'selector' => $selector,
                    'status' => 'ambiguous',
                    'targets' => $targets,
                ];

                continue;
            }

            $resolved = array_merge($resolved, $targets);
            $selectorResults[] = [
                'selector' => $selector,
                'status' => 'resolved',
                'targets' => $targets,
                'group' => $isGroupSelector || count($targets) > 1,
            ];
        }

        $resolved = array_values(array_unique($resolved));

        return [
            'resolved_targets' => $resolved,
            'selector_results' => $selectorResults,
            'ambiguous' => $ambiguous,
            'missing' => $missing,
            'ok' => ! $ambiguous && ! $missing,
        ];
    }

    /**
     * @param  array<string, mixed>  $selector
     * @param  array<int, array<string, mixed>>  $allObjects
     * @param  array<int, array<string, mixed>>  $textObjects
     * @param  array<string, mixed>  $selectedObject
     * @return array<int, array<string, mixed>>
     */
    protected function resolveSelector(string $selectorType, array $selector, array $allObjects, array $textObjects, array $selectedObject): array
    {
        return match ($selectorType) {
            'all_text' => array_values(array_filter($textObjects, fn (array $object): bool => $this->isTextObject($object))),
            'selected_object' => $selectedObject !== [] ? [$selectedObject] : [],
            'by_text' => $this->matchByText($allObjects, $selector),
            'by_role' => $this->matchByRole($allObjects, $selector),
            'by_column' => $this->matchByColumn($allObjects, $selector),
            'by_row' => $this->matchByRow($allObjects, $selector),
            'by_year' => $this->matchByYear($allObjects, $selector),
            'by_object_name' => $this->matchByName($allObjects, $selector),
            'board_background' => $this->matchByReservedTarget($allObjects, 'board-background'),
            'footer' => $this->matchByRoleOrTarget($allObjects, ['footer-copy', 'footer'], ['footer', 'footer-copy']),
            'title' => $this->matchByRoleOrTarget($allObjects, ['title-main', 'title-sub', 'title-organization'], ['title', 'title-main', 'title-sub', 'title-organization']),
            'headings' => $this->matchByRoleOrTarget($allObjects, ['heading', 'column-heading'], ['heading', 'column-heading', 'column-heading-1', 'column-heading-2', 'column-heading-3']),
            'winner_names' => $this->matchByRoleOrTarget($allObjects, ['winner-name', 'names-column-1', 'names-column-2', 'names-column-3'], ['winner-name', 'winner-names']),
            'winner_years' => $this->matchByRoleOrTarget($allObjects, ['winner-year', 'years-column-1', 'years-column-2', 'years-column-3'], ['winner-year', 'winner-years']),
            default => [],
        };
    }

    /**
     * @param  array<int, array<string, mixed>>  $allObjects
     * @return array<int, array<string, mixed>>
     */
    protected function matchByText(array $allObjects, array $selector): array
    {
        $match = strtolower(trim((string) Arr::get($selector, 'match', '')));
        $matchMode = strtolower(trim((string) Arr::get($selector, 'match_mode', 'contains')));

        if ($match === '') {
            return [];
        }

        return array_values(array_filter($allObjects, function (array $object) use ($match, $matchMode): bool {
            $candidates = array_values(array_filter([
                $this->normalizeComparableText(Arr::get($object, 'text', '')),
                $this->normalizeComparableText(Arr::get($object, 'name', '')),
                $this->normalizeComparableText(Arr::get($object, 'target', '')),
                $this->normalizeComparableText(Arr::get($object, 'aiTarget', '')),
            ]));

            foreach ($candidates as $candidate) {
                if ($matchMode === 'exact' && $candidate === $this->normalizeComparableText($match)) {
                    return true;
                }

                if ($matchMode === 'fuzzy' && (Str::contains($candidate, $match) || Str::contains($match, $candidate))) {
                    return true;
                }

                if ($matchMode !== 'exact' && Str::contains($candidate, $match)) {
                    return true;
                }
            }

            return false;
        }));
    }

    /**
     * @param  array<int, array<string, mixed>>  $allObjects
     * @return array<int, array<string, mixed>>
     */
    protected function matchByRole(array $allObjects, array $selector): array
    {
        $role = strtolower(trim((string) Arr::get($selector, 'role', '')));

        if ($role === '') {
            return [];
        }

        return array_values(array_filter($allObjects, function (array $object) use ($role): bool {
            $roles = array_filter(array_map(
                fn (mixed $value): string => strtolower(trim((string) $value)),
                [
                    Arr::get($object, 'editor_role'),
                    Arr::get($object, 'editorRole'),
                    Arr::get($object, 'aiRole'),
                    Arr::get($object, 'semanticType'),
                    Arr::get($object, 'name'),
                    Arr::get($object, 'target'),
                ],
            ));

            return in_array($role, $roles, true)
                || $this->roleMatchesReservedTarget($role, $roles);
        }));
    }

    /**
     * @param  array<int, array<string, mixed>>  $allObjects
     * @return array<int, array<string, mixed>>
     */
    protected function matchByColumn(array $allObjects, array $selector): array
    {
        $column = is_numeric(Arr::get($selector, 'column_index')) ? (int) Arr::get($selector, 'column_index') : null;

        if ($column === null) {
            return [];
        }

        return array_values(array_filter($allObjects, function (array $object) use ($column): bool {
            $columnIndex = is_numeric(Arr::get($object, 'columnIndex')) ? (int) Arr::get($object, 'columnIndex') : (is_numeric(Arr::get($object, 'column_index')) ? (int) Arr::get($object, 'column_index') : null);
            $target = strtolower((string) Arr::get($object, 'target', ''));
            $name = strtolower((string) Arr::get($object, 'name', ''));

            return $columnIndex === $column
                || preg_match('/(?:^|[-_])(?:column-heading|years-column|names-column|winner-name-column|winner-year-column)-'.$column.'$/', $target) === 1
                || preg_match('/(?:^|[-_])(?:column-heading|years-column|names-column|winner-name-column|winner-year-column)-'.$column.'$/', $name) === 1
                || Str::contains($target, "column-{$column}")
                || Str::contains($name, "column-{$column}");
        }));
    }

    /**
     * @param  array<int, array<string, mixed>>  $allObjects
     * @return array<int, array<string, mixed>>
     */
    protected function matchByRow(array $allObjects, array $selector): array
    {
        $row = is_numeric(Arr::get($selector, 'row_index')) ? (int) Arr::get($selector, 'row_index') : null;

        if ($row === null) {
            return [];
        }

        return array_values(array_filter($allObjects, function (array $object) use ($row): bool {
            $rowIndex = is_numeric(Arr::get($object, 'rowIndex')) ? (int) Arr::get($object, 'rowIndex') : (is_numeric(Arr::get($object, 'row_index')) ? (int) Arr::get($object, 'row_index') : null);

            return $rowIndex === $row;
        }));
    }

    /**
     * @param  array<int, array<string, mixed>>  $allObjects
     * @return array<int, array<string, mixed>>
     */
    protected function matchByYear(array $allObjects, array $selector): array
    {
        $year = trim((string) Arr::get($selector, 'year', ''));

        if ($year === '') {
            return [];
        }

        return array_values(array_filter($allObjects, function (array $object) use ($year): bool {
            $years = array_filter(array_map(
                fn (mixed $value): string => trim((string) $value),
                [
                    Arr::get($object, 'year'),
                    Arr::get($object, 'target'),
                    Arr::get($object, 'name'),
                    Arr::get($object, 'text'),
                ],
            ));

            foreach ($years as $candidate) {
                if ($candidate === $year || Str::contains($candidate, $year)) {
                    return true;
                }
            }

            return false;
        }));
    }

    /**
     * @param  array<int, array<string, mixed>>  $allObjects
     * @return array<int, array<string, mixed>>
     */
    protected function matchByName(array $allObjects, array $selector): array
    {
        $name = strtolower(trim((string) Arr::get($selector, 'name', '')));

        if ($name === '') {
            return [];
        }

        return array_values(array_filter($allObjects, function (array $object) use ($name): bool {
            return strtolower((string) Arr::get($object, 'name', '')) === $name
                || strtolower((string) Arr::get($object, 'target', '')) === $name
                || strtolower((string) Arr::get($object, 'aiTarget', '')) === $name;
        }));
    }

    /**
     * @param  array<int, array<string, mixed>>  $allObjects
     * @param  string|array<int, string>  $targets
     * @param  array<int, string>  $roles
     * @return array<int, array<string, mixed>>
     */
    protected function matchByRoleOrTarget(array $allObjects, string|array $targets, array $roles): array
    {
        $targets = is_array($targets) ? $targets : [$targets];
        $normalizedTargets = array_map(fn (string $target): string => strtolower(trim($target)), $targets);
        $normalizedRoles = array_map(fn (string $role): string => strtolower(trim($role)), $roles);

        return array_values(array_filter($allObjects, function (array $object) use ($normalizedTargets, $normalizedRoles): bool {
            $values = array_filter(array_map(
                fn (mixed $value): string => strtolower(trim((string) $value)),
                [
                    Arr::get($object, 'target'),
                    Arr::get($object, 'aiTarget'),
                    Arr::get($object, 'name'),
                    Arr::get($object, 'editor_role'),
                    Arr::get($object, 'editorRole'),
                    Arr::get($object, 'aiRole'),
                    Arr::get($object, 'semanticType'),
                ],
            ));

            return (bool) array_intersect($values, $normalizedTargets)
                || (bool) array_intersect($values, $normalizedRoles);
        }));
    }

    /**
     * @param  array<int, array<string, mixed>>  $allObjects
     * @return array<int, array<string, mixed>>
     */
    protected function matchByReservedTarget(array $allObjects, string $target): array
    {
        $target = strtolower(trim($target));

        return array_values(array_filter($allObjects, function (array $object) use ($target): bool {
            return strtolower((string) Arr::get($object, 'target', '')) === $target
                || strtolower((string) Arr::get($object, 'aiTarget', '')) === $target
                || strtolower((string) Arr::get($object, 'name', '')) === $target;
        }));
    }

    protected function roleMatchesReservedTarget(string $role, array $roles): bool
    {
        if ($role === 'title') {
            return (bool) array_intersect($roles, ['title-main', 'title-sub', 'title-organization', 'title']);
        }

        if ($role === 'footer') {
            return (bool) array_intersect($roles, ['footer-copy', 'footer']);
        }

        if ($role === 'headings') {
            return (bool) array_intersect($roles, ['heading', 'column-heading']);
        }

        return false;
    }

    protected function isTextObject(array $object): bool
    {
        $target = strtolower((string) Arr::get($object, 'target', ''));

        if (Str::contains($target, ['rule', 'divider', 'border', 'background', 'shape'])) {
            return false;
        }

        return filled(Arr::get($object, 'text'))
            || filled(Arr::get($object, 'editor_role'))
            || filled(Arr::get($object, 'editorRole'))
            || filled(Arr::get($object, 'aiRole'))
            || filled(Arr::get($object, 'semanticType'))
            || Str::contains($target, ['title', 'footer', 'name', 'year', 'heading']);
    }

    protected function targetForObject(array $object): string
    {
        return (string) (Arr::get($object, 'target') ?: Arr::get($object, 'aiTarget') ?: Arr::get($object, 'name'));
    }

    protected function normalizeComparableText(mixed $value): string
    {
        $text = strtolower(trim((string) $value));

        if ($text === '') {
            return '';
        }

        $text = preg_replace('/[\x{2013}\x{2014}]/u', '-', $text) ?: $text;
        $text = preg_replace('/[^\pL\pN]+/u', ' ', $text) ?: $text;

        return trim(preg_replace('/\s+/', ' ', $text) ?: $text);
    }
}
