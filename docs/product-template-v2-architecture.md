# Product Template V2 Architecture

## Purpose

This document defines the next-stage template architecture for products beyond honour boards. The current app already has a working honour-board editor and a partial category scaffold, but non-honour products still need a production-ready model for editable zones, readiness state, and public visibility.

## Current Problem

- Honour boards work well in the current editor/runtime.
- Trophies, medals, awards, and similar products should not be treated as flat locked artwork with a few text overlays.
- Non-honour products need editable zones, product parts, and clearer product metadata so the editor can render and validate them intentionally.
- The current category scaffold is useful, but it is not yet a full product-template system.

## Current Repo State

The repository already has the core relational foundation for the existing product flow:

- `users` with `is_super_admin`, `organisation_name`, `logo_path`, and `is_active`
- `templates` with `user_id`, `category_id`, `is_global`, `order_column`, `category_data`, `board_type_key`, `board_style_key`, `default_finish_key`, `width_mm`, `height_mm`, `variant_size_key`, `variant_size_label`, `price`, `price_on_application`, `pricing_data`, `thumbnail_path`, `template_payload`, and soft deletes
- `images` with `title`, `file_path`, `alt_text`, `order_column`, and soft deletes
- `slides` with `user_id`, `template_id`, `name`, `duration`, `order_column`, `preview_image_path`, `slide_payload`, `quote_payload`, and soft deletes
- `categories` with `name`, `slug`, `description`, `icon`, `sort_order`, and `is_active`

That means the next phase should focus on metadata and product readiness, not on rebuilding the base schema from scratch.

## Product Categories

Recommended category set for the V2 product model:

- `honor_board`
- `plaque`
- `glass_award`
- `medal`
- `trophy`
- `corporate_award`
- `certificate`
- `custom_product`

The current repo already uses a `categories` table. For V2, these values should be treated as business categories or slugs that map to product templates and editor modes.

## Template Readiness Rules

Use an explicit readiness state for every template:

- `prototype`
- `internal_review`
- `production_ready`

Recommended visibility rule:

- only `production_ready` and `active` templates appear publicly
- `prototype` and `internal_review` templates remain admin-only
- unfinished categories stay hidden from the public editor, or appear only as a deliberate “coming soon” state if the product team wants that UX

## Template Type Structure

The V2 template record should carry the following product metadata:

- `category`
- `template`
- `template_type`
- `editor_mode`
- `preview_image`
- `canvas_json`
- `editable_zones`
- `vector_parts`
- `text_placeholders`
- `logo_placeholders`
- `material_options`
- `color_options`
- `pricing_key/options`
- `safe_area/engraving_area`

Recommended interpretation:

- `category` defines the commercial product family.
- `template_type` describes the template’s internal product shape or construction.
- `editor_mode` tells the editor which interaction model to use.
- `canvas_json` stays the saved canonical editor payload.
- `editable_zones` define what the user can change.
- `vector_parts` represent the product body or assembly pieces.
- `text_placeholders` and `logo_placeholders` define editable content slots.
- `material_options` and `color_options` drive product-specific variants.
- `safe_area` and `engraving_area` prevent invalid placement.

## Recommended Editor Modes

Use a small set of explicit editor modes instead of a single generic product mode:

- `honor_board_editor`
- `flat_award_editor`
- `medal_editor`
- `trophy_editor`
- `certificate_editor`

Recommended mapping:

- honour boards continue using the current honour-board editor mode
- flat products such as plaques and glass awards use `flat_award_editor`
- medals and trophies get their own later product-specific modes when the geometry truly needs them

## Recommended First Non-Honour Product

Recommended first category: `plaque`

Why plaque first:

- it is the smallest technical step away from honour boards
- it can often reuse a single flat face, text zones, logo placement, and an engraving/safe-area model
- it avoids the extra complexity of trophy handles, layered bases, reflective shine, and more dramatic silhouette expectations

Second-best candidate:

- `glass_award`

Glass awards are still a good choice, but they usually introduce more preview and material-appearance expectations than a plaque.

## Why Trophy Should Come Later

Trophies should be deferred until the V2 foundation is stable because they usually need:

- more complex silhouette geometry
- base and stem composition
- handles or side features
- stronger material/shine expectations
- more demanding preview fidelity
- more intricate editable zones and zone overlap rules

## Recommended MVP For The First Non-Honour Product

If the team starts with `plaque`, the first production-ready release should be narrow:

- 3 production-ready templates
- editable title
- editable recipient or name
- editable logo placeholder
- editable date or year
- a simple material or color option if needed
- preview thumbnail
- save/load/export round-trip works cleanly

If the team starts with `glass_award` instead, the same minimum set applies.

## Migration and Data-Model Recommendation

Do not add migrations blindly.

The current repository already has enough core fields to continue the next phase safely. Use the existing structure first, then add only the minimum columns required for genuine product-template V2 behavior.

If new columns are needed later, the likely additions are:

- `template_type`
- `editor_mode`
- `visibility`
- `readiness_status`
- `is_active`
- `editable_zones` JSON
- `template_schema` JSON
- `product_options` JSON

Preferred rule:

- keep current honour-board fields working
- add V2 metadata incrementally
- avoid a disruptive schema rewrite until the first non-honour product is actually being implemented

## Admin Workflow

Admin users should be able to:

- create and manage categories
- create prototype templates
- review template readiness
- mark templates as production-ready only after validation
- keep unfinished templates hidden from public users

## Public Editor Workflow

Public and normal-user template selection should work like this:

- user chooses a category
- system loads only allowed templates for that category
- editor mode changes based on `template_type` or `editor_mode`
- unsupported or unfinished templates never appear publicly
- the user should never be forced into a broken category just because it exists in the database

## Technical Validation Rules

A template should be considered production-ready only if it has:

- a preview thumbnail
- valid `canvas_json` or `template_schema`
- at least one editable zone
- all required editable zones named clearly
- no required product artwork stored only as a locked flat image unless that image is intentionally a background layer
- a successful load/edit/save test

## Implementation Plan

### Phase 1: Stabilize Honour Boards

- keep the current honour-board editor and template flow stable
- preserve existing public quote-editor behavior
- do not widen unfinished categories into public use

### Phase 2: Add Product Template V2 Metadata and Readiness

- introduce readiness semantics
- define template type/editor mode metadata
- document or add only the smallest supporting helpers
- keep all existing honour-board behavior intact

### Phase 3: Build The First Non-Honour Category

- implement `plaque` first, or `glass_award` if the product team wants that commercial shape first
- add editable zones and validation for the first real product family
- wire public visibility only when production-ready

### Phase 4: Add Medals

- model medal-specific zones and construction
- make the geometry explicit instead of relying on flat artwork

### Phase 5: Add Trophies

- implement trophy-specific construction and preview expectations
- keep trophy work separate from the simpler flat-product path

### Phase 6: Polish Pricing, Export, and Product Previews

- align pricing keys/options with the new product model
- improve preview generation
- refine validation and admin review flows

## Recommended Next Codex Prompt

Use this for the next implementation step:

> Implement Phase 2 of Product Template V2: add readiness metadata and the smallest supporting backend helpers for `templates`, without changing public quote-editor behavior or exposing unfinished categories.

