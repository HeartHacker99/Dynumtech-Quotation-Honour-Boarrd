# Creative Honour Boards Editor Stabilization Plan

## Files Found

- `resources/views/editor/workspace.blade.php`
  - Legacy Blade editor shell.
  - Directly loads `public/assets/editor/runtime.js` with `filemtime(...)`.
  - Still contains a hard-coded plaque details panel.
- `resources/js/components/editor/editorMarkup.ts`
  - Current generated editor shell used by the Inertia/editor workspace.
  - Owns the left product/category/template controls and the right editor panels.
  - Contains hard-coded plaque and medal details panels.
- `public/assets/editor/runtime.js`
  - Browser-facing editor runtime currently served by the Blade shell.
  - Owns template loading, category filtering, orientation changes, canvas sizing, object movement, guide snapping, plaque/medal panel injection, save/load, and publish/export behavior.
- `public/assets/editor/style.css`
  - Editor layout and panel styling.
  - No direct product config logic found.
- `tests/js/editorRuntimeRegressionGuards.test.mjs`
  - Existing source-level runtime guard suite for editor regressions.

## Simplification Plan

- Preserve the Honour Board configuration path:
  - Product Category
  - Board type
  - Board style
  - Board finish
  - Board size
  - Existing delivery/pricing controls
- Simplify non-Honour Board categories:
  - Keep Product Category.
  - Keep Template Preset through the template cards/library.
  - Keep Orientation through the existing orientation button where available.
  - Keep Size only if backed by the existing artboard/template size flow.
- Remove/hide the product-specific details panels:
  - Plaque Details panel.
  - Medal Details panel.
  - Ribbon left/right color controls.
  - Medal body/inner-ring/center color controls.
  - Material readouts.
  - Plaque engraving/detail inputs.
- Do not delete database fields, seeded payload data, or template schema metadata.
- Treat medal/plaque/trophy/etc. records as starter templates that load Fabric objects onto the normal canvas.

## Drag Boundary Fix Plan

- Keep object movement clamped only to the real rendered artboard.
- Replace the current clamp that relies only on logical Fabric dimensions with a fresh rendered-artboard calculation:
  - Read the live `canvasHolder`/Fabric wrapper `getBoundingClientRect()` during movement.
  - Read current Fabric canvas width/height during movement.
  - Convert rendered artboard size to current X/Y scale.
  - Use the selected object's current bounding rect.
  - Clamp object movement to `0..canvasWidth - objectWidth` and `0..canvasHeight - objectHeight`.
- Recalculate on every move so template changes, orientation changes, zoom, and browser resize cannot leave stale bounds.
- Keep guide snapping separate, then re-run the artboard clamp after snapping.

## Risks

- The worktree already contains many modified/untracked editor/category files. Changes must be narrow and must not revert existing work.
- `public/assets/editor/script.js` appears to contain an older/parallel runtime copy. The served Blade shell loads `runtime.js`, so `script.js` will only be touched if verification proves it is still browser-facing.
- Existing JS guard tests include prior expectations that plaque/medal panels exist; those expectations must be inverted for stabilization.
- Browser testing depends on local app startup and seeded/template data availability.

## Browser Test Checklist

- Open Honour Board template.
- Open Medal template.
- Open Plaque template.
- Open Trophy template.
- Confirm removed product-specific settings are no longer visible.
- Drag a selected object to left, center, right, top, and bottom of the visible artboard.
- Drag to all four corners in landscape.
- Switch to portrait and repeat drag-to-corners.
- Resize browser and repeat drag-to-corners.
- Confirm existing save/load still works.
- Confirm no console errors.
