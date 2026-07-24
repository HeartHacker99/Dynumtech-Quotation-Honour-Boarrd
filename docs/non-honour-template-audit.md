# Non-Honour Template Audit

Date: 2026-07-05

## Scope

This audit covers every non-honour template currently present in the live Product Template V2 data set:

- medals
- awards
- trophies
- plaques

No glass-award or certificate templates are present in the current seeded database.

## Audit Rules

A non-honour template is production-ready only when it has:

- visible canvas objects
- a valid `template_payload`
- valid `editable_zones`
- editable zones mapped to real canvas objects
- selectable/evented editable objects
- locked background/body parts only for non-editable areas
- no Fabric load/save errors

Anything that fails those rules stays admin-only or hidden and remains prototype status.

## Current Inventory

### Medals

All medal templates are flat artwork templates with a locked product image plus overlay textboxes. They do not have editable zones or a template schema.

| ID | Name | Status | Why | Recommended action |
| --- | --- | --- | --- | --- |
| 100 | Heritage Round Medal - Gold Finish | admin_only / prototype | Flat artwork image with title and engraving text only | Keep admin-only prototype |
| 101 | Classic Silver Medal - 55mm | admin_only / prototype | Flat artwork image with title and engraving text only | Keep admin-only prototype |
| 102 | Bronze Star Medal - 60mm | admin_only / prototype | Flat artwork image with title and engraving text only | Keep admin-only prototype |
| 103 | Shield Gold Medal - 65mm | admin_only / prototype | Flat artwork image with title and engraving text only | Keep admin-only prototype |
| 104 | Antique Oval Medal - 70mm | admin_only / prototype | Flat artwork image with title and engraving text only | Keep admin-only prototype |
| 105 | Premier Gold Medal - 75mm | admin_only / prototype | Flat artwork image with title and engraving text only | Keep admin-only prototype |

### Awards

All award templates are flat artwork templates with a locked product image plus overlay textboxes. They do not have editable zones or a template schema.

| ID | Name | Status | Why | Recommended action |
| --- | --- | --- | --- | --- |
| 106 | Crystal Column Award - 180 x 260 | admin_only / prototype | Flat artwork image with title and engraving text only | Keep admin-only prototype |
| 107 | Glass Arch Award - 190 x 280 | admin_only / prototype | Flat artwork image with title and engraving text only | Keep admin-only prototype |
| 108 | Acrylic Star Award - 160 x 240 | admin_only / prototype | Flat artwork image with title and engraving text only | Keep admin-only prototype |
| 109 | Jade Plaque Award - 200 x 300 | admin_only / prototype | Flat artwork image with title and engraving text only | Keep admin-only prototype |
| 110 | Bevel Edge Award - 210 x 320 | admin_only / prototype | Flat artwork image with title and engraving text only | Keep admin-only prototype |
| 111 | Prestige Lucent Award - 220 x 340 | admin_only / prototype | Flat artwork image with title and engraving text only | Keep admin-only prototype |

### Trophies

All trophy templates are flat artwork templates with a locked product image plus overlay textboxes. They do not have editable zones or a template schema.

| ID | Name | Status | Why | Recommended action |
| --- | --- | --- | --- | --- |
| 112 | Classic Cup Trophy - 150 x 360 | admin_only / prototype | Flat artwork image with title and engraving text only | Keep admin-only prototype |
| 113 | Star Tower Trophy - 170 x 390 | admin_only / prototype | Flat artwork image with title and engraving text only | Keep admin-only prototype |
| 114 | Football Hero Trophy - 160 x 340 | admin_only / prototype | Flat artwork image with title and engraving text only | Keep admin-only prototype |
| 115 | Crystal Spire Trophy - 180 x 420 | admin_only / prototype | Flat artwork image with title and engraving text only | Keep admin-only prototype |
| 116 | Shield Champion Trophy - 190 x 400 | admin_only / prototype | Flat artwork image with title and engraving text only | Keep admin-only prototype |
| 117 | Prestige Crown Trophy - 200 x 450 | admin_only / prototype | Flat artwork image with title and engraving text only | Keep admin-only prototype |

### Plaques

There are two plaque records in the current database:

| ID | Name | Status | Why | Recommended action |
| --- | --- | --- | --- | --- |
| 118 | Browser Prototype Plaque | admin_only / prototype | Has schema and editable zones, but the canvas payload has no visible objects | Keep admin-only prototype until a real canvas is added |
| 119 | Prototype Engraved Plaque | admin_only / prototype | Real Fabric/canvas payload with locked base/plate and editable text/logo zones | Keep admin-only prototype |

## Plaque Notes

### Browser Prototype Plaque

- Has `template_schema` and `editable_zones`
- Has no visible canvas objects in `template_payload`
- Should be treated as broken prototype artwork, not as a customer-facing template

### Prototype Engraved Plaque

- Uses a real vector/canvas payload
- Locked parts:
  - `plaque-base`
  - `plaque-inner-plate`
- Editable/selectable parts:
  - `plaque-title`
  - `plaque-recipient`
  - `plaque-message`
  - `plaque-date`
  - `plaque-logo-placeholder`
  - `plaque-logo-label`

## Summary

- Production-ready non-honour templates found: none
- Prototype/broken templates found: all medals, all awards, all trophies, and both plaques
- Hidden templates found: none
- Admin-only templates found: all non-honour templates
- Medal templates: flat artwork, not editable vector templates
- Public quote editor: should not expose any of these templates
- Honour boards: unchanged and still the only public quote-editor category

