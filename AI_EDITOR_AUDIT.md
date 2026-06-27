# AI Editor Architecture Audit

Date: 2026-04-29

This is a read-only audit of the current AI Assistant and editor integration in `H:\Laravel Projects\Quote-Client-Board`. It documents how the system works today, including the semantic fallback path that is currently active in the codebase.

## 1. End-to-End Flow

Current request flow:

```mermaid
flowchart LR
    U[User prompt in AI Assistant] --> V[TemplateAiPanel.vue]
    V --> W[POST /editor/ai/plan]
    W --> X[EditorAiPlanController]
    X --> Y[TemplateAiPlanner::plan()]
    Y --> Z[TemplateAiContextBuilder]
    Y --> AA[TemplateAiIntentInterpreter]
    Y --> AB[ProviderRouter]
    AB --> AC[TemplateAiProviderManager]
    AC --> AD[OpenAiCompatibleTemplateAiProvider]
    AD --> AE[TemplateAiPromptBuilder]
    AB --> AF[TemplateAiActionNormalizer]
    AB --> AG[HonourBoardPlanValidator]
    Y --> AH[JSON response]
    AH --> V
    V --> AI[sanitize, modal handling, local intent filter]
    AI --> AJ[window.__creativeHonourEditorAiBridge.applyActions()]
    AJ --> AK[public/assets/editor/script.js]
    AK --> AL[Fabric canvas mutation]
    AK --> AM[saveState()/history snapshot]
    AM --> V
```

The practical sequence is:

1. `resources/js/components/editor/EditorWorkspace.vue` mounts `TemplateAiPanel.vue` and passes `aiPlanUrl` plus `csrfToken`.
2. `resources/js/components/editor/TemplateAiPanel.vue` gathers the prompt and the current canvas snapshot from `window.__creativeHonourEditorAiBridge.getSnapshot()`.
3. It POSTs to `POST /editor/ai/plan` using `fetch()` with `credentials: 'same-origin'` and the CSRF header.
4. `app/Http/Controllers/Editor/EditorAiPlanController.php` validates the request and calls `App\Services\AI\Editor\TemplateAiPlanner::plan()`.
5. `TemplateAiPlanner` builds context from `TemplateAiContextBuilder`, interprets the prompt with `TemplateAiIntentInterpreter`, asks `ProviderRouter` for a provider response, and merges the provider plan with the semantic intent layer.
6. `ProviderRouter` selects providers in priority order, retries once when appropriate, and validates the returned plan before accepting it.
7. If the provider returns nothing useful, the planner may still return a semantic fallback plan from `TemplateAiIntentInterpreter`.
8. The Vue panel sanitizes the response, hides technical details, and calls `window.__creativeHonourEditorAiBridge.applyActions(filteredActions)`.
9. `public/assets/editor/script.js` mutates the Fabric.js canvas and calls `saveState()`, which snapshots history for undo/restore.
10. Undo/restore in the assistant uses `getAiSessionSnapshot()` and `restoreAiSessionSnapshot()` in the bridge.

### Controller layer

`app/Http/Controllers/Editor/EditorAiPlanController.php` wraps the planner call in a `Throwable` catch and returns safe JSON on failure:

```php
try {
    $planned = $templateAiPlanner->plan(...);
} catch (Throwable $throwable) {
    report($throwable);
    return response()->json([
        'ok' => false,
        'code' => 'ai_processing_failed',
        'message' => 'AI could not complete this request. Please try again.',
    ], 500);
}
```

### Planner layer

`app/Services/AI/Editor/TemplateAiPlanner.php` is the orchestration hub:

- `TemplateAiContextBuilder::build()` creates the editor context from the snapshot.
- `TemplateAiIntentInterpreter::interpret()` turns the plain-English prompt into a semantic plan.
- `ProviderRouter::generateEditorActions()` asks the selected provider for JSON actions.
- `TemplateAiActionNormalizer::normalize()` validates and reshapes provider output.
- `HonourBoardPlanValidator::validate()` checks whether the result is strong enough and safe enough to apply.
- `applyIntentLayer()` merges or replaces the provider output with the interpreted intent when needed.

If provider execution fails, the planner maps the exception to a public message/code and, in local/debug mode, includes diagnostics in the returned payload.

