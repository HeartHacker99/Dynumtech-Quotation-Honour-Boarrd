import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const repoRoot = path.resolve(import.meta.dirname, '..', '..');
const assetPaths = [
    path.join(repoRoot, 'public/assets/editor/script.js'),
    path.join(repoRoot, 'public/assets/editor/runtime.js'),
];

const readAssetSource = (assetPath) => fs.readFileSync(assetPath, 'utf8');

test('pdf export keeps transparent assets as png and restores the editor canvas background', () => {
    for (const assetPath of assetPaths) {
        const source = readAssetSource(assetPath);

        assert.match(
            source,
            /const originalBackgroundColor = canvas\.backgroundColor;/,
            `${path.basename(assetPath)} should capture the original canvas background color before PDF export`,
        );
        assert.match(
            source,
            /const originalOverlayColor = canvas\.overlayColor;/,
            `${path.basename(assetPath)} should capture the original canvas overlay color before PDF export`,
        );
        assert.match(
            source,
            /canvas\.backgroundColor = 'rgba\(0,\s*0,\s*0,\s*0\)';/,
            `${path.basename(assetPath)} should clear the canvas background for PDF export`,
        );
        assert.match(
            source,
            /canvas\.overlayColor = null;/,
            `${path.basename(assetPath)} should clear the canvas overlay for PDF export`,
        );
        assert.match(
            source,
            /canvas\.backgroundColor = originalBackgroundColor;/,
            `${path.basename(assetPath)} should restore the canvas background after PDF export`,
        );
        assert.match(
            source,
            /canvas\.overlayColor = originalOverlayColor;/,
            `${path.basename(assetPath)} should restore the canvas overlay after PDF export`,
        );
        assert.doesNotMatch(
            source,
            /const sourceFormat = isPdfExport \? 'jpeg' : 'png';/,
            `${path.basename(assetPath)} should no longer rasterize PDF previews as JPEG`,
        );
        assert.match(
            source,
            /imageFormat:\s*'PNG'/,
            `${path.basename(assetPath)} should embed the board preview in the PDF as PNG`,
        );
        assert.match(
            source,
            /-preview\.png/,
            `${path.basename(assetPath)} should store the PDF preview image as PNG`,
        );
        assert.match(
            source,
            /'image\/png'/,
            `${path.basename(assetPath)} should upload the PDF preview image as PNG`,
        );
        assert.match(
            source,
            /const logoSource = rawLogoSource\s*\?\s*await rasterizeDataUrl\(rawLogoSource,\s*'png'\)\s*:\s*null;/,
            `${path.basename(assetPath)} should rasterize the quote logo to transparent PNG before embedding it in the PDF`,
        );
    }
});
