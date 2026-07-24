# Product Template Roadmap

## Current State

- The current editor/runtime supports honour boards well.
- The existing non-honour-board seed templates for trophies, medals, and awards are built as flat artwork templates with locked image layers and only a small number of text zones.
- That structure is enough for display and quick prototype work, but it is not a production-ready editable product system.

## Why The Current Non-Honour Templates Are Not Editable Enough

- The seeded templates use a single artwork image layer plus a couple of textboxes.
- The artwork layer is intentionally non-selectable and non-evented, with movement and transform locks enabled.
- That means the product body cannot be edited as a real component stack, only the small text overlays can be changed.

## Future Product Template Types

- `honor_board`
- `trophy`
- `medal`
- `plaque`
- `glass_award`
- `corporate_award`

## Proposed Structure

- `category`
- `template`
- `editable zones`
- `vector/product parts`
- `text/logo placeholders`
- `material/color options`

## Frontend Rule

- Only expose a category in the editor when it has production-ready editable templates.
- If a category does not have a proper editable template structure yet, keep it hidden from the user-facing editor.

## Implementation Direction For Future Product Templates

- Build trophies, medals, awards, and similar products as editable SVG/vector assemblies instead of flat raster artwork.
- Define clear editable zones for titles, engraving, logos, bases, ribbons, and material/color variants.
- Keep product-specific editor flows separate from honour-board editing so the canvas tools and template loading logic stay reliable.