## 2. Current AI Action Schema

The allowed action list lives in `app/Services/AI/Editor/TemplateAiActionSchema.php` and is enforced again by the normalizer.

### Action table

| Action | Required fields | Optional fields | Handled by | Canvas effect |
|---|---|---|---|---|
| `create_honour_board` | `board_type_key` or equivalent create details | `board_profile`, `finish_key`, `size_key`, `title`, `subtitle`, `organization_name`, `columns`, `headings`, `entries`, `background_style`, `border_style`, `typography`, `palette`, `decorations`, `logo`, `mode`, `preserve_existing_design` | `TemplateAiActionNormalizer::normalizeCreateHonourBoardAction()` -> `normalizeCreateTemplateAction()`; frontend `applyAiActions()` -> `applyAiTemplateCreateRespectingExistingText()` | Creates a full board template |
| `modify_honour_board` | same as above, but intended to preserve content | same as above | same as above | Modifies existing board while preserving content when requested |
| `create_template_from_scratch` | board creation details or a valid semantic plan | same as above | `TemplateAiActionNormalizer::normalizeCreateTemplateAction()`; `script.js::applyAiCreateTemplateAction()` | Rebuilds the board layout |
| `set_board_type` | `value` | none | normalizer `normalizeEnumAction()`; frontend `applyAiBoardTypeAction()` | Updates board type state |
| `set_style` | `value` | none | same | Updates selected board style/template variant |
| `set_finish` | `value` | none | same | Updates finish state and reloads board variant |
| `set_size` | `value` | none | same | Updates board size and reloads variant |
| `set_board_profile` | `value` | none | `normalizeBoardProfileAction()`; `applyAiBoardProfileAction()` | Changes the board shape/profile |
| `add_text` | `target`, `text` | `style.fontSize`, `style.fontWeight`, `style.align`, `style.fontFamily`, `style.fill` | `normalizeTextAction()`; `applyAiTextAction()` | Adds a new `fabric.Textbox` |
| `update_text` | `target`, `text` | same style fields | same | Replaces existing text object content/style |
| `update_board_text` | `target`, `text` | same style fields | same as `update_text` | Alias for text replacement |
| `remove_object` | `target` | none | `normalizeTargetOnlyAction()`; `applyAiRemoveAction()` | Removes a safe removable object |
| `move_object` | `target`, `position.x`, `position.y` | none | `normalizeMoveAction()`; `applyAiMoveAction()` | Moves an existing object |
| `add_dividing_line` | `target`, `orientation` (`horizontal` or `vertical`) | none | `normalizeDividingLineAction()`; `applyAiDividerAction()` | Inserts a Fabric line divider |
| `append_board_entries` | `value.entries[]` | `value.column`, `target` | `normalizeAppendBoardEntriesAction()`; `applyAiAppendBoardEntriesAction()` | Appends winner rows to existing columns |
| `replace_board_entries` | `value.entries[]` | `value.column`, `target`, `replace_existing` | `normalizeReplaceBoardEntriesAction()`; `applyAiReplaceBoardEntriesAction()` | Replaces column entry text |
| `toggle_extra` | `key` | `enabled`, `quantity` | `normalizeToggleExtraAction()`; `applyAiToggleExtraAction()` | Toggles optional extras in pricing state |
| `set_delivery_option` | `value` (resolved delivery option id) | `label` | `normalizeDeliveryAction()`; `applyAiDeliveryOptionAction()` | Changes delivery option state |
| `set_fill` | `target`, `value` (hex color) | none | `normalizeVisualStyleAction()`; `applyAiVisualStyleAction()` | Updates fill on fillable objects |
| `set_stroke` | `target`, `value` (hex color) | none | same | Updates stroke color |
| `set_stroke_width` | `target`, `value` (number) | none | same | Updates stroke width |
| `set_opacity` | `target`, `value` (0-100) | none | same | Updates opacity |
| `set_radius` | `target`, `value` (number) | none | same | Updates rectangle radius |
| `set_layer_order` | `target`, `value` (`front`, `back`, `forward`, `backward`) | none | `normalizeLayerOrderAction()`; `applyAiLayerOrderAction()` | Reorders layer |
| `add_shape` | `shape_type` | `target`, `fill`, `stroke`, `stroke_width`, `radius`, `opacity`, `width`, `height` | `normalizeAddShapeAction()`; `createAiShapeObject()` / `applyAiAddShapeAction()` | Adds a user shape |
| `add_logo_placeholder` | none strictly required | `target` | `normalizeLogoPlaceholderAction()` | Becomes a placeholder rect shape |
| `change_board_theme` | `board_profile` or `value` and/or `finish_key` | none | `normalizeThemeAction()`; frontend maps to board profile and finish actions | Changes theme-like board config |
| `change_board_finish` | `value` or `finish_key` | none | normalizer maps to `set_finish`; frontend maps to finish action | Alias for finish change |
| `change_board_profile` | `value` or `board_profile` | none | normalizer maps to `set_board_profile`; frontend maps to profile action | Alias for profile change |
| `change_layout_columns` | `columns` | `headings`, `entries`, `column`, `preserve_existing_design` | `normalizeLayoutColumnsAction()`; `applyAiChangeLayoutColumnsAction()` | Rebuilds columns deterministically |
| `replace_board_background_with_shape_system` | none | none | special-case normalizer and `applyAiReplaceBoardBackgroundAction()` | Replaces background images with editable board shapes |

