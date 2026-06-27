# PDF Export Performance Log

## 2026-05-10

### Root cause
- The PDF export path was rasterizing the Fabric canvas as a high-resolution PNG with `multiplier = 2`, loading that PNG data URL back into an `Image`, drawing it to a second canvas, exporting another PNG data URL, and then passing that PNG into `jsPDF.addImage`.
- That forced large base64 PNG encode/decode work before `jsPDF` received the board preview. For normal opaque quotation PDFs, PNG transparency is unnecessary because the export is drawn onto a white background.
- The logo/watermark image was also fetched and decoded on each export instead of being reused across repeated exports in the same editor session.
- There was no step-level timing, so the prior 42-43 second browser Network timing could not be attributed to specific export stages before this patch.

### Changes made
- Added browser console timing logs for the full PDF flow:
  - user click/export start
  - jsPDF load
  - canvas/export bounds
  - Fabric canvas raster export
  - image hydration
  - watermark/background overlay
  - PDF preview `toDataURL`
  - template/slide payload building
  - jsPDF creation
  - asset/logo load and decode
  - `addImage` calls
  - PDF blob generation
  - upload file preparation
  - frontend request/response
  - save/download generation
- Added Laravel log timing for:
  - server request receipt
  - template/delivery loading
  - quotation database upsert
  - PDF storage
  - preview storage
  - response generation
- Switched only PDF board preview rasterization from PNG to JPEG.
- Capped normal PDF raster multiplier at `1.25`; PNG/JPEG image exports still use the existing `2` multiplier.
- Kept `jsPDF` compression enabled and passed the preview as `JPEG` to `addImage`.
- Cached fetched logo data URLs and decoded image elements for repeated exports in one editor session.
- Added duplicate export protection so repeated clicks do not launch concurrent PDF generations.

### Timing evidence
- Before this patch: browser Network tab reportedly showed the `pdf` request taking around `42-43s`. No step-level timings existed in code, so exact pre-patch stage timings were not available.
- After patch, simple/default quote export:
  - total browser PDF flow: `1412.3 ms`
  - Fabric canvas `toDataURL`: `74.8 ms`
  - PDF preview canvas `toDataURL`: `111.1 ms`
  - logo fetch/blob: `415.7 ms`
  - logo `jsPDF.addImage`: `430.4 ms`
  - board preview `jsPDF.addImage`: `3.2 ms`
  - PDF blob output: `12.4 ms`
  - frontend upload preparation: `48.5 ms`
  - server/browser request-response: `168.1 ms`
  - server response generation: `51.5 ms`
- After patch, loaded Traditional Wooden Boards / Straight Top template with wood/pattern background:
  - total browser PDF flow: `785.4 ms`
  - Fabric canvas `toDataURL`: `71.5 ms`
  - PDF preview canvas `toDataURL`: `44.1 ms`
  - asset/logo cache hits: `0.4 ms` combined
  - logo `jsPDF.addImage`: `345.1 ms`
  - board preview `jsPDF.addImage`: `12.3 ms`
  - PDF blob output: `12.1 ms`
  - frontend upload preparation: `62.1 ms`
  - server/browser request-response: `193.9 ms`
  - server response generation: `52.9 ms`

### Files changed
- `public/assets/editor/script.js`
- `app/Http/Controllers/Editor/PublicQuoteExportController.php`
- `app/Actions/Quotations/CreatePublicQuotationExport.php`
- `PLANS.md`

### Commands run
- `php -l app/Http/Controllers/Editor/PublicQuoteExportController.php`
- `php -l app/Actions/Quotations/CreatePublicQuotationExport.php`
- `node --check public/assets/editor/script.js`
- `npm run build`
- `php artisan test --compact`

### Manual testing
- Exported a simple/default public quote PDF successfully.
- Exported a loaded Traditional Wooden Boards / Straight Top template with wood/pattern background successfully.
- Verified Laravel stored the generated PDF and preview image and returned `201`.
- Confirmed duplicate export guard is present in the frontend path.

### Remaining tradeoffs
- The fastest path now uses JPEG for the PDF board preview, which is appropriate for opaque honour board quotation previews. PNG remains available for standalone image exports.
- `jsPDF.addImage` for the logo is now the largest remaining local hotspot, around `345-430 ms`; caching avoids repeated network/decode cost, but jsPDF still has to embed the logo.
- Multi-slide PDF export was not found in this public quote PDF flow, so multi-slide timing was not applicable here.