### Notes on schema enforcement

- `TemplateAiActionNormalizer::normalize()` rejects anything not in `TemplateAiActionSchema::allowedActions()`.
- `normalizeTextAction()` enforces a non-empty target and text, and clamps style values.
- `normalizeYearValues()` expands year ranges and rejects impossible or too-large ranges.
- `normalizeVisualStyleAction()` only allows 6-digit hex colors for fill/stroke.
- `normalizeMoveAction()` requires numeric x/y.
- `normalizeAddShapeAction()` only allows the explicit shape types listed above.

## 3. Canvas Component Schema

The current editor does not have a dedicated Fabric.js `Group` or table component for AI output. Instead, it composes honour-board layouts from text boxes, shapes, and lines.

### Current component types

| Component type | Required properties | Style / layout properties | Selection / resizing behavior | File / function |
|---|---|---|---|---|
| Editable board background | `fabric.Path` with `editorRole: 'board-background'`, `aiTarget: 'board-background'`, `name: 'editable-board-background'` | `fill`, `stroke`, `strokeWidth`, `boardStyleKey`, `boardSizeKey`, `boardLogicalWidth`, `boardLogicalHeight`, `boardManaged: false` | Selectable and resizable as a shape; replacement logic keeps stack order | `public/assets/editor/script.js::createAiBoardBackgroundObject()` |
| Main title text | `fabric.Textbox` with `aiTarget: 'title-main'`, `name: 'title-main'` | `fontFamily`, `fontSize`, `fontWeight`, `fill`, `textAlign`, `originX/Y`, width scaled to board | Selectable, editable text, centered within bounds | `createAiTemplateTextObject()` / `createAiTextObject()` |
| Organization text | `aiTarget: 'title-organization'` | same as title text | editable text | same |
| Subtitle text | `aiTarget: 'title-sub'` | same as title text | editable text | same |
| Footer text | `aiTarget: 'footer-copy'` | same as title text | editable text | same |
| Column heading text | `aiTarget: 'column-heading-X'` | `fontSize` from `sectionFont`, centered gold text | editable text, sized to each column | `createAiHonourBoardColumns()` |
| Years column text | `aiTarget: 'years-column-X'` | `fontSize` from `bodyFont`, centered pale text | editable text; width set to left sub-column | `createAiHonourBoardColumns()` |
| Names column text | `aiTarget: 'names-column-X'` | `fontSize` from `bodyFont`, left aligned pale text | editable text; width set to right sub-column | `createAiHonourBoardColumns()` |
| Winner block title | `aiTarget: 'winner-block-title'` | bold centered gold text | editable text | `createAiWinnerListBlock()` |
| Winner row text | `aiTarget: 'winner-row-X'` | centered pale text | editable text | `createAiWinnerListBlock()` |
| Column divider line | `fabric.Line` with `aiTarget: 'column-divider-X'` | `stroke`, `strokeWidth` | selectable line object | `createAiHonourBoardColumns()` |
| User shape | `fabric.Rect`, `Circle`, `Triangle`, `Polygon`, `Path`, or `Line` created by `add_shape` | `fill`, `stroke`, `strokeWidth`, `radius`, `opacity`, `width`, `height` | selectable, user-created | `createAiShapeObject()` / `applyAiAddShapeAction()` |
| Logo placeholder | rectangle shape generated from `add_logo_placeholder` | light gray fill, gray stroke, fixed size | selectable placeholder | `normalizeLogoPlaceholderAction()` -> `applyAiAddShapeAction()` |
| Image assets | existing editor images such as `printed-logo` and `vinyl-logo` are recognized in snapshot summaries, but there is no dedicated AI `add_image` action | role-dependent | selection depends on object role; treated as image-like assets | `getAiShapeObjectsSummary()`, `getThreePreviewBoardSourceObject()` |

### Selection and resize model

- Text objects are actual `fabric.Textbox` instances and are editable.
- Background and shape objects are fillable objects (`rect`, `circle`, `triangle`, `polygon`, `path`).
- `isEditableBoardBackgroundObject()` marks the board background as special and protects it from casual removal.
- `findPrimaryCanvasObjectByAiTarget()` resolves targets such as `title-main`, `title-sub`, `board-background`, `last-shape`, and `selected-shape`.
- `applyAiMoveAction()` clamps moved objects to board bounds.
- `applyAiVisualStyleAction()` only applies style operations to existing matching objects.

## 4. Shape Fallback Behavior

Current behavior is much safer than the old generic shape fallback path:

- The backend normalizer rejects unsupported or malformed actions in `TemplateAiActionNormalizer::normalizeAction()`.
- The frontend `applyAiActions()` loop warns on unsupported action types and ignores them.
- Unknown semantic prompts do not fall back to a random rectangle or square.
- The only explicit rectangle fallback is intentional:
  - `add_logo_placeholder` maps to a placeholder rect.
  - `add_shape` can explicitly request `rect`.

So the current shape behavior is:

1. If the model or planner emits a valid `add_shape`, the editor creates the requested shape.
2. If the model emits a `add_logo_placeholder`, the editor creates a placeholder rectangle.
3. If an action type is unknown, it is rejected or ignored.
4. There is no general "unknown -> rectangle" fallback in the current apply path.

That said, the AI still has semantic gaps. For example, `Change the title color to gold.` currently does not have a dedicated backend semantic branch, so with an empty provider trace it returns a safe validation failure rather than a color mutation.

## 5. Prompt Output Examples

The trace below was run with a local empty structured provider so the planner's semantic fallback path is visible. In this trace the raw provider output is empty:

```json
{ "summary": "", "actions": [], "warnings": [] }
```

### A. `Create a premium wooden honour board for a school.`

Detected intent: `create_new_template`

Normalized planner output:

```json
{
  "summary": "Create a complete honour board layout with balanced columns and placeholders.",
  "actions": [
    {
      "type": "create_template_from_scratch",
      "board_profile": "straight-top",
      "board_type_key": "traditional-wooden",
      "finish_key": "jacobean-dark-oak",
      "title": "Honour Board",
      "subtitle": "Winners and achievements",
      "organization_name": "School",
      "columns": 3,
      "entries": [
        { "name": "Winner Name", "year": "2018" },
        { "name": "Winner Name", "year": "2019" },
        { "name": "Winner Name", "year": "2020" },
        { "name": "Winner Name", "year": "2021" },
        { "name": "Winner Name", "year": "2022" },
        { "name": "Winner Name", "year": "2023" },
        { "name": "Winner Name", "year": "2024" }
      ],
      "mode": "replace",
      "preserve_existing_design": false
    }
  ],
  "warnings": [
    "AI returned an incomplete response. Please try again."
  ],
  "rejected_reason": null,
  "code": null
}
```

Frontend-applied path:

- `TemplateAiPanel.vue` accepts the actions and passes them to `window.__creativeHonourEditorAiBridge.applyActions()`
- `public/assets/editor/script.js::applyAiTemplateCreateRespectingExistingText()`
- `public/assets/editor/script.js::applyAiCreateTemplateAction()`

Canvas effect:

- Creates the board background, title, subtitle, organization line, footer, and evenly spaced columns.

### B. `Add winners from 2018 to 2024.`

Detected intent: `add_entries`

Normalized planner output:

```json
{
  "summary": "Add winner rows and years to the existing honour board layout.",
  "actions": [
    {
      "type": "append_board_entries",
      "target": "content",
      "value": {
        "entries": [
          { "name": "Winner Name", "year": "2018" },
          { "name": "Winner Name", "year": "2019" },
          { "name": "Winner Name", "year": "2020" },
          { "name": "Winner Name", "year": "2021" },
          { "name": "Winner Name", "year": "2022" },
          { "name": "Winner Name", "year": "2023" },
          { "name": "Winner Name", "year": "2024" }
        ],
        "column": null
      }
    }
  ],
  "warnings": [
    "AI returned an incomplete response. Please try again."
  ],
  "rejected_reason": null,
  "code": null
}
```

Frontend-applied path:

- `public/assets/editor/script.js::applyAiAppendBoardEntriesAction()`
- if existing `names-column-X` / `years-column-X` objects exist, it appends rows into the matching columns
- if there are no columns, the canvas layer falls back to `createAiWinnerListBlock()` instead of a square or rectangle

### C. `Add winners 2018-2024.`

Detected intent: `add_entries`

Current normalized output is the same as B:

```json
{
  "summary": "Add winner rows and years to the existing honour board layout.",
  "actions": [
    {
      "type": "append_board_entries",
      "target": "content",
      "value": {
        "entries": [
          { "name": "Winner Name", "year": "2018" },
          { "name": "Winner Name", "year": "2019" },
          { "name": "Winner Name", "year": "2020" },
          { "name": "Winner Name", "year": "2021" },
          { "name": "Winner Name", "year": "2022" },
          { "name": "Winner Name", "year": "2023" },
          { "name": "Winner Name", "year": "2024" }
        ],
        "column": null
      }
    }
  ],
  "warnings": [
    "AI returned an incomplete response. Please try again."
  ],
  "rejected_reason": null,
  "code": null
}
```

### D. `Make the title larger and centered.`

Detected intent: `text_style`

Normalized planner output:

```json
{
  "summary": "Adjust the requested text styling while preserving existing content.",
  "actions": [
    {
      "type": "update_text",
      "target": "title-main",
      "text": "Honour Board",
      "style": {
        "fontSize": 47,
        "align": "center"
      }
    }
  ],
  "warnings": [
    "AI returned an incomplete response. Please try again."
  ],
  "rejected_reason": null,
  "code": null
}
```

Frontend-applied path:

- `public/assets/editor/script.js::applyAiTextAction()`
- updates the existing title textbox, increases font size, centers it, and saves history

### E. `Change the title color to gold.`

Detected intent: `theme_change` or color-related request, but there is no dedicated title-color semantic branch in the current interpreter.

Normalized planner output:

```json
{
  "summary": "",
  "actions": [],
  "warnings": [
    "AI returned an incomplete response. Please try again."
  ],
  "rejected_reason": "AI returned an incomplete response. Please try again.",
  "code": "ai_invalid_response",
  "diagnostics": {
    "provider": "audit-empty",
    "error_class": "validation_failed",
    "debug_message": "The response did not clearly update the board title. The response is very thin for an honour-board request and may need richer layout details."
  }
}
```

Frontend-applied path:

- no canvas mutation
- the assistant panel shows a safe failure state instead of any technical exception text

### F. `Add a new text line under the title.`

Detected intent: `text_edit` / `add_text`

Normalized planner output:

```json
{
  "summary": "Add a new text line without replacing existing text.",
  "actions": [
    {
      "type": "add_text",
      "target": "content",
      "text": "New text",
      "style": {
        "align": "left"
      }
    }
  ],
  "warnings": [
    "AI returned an incomplete response. Please try again."
  ],
  "rejected_reason": null,
  "code": null
}
```

Important current detail:

- The current regex in `TemplateAiIntentInterpreter::buildTextInsertAction()` looks for `under title` / `below title`.
- The prompt `under the title` does not cleanly hit that exact branch, so the planner currently falls back to a generic `content` insertion rather than targeting `title-sub`.

## 6. Existing Canvas Context Usage

The AI context comes from `public/assets/editor/script.js::buildAiSnapshot()` and `app/Services/AI/Editor/TemplateAiContextBuilder::build()`.

### Snapshot fields sent from the canvas

`buildAiSnapshot()` sends:

- `mode`
- `template_id`
- `board_type_key`
- `board_style_key`
- `finish_key`
- `size_key`
- `available_finishes`
- `delivery_option_id`
- `extras`
- `has_logo`
- `text_objects`
- `shape_objects`

`EditorSnapshotSanitizer::sanitize()` whitelists and trims those values, and the context builder further enriches the context with:

- `current_state`
- `allowed_values`
- `business_constraints`

### What the backend sees

`TemplateAiContextBuilder::build()` adds:

- visible templates for board type/style/finish/size discovery
- delivery options
- extra pricing values
- current board state
- allowed target names

### What it does not currently get as a first-class field

- there is no dedicated `selected_object` field in the backend snapshot
- selection is interpreted indirectly on the frontend by `findPrimaryCanvasObjectByAiTarget()` and the runtime context bridge

## 7. Background / Template Mutation Rules

The current system has several layers of protection, but they are target- and intent-driven rather than a full protected-layer framework.

### Backend protection

- `TemplateAiIntentInterpreter::hasExplicitDestructiveVerb()` toggles `preserve_existing`.
- `TemplateAiIntentInterpreter::buildCreateHonourBoardActions()` sets `mode => replace` for create prompts.
- `HonourBoardPlanValidator::validate()` blocks destructive actions for modify prompts when the request should preserve existing design.
- `ProviderRouter::providerActionsSatisfyCreateIntent()` rejects thin or mismatched create responses.

### Frontend protection

- `TemplateAiPanel.vue::analyzePromptIntent()` detects whether the prompt is an addition, preserve-existing, or column-data request.
- `sanitizeAiActionsForIntent()` drops destructive actions when the prompt says to preserve existing text.
- `applyAiTemplateCreateRespectingExistingText()` preserves existing board text when the runtime context says it should.
- `applyAiRemoveAction()` refuses to remove protected board-managed objects.
- `isSafeRemovableObject()` only allows removal of user-created or decoration-like objects.

### Practical rule today

- Content prompts usually preserve existing design if the prompt implies that.
- Create prompts can replace the canvas by design.
- Board background, title, subtitle, organization line, footer, and column targets are protected by canonical target names and role checks, not by a separate layer system.

## 8. Winner Support

Current winner-related implementation exists in both the backend interpreter and the canvas applier.

### Backend winner helpers

`app/Services/AI/Editor/TemplateAiIntentInterpreter.php` has:

- `extractYearRange()`
- `extractYears()`
- `buildWinnerEntries()`
- `defaultWinnerEntries()`
- `buildWinnerBlockText()`
- `hasExistingBoardColumns()`
- `buildWinnerActions()`

### Current behavior

- Year ranges such as `2018 to 2024`, `2018-2024`, `2018 through 2024`, `from 2018 till 2024`, and `between 2018 and 2024` are parsed.
- The parser includes both start and end years.
- `buildWinnerEntries()` uses the placeholder name `Winner Name`.
- If the prompt is a create-board prompt, the planner can build a full honour-board template with default winner rows for 2018-2024.
- If the prompt is a winner-entry prompt and existing board columns are present, the planner emits `append_board_entries`.
- If no suitable columns exist, the planner emits a centered text block instead of a square or rectangle.

### Current canvas winner representation

- `createAiWinnerListBlock()` creates:
  - `winner-block-title`
  - `winner-row-1`, `winner-row-2`, etc.
- `append_board_entries` mutates existing `years-column-X` / `names-column-X` text objects.

### What does not currently exist

- no dedicated Fabric group component for winners
- no dedicated table/list component
- no dedicated `winner` object type in Fabric
- no dedicated `award` object type

Winner data is currently modeled as text rows, not as a first-class board component class.

## 9. Layout Calculation

The honour-board layout is currently deterministic in the Fabric applier.

### Main formula

`public/assets/editor/script.js::getAiHonourBoardLayoutMetrics(boardBounds, columnCount)` computes:

- `outerMarginX = clamp(boardBounds.width * 0.06, 40, 120)`
- `outerMarginY = clamp(boardBounds.height * 0.06, 36, 96)`
- `baseGutter = clamp(boardBounds.width * 0.035, 24, 72)`
- `contentWidth = boardBounds.width - outerMarginX * 2`
- `columnWidth = floor((contentWidth - gutter * (columnCount - 1)) / columnCount)`
- title, subtitle, heading, content, and footer Y positions based on board height
- font sizes that scale from board width:
  - `titleFont`
  - `sectionFont`
  - `bodyFont`
  - `rowGap`

### Column creation

`createAiHonourBoardColumns()` uses that math to place:

- column headings
- year text blocks
- name text blocks
- vertical dividers

### Winner block layout

`createAiWinnerListBlock()` scales:

- title size
- body font
- row gap
- content width

This is the main reason current honour-board create flows no longer rely on a single fixed 3-column hardcode. The spacing still depends on board size, not on a generic one-size canvas template.

### Bounds and overlap handling

- `applyAiMoveAction()` clamps x/y to the board bounds.
- `createAiAddShapeAction()` centers shapes in the AI zone.
- `applyAiChangeLayoutColumnsAction()` removes the old column objects and rebuilds the columns deterministically.

## 10. Validation

Validation exists in several layers, but it is not yet a single uniform pre-apply validator.

### Backend validation

`TemplateAiActionNormalizer` validates:

- allowed action type
- text target existence
- required text content
- allowed enum values
- hex colors
- numeric ranges for stroke width, opacity, radius
- year range parsing and year count limits
- column count and layout input

`HonourBoardPlanValidator` validates:

- empty action arrays
- too-thin create-board responses
- destructive actions when the prompt should preserve existing design
- whether a prompt about entries includes an entries action
- whether a prompt about columns includes a layout action
- whether a prompt about title changes includes a title action

### Frontend validation

`resources/js/components/editor/TemplateAiPanel.vue` additionally:

- normalizes prompt intent
- filters out mismatched actions
- may inject `append_board_entries` for column-data prompts
- hides internal diagnostics from the visible UI

### Canvas application validation

`public/assets/editor/script.js` validates again before mutation:

- `findPrimaryCanvasObjectByAiTarget()` must resolve a target
- `isSafeRemovableObject()` protects board-managed objects
- `applyAiVisualStyleAction()` only touches fillable objects
- `applyAiAddShapeAction()` fails if the shape type is unsupported
- `applyAiFinishAction()` and `applyAiSizeAction()` only accept valid pricing data keys

### Missing piece

There is no single backend function that validates canvas bounds for every action before the frontend sees it. Bounds safety is currently handled per action in the Fabric applier.

## 11. Error Handling

### Backend

- `EditorAiPlanController` catches all `Throwable` and returns a safe 500 JSON payload.
- `TemplateAiPlanner` maps provider exceptions to public codes/messages and only includes diagnostics in local/debug mode.
- `ProviderErrorClassifier` translates SSL/cURL/timeouts/auth failures into stable error classes.

### Frontend

`TemplateAiPanel.vue::sendPrompt()` has explicit handling for:

- `419` or `code === 'session_expired'`:
  - shows a modal titled `Session expired`
  - message: `Your session has expired. Please refresh the page and try again.`
  - button: `Refresh page`
- `401`:
  - shows a login-needed modal
- `403`:
  - shows a permission modal
- `500`:
  - shows `AI could not complete this request. Please try again.`
- `422`:
  - shows a user-facing validation message

### Visible error sanitization

The panel strips technical messages through:

- `sanitizeAssistantVisibleMessage()`
- `friendlyError()`
- `sanitizeVisibleWarnings()`
- `isInternalAiDiagnostic()`

This means the visible UI does not render raw provider exceptions, stack traces, SSL/cURL details, `.env` advice, or Laravel internals.

### Retry / undo / restore

- Failed history items have a Retry button.
- `beforeSnapshot` and `afterSnapshot` are stored on each history entry.
- `undoItem()` restores the before snapshot.
- `restoreItem()` restores the after snapshot.
- `applyAiActions()` calls `saveState()` at the end, so the underlying editor history remains consistent.

## 12. Recommended Fix Points

These are the exact files and functions I would change next if the goal is to fix the remaining rough spots without rewriting the whole AI stack.

### Unreadable text sizes

- `public/assets/editor/script.js::getAiHonourBoardLayoutMetrics()`
- `public/assets/editor/script.js::createAiHonourBoardColumns()`
- `public/assets/editor/script.js::createAiWinnerListBlock()`
- `app/Services/AI/Editor/TemplateAiIntentInterpreter.php::buildTextStyleActions()`
- `app/Services/AI/Editor/TemplateAiActionNormalizer.php::normalizeTextAction()`

### Bad column spacing

- `public/assets/editor/script.js::getAiHonourBoardLayoutMetrics()`
- `public/assets/editor/script.js::createAiHonourBoardColumns()`
- `public/assets/editor/script.js::applyAiChangeLayoutColumnsAction()`

### `Add winners from 2018 to 2024` behavior

- `app/Services/AI/Editor/TemplateAiIntentInterpreter.php::buildWinnerActions()`
- `app/Services/AI/Editor/TemplateAiIntentInterpreter.php::buildWinnerBlockText()`
- `app/Services/AI/Editor/TemplateAiActionNormalizer.php::normalizeAppendBoardEntriesAction()`
- `public/assets/editor/script.js::applyAiAppendBoardEntriesAction()`
- `public/assets/editor/script.js::createAiWinnerListBlock()`

### Content prompts changing or replacing existing design

- `app/Services/AI/Editor/TemplateAiIntentInterpreter.php::hasExplicitDestructiveVerb()`
- `app/Services/AI/Editor/TemplateAiIntentInterpreter.php::looksLikeModifyRequest()`
- `app/Services/AI/Editor/TemplateAiPlanner.php::applyIntentLayer()`
- `app/Services/AI/Editor/HonourBoardPlanValidator.php::validate()`
- `resources/js/components/editor/TemplateAiPanel.vue::sanitizeAiActionsForIntent()`
- `resources/js/components/editor/TemplateAiPanel.vue::analyzePromptIntent()`

### Unknown actions falling back to a rectangle

- `app/Services/AI/Editor/TemplateAiActionNormalizer.php::normalizeAction()`
- `public/assets/editor/script.js::applyAiActions()`
- `public/assets/editor/script.js::createAiShapeObject()`

### Lack of protected layers

- `public/assets/editor/script.js::isSafeRemovableObject()`
- `public/assets/editor/script.js::findPrimaryCanvasObjectByAiTarget()`
- `public/assets/editor/script.js::isEditableBoardBackgroundObject()`
- `app/Services/AI/Editor/EditorSnapshotSanitizer.php::sanitize()`

### Lack of action validation

- `app/Services/AI/Editor/TemplateAiActionNormalizer.php`
- `app/Services/AI/Editor/HonourBoardPlanValidator.php`
- `app/Services/AI/ProviderRouter.php::generateForProvider()`
- `resources/js/components/editor/TemplateAiPanel.vue::sanitizeAiActionsForIntent()`
- `public/assets/editor/script.js::applyAiActions()`

### Text insertion edge case

- `app/Services/AI/Editor/TemplateAiIntentInterpreter.php::buildTextInsertAction()`

Current gap observed in the trace:

- `Add a new text line under the title.` resolves to a generic `content` insertion instead of `title-sub` because the current regex branch is narrow.

## 2026-05-10 Modular Shape Crash Fix

### Root cause

Fabric can call modular shape control handlers while an object is being deselected, destroyed, grouped, or temporarily detached from its canvas. The previous `modularPolygonPositionHandler` read `polygon.canvas.viewportTransform` and related point data without checking that the object, canvas, control index, or point array were still valid. That allowed teardown-time control lookups to throw and crash the editor.

The editor also needed a runtime sanitization pass for legacy text objects whose `textBaseline` value could be `alphabetical` instead of the canvas-valid `alphabetic`.

### Files changed

- `public/assets/editor/script.js`

### Manual checks performed

- `node --check public/assets/editor/script.js`
- `node ./node_modules/vite/bin/vite.js build`
- Searched the editor bundle and fresh build output for literal `alphabetical` and `textBaseline` references during validation

### Fix summary

- Hardened modular point coordinate helpers so they return a safe fallback point when Fabric calls them during invalid lifecycle states.
- Added guard rails around modular action and anchor handlers so they abort cleanly when `transform`, `polygon`, `points`, or transform methods are unavailable.
- Normalized any legacy `textBaseline === 'alphabetical'` values to `alphabetic` during the existing post-load text baseline pass.
