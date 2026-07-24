import { expect, test } from '@playwright/test';

const CASES = [
    { label: 'Medal', id: 61, width: 720, height: 760 },
    { label: 'Plaque', id: 64, width: 800, height: 520 },
    { label: 'Trophy', id: 67, width: 820, height: 960 },
    { label: 'Award', id: 69, width: 760, height: 980 },
];

const evidenceDirectory = 'storage/browser-qa/non-honour-full-artboard';

test.describe.configure({ timeout: 300_000 });

async function loginAsAdmin(page) {
    await page.goto('/login', { waitUntil: 'domcontentloaded' });
    await page.locator('#email').fill('admin@dynumtech.com');
    await page.locator('#password').fill('admin123');
    await page.locator('[data-test="login-button"]').click();
    await page.waitForURL(/\/dashboard/, { timeout: 120_000 });
}

async function waitForEditor(page) {
    await page.waitForFunction(
        () => Boolean(window.__nonHonourCanvasDebug?.fabricLogicalWidth),
        undefined,
        { timeout: 120_000 },
    );
    await page.locator('#canvas').waitFor({ state: 'visible', timeout: 120_000 });
    await page.waitForTimeout(1500);
}

async function readDebug(page) {
    return page.evaluate(() => ({ ...window.__nonHonourCanvasDebug }));
}

function expectGeometry(debug, width, height) {
    expect(debug.payloadWidth).toBe(width);
    expect(debug.payloadHeight).toBe(height);
    expect(debug.fabricLogicalWidth).toBe(width);
    expect(debug.fabricLogicalHeight).toBe(height);
    expect(debug.lowerCanvasBackingWidth).toBe(width);
    expect(debug.lowerCanvasBackingHeight).toBe(height);
    expect(debug.upperCanvasBackingWidth).toBe(width);
    expect(debug.upperCanvasBackingHeight).toBe(height);
    expect(Math.abs(debug.lowerCanvasRect.width - debug.upperCanvasRect.width)).toBeLessThan(1.5);
    expect(Math.abs(debug.lowerCanvasRect.height - debug.upperCanvasRect.height)).toBeLessThan(1.5);
    expect(Math.abs(debug.lowerCanvasRect.width - debug.canvasContainerRect.width)).toBeLessThan(1.5);
    expect(Math.abs(debug.lowerCanvasRect.height - debug.canvasContainerRect.height)).toBeLessThan(1.5);
    expect(Math.abs(debug.artboardRect.width - debug.canvasContainerRect.width)).toBeLessThan(1.5);
    expect(Math.abs(debug.artboardRect.height - debug.canvasContainerRect.height)).toBeLessThan(1.5);
    expect(Math.abs(debug.rulerWidth - debug.artboardRect.width)).toBeLessThan(1.5);
    expect(Math.abs(debug.rulerHeight - debug.artboardRect.height)).toBeLessThan(1.5);
}

async function dragObject(page, objectId) {
    const points = await page.evaluate((id) => {
        const snapshot = window.__creativeHonourEditorAiBridge?.getSessionSnapshot?.() || {};
        const object = (snapshot.canvasJson?.objects || []).find(
            (entry) => String(entry?.id || entry?.name || '') === id,
        );
        const debug = window.__nonHonourCanvasDebug;
        const rect = debug.artboardRect;
        if (!object || !rect || !debug) return null;

        const scaleX = rect.width / debug.fabricLogicalWidth;
        const scaleY = rect.height / debug.fabricLogicalHeight;
        const width = Number(object.width || 0) * Number(object.scaleX || 1);
        const height = Number(object.height || 0) * Number(object.scaleY || 1);
        const sourceRatioX = id === 'medal_title'
            ? 0.5
            : Number(object.left || 0) > debug.fabricLogicalWidth / 2
                ? 0.92
                : 0.08;
        const destinationRatioX = Number(object.left || 0) <= 10 ? 0.7 : 0.3;

        return {
            from: {
                x: rect.left + (Number(object.left || 0) + width * sourceRatioX) * scaleX,
                y: rect.top + (Number(object.top || 0) + height / 2) * scaleY,
            },
            to: {
                x: rect.left + rect.width * destinationRatioX,
                y: rect.top + rect.height * 0.52,
            },
            initialLeft: Number(object.left || 0),
        };
    }, objectId);

    expect(points).not.toBeNull();
    if (!points) return null;

    await page.mouse.move(points.from.x, points.from.y);
    await page.mouse.click(points.from.x, points.from.y);
    await page.mouse.down();
    await page.mouse.move(points.to.x, points.to.y, { steps: 12 });
    await page.mouse.up();
    await page.waitForTimeout(500);

    const movedLeft = await page.evaluate((id) => {
        const snapshot = window.__creativeHonourEditorAiBridge?.getSessionSnapshot?.() || {};
        return Number(
            (snapshot.canvasJson?.objects || []).find(
                (entry) => String(entry?.id || entry?.name || '') === id,
            )?.left || 0,
        );
    }, objectId);

    expect(movedLeft).not.toBe(points.initialLeft);
    return points;
}

for (const item of CASES) {
    test(`${item.label} keeps the full Fabric artboard interactive`, async ({ page }) => {
        await loginAsAdmin(page);
        await page.goto(`/editor/templates/${item.id}/edit`, { waitUntil: 'domcontentloaded' });
        await waitForEditor(page);

        const debug = await readDebug(page);
        expectGeometry(debug, item.width, item.height);
        expect(debug.elementAtCenter?.isUpperCanvas).toBe(true);
        expect(debug.elementAtRightCenter?.isUpperCanvas).toBe(true);
        expect(debug.elementAtBottomCenter?.isUpperCanvas).toBe(true);
        expect(debug.elementAtBottomRight?.isUpperCanvas).toBe(true);

        await page.screenshot({
            path: `${evidenceDirectory}/${item.label.toLowerCase()}-full-artboard.png`,
            fullPage: true,
        });
    });
}

test('Medal keeps its logical artboard and real pointer quadrants across zoom presets', async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto('/editor/templates/61/edit', { waitUntil: 'domcontentloaded' });
    await waitForEditor(page);

    for (const zoom of [50, 70, 100, 125]) {
        await page.locator('#zoomPresetSelect').selectOption(String(zoom));
        await page.waitForTimeout(350);

        const debug = await readDebug(page);
        expectGeometry(debug, 720, 760);
        expect(debug.fabricZoom).toBe(1);
        expect(debug.displayScaleX).toBeCloseTo(zoom / 100, 2);
        expect(debug.displayScaleY).toBeCloseTo(zoom / 100, 2);

        const viewport = await page.evaluate(() => ({
            width: window.innerWidth,
            height: window.innerHeight,
        }));
        for (const [ratioX, ratioY] of [[0.1, 0.1], [0.9, 0.1], [0.1, 0.9], [0.9, 0.9]]) {
            const x = Math.max(1, Math.min(viewport.width - 1, debug.artboardRect.left + debug.artboardRect.width * ratioX));
            const y = Math.max(1, Math.min(viewport.height - 1, debug.artboardRect.top + debug.artboardRect.height * ratioY));
            await page.mouse.move(x, y);
            await page.mouse.click(x, y);
        }

        await page.screenshot({
            path: `${evidenceDirectory}/medal-${zoom}-percent.png`,
            fullPage: true,
        });
    }
});

async function createQaSlide(page) {
    await page.goto('/editor/templates/61/edit', { waitUntil: 'domcontentloaded' });
    await waitForEditor(page);
    const payload = await page.evaluate(() => window.__creativeHonourEditorAiBridge?.getSessionSnapshot?.()?.canvasJson || null);
    return page.evaluate(async (slidePayload) => {
        const token = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';
        const response = await fetch('/editor/publish', {
            method: 'POST',
            credentials: 'same-origin',
            headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json',
                'X-Requested-With': 'XMLHttpRequest',
                'X-CSRF-TOKEN': token,
            },
            body: JSON.stringify({
                name: 'QA non-Honour slide',
                template_id: 61,
                duration: 10,
                slide_payload: JSON.stringify(slidePayload),
            }),
        });
        const body = await response.json();
        if (!response.ok) throw new Error(body.message || 'Could not create QA slide.');
        return body.data.id;
    }, payload);
}

test('Medal slide hydrates its non-Honour canvas, persists a move, exports, and opens 3D preview', async ({ page }) => {
    await loginAsAdmin(page);
    const slideId = await createQaSlide(page);

    try {
        await page.goto(`/editor?slide=${slideId}`, { waitUntil: 'domcontentloaded' });
        await waitForEditor(page);

    let debug = await readDebug(page);
    expectGeometry(debug, 720, 760);
    expect(debug.templateType).toBe('medal');
    expect(debug.editorMode).toBe('medal_editor');

    await dragObject(page, 'medal_title');
    await page.evaluate(() => window.Swal?.close?.());

    const publishResponse = page.waitForResponse(
        (response) => response.request().method() === 'PUT' && response.url().endsWith(`/editor/publish/${slideId}`),
        { timeout: 120_000 },
    );
    await page.locator('#btnPublish').click();
    await page.locator('#editorEntityName').waitFor({ state: 'visible', timeout: 120_000 });
    await page.locator('.swal2-confirm').click();
    expect((await publishResponse).status()).toBeGreaterThanOrEqual(200);
    expect((await publishResponse).status()).toBeLessThan(300);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await waitForEditor(page);
    debug = await readDebug(page);
    expectGeometry(debug, 720, 760);
    await page.screenshot({ path: `${evidenceDirectory}/medal-save-reload.png`, fullPage: true });

    await page.evaluate(() => window.Swal?.close?.());
    await page.locator('#btnExport').click();
    await page.locator('.export-option[data-format="png"]').waitFor({ state: 'visible' });
    await page.evaluate(() => {
        window.__nonHonourExportCapture = null;
        const originalAnchorClick = HTMLAnchorElement.prototype.click;
        if (!window.__nonHonourOriginalAnchorClick) {
            window.__nonHonourOriginalAnchorClick = originalAnchorClick;
            HTMLAnchorElement.prototype.click = function () {
                if (this.download) {
                    window.__nonHonourExportCapture = {
                        filename: this.download,
                        href: this.href,
                    };
                }
                return window.__nonHonourOriginalAnchorClick.call(this);
            };
        }
    });
    await page.locator('.export-option[data-format="png"]').click();
    await page.locator('#exportCustomerInput').fill('QA Customer');
    await page.locator('#exportEmailInput').fill('qa@example.com');
    await page.locator('#exportEmailSubmit').click();
    await page.waitForFunction(
        () => Boolean(window.__nonHonourExportCapture?.href),
        undefined,
        { timeout: 120_000 },
    );
    const exportCapture = await page.evaluate(() => window.__nonHonourExportCapture);
    expect(exportCapture.filename).toMatch(/\.png$/i);
    expect(exportCapture.href).toMatch(/^data:image\/png;base64,/);

    await page.evaluate(() => window.Swal?.close?.());
    await page.locator('#btnThreePreview').click();
    await page.waitForFunction(
        () => Boolean(window.__creativeHonourObject3DDebug?.objectCount),
        undefined,
        { timeout: 120_000 },
    );
    await page.screenshot({ path: `${evidenceDirectory}/medal-3d-after-move.png`, fullPage: true });
    } finally {
        await page.evaluate(async (id) => {
            const token = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';
            await fetch(`/slides/${id}`, {
                method: 'DELETE',
                credentials: 'same-origin',
                headers: {
                    Accept: 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                    'X-CSRF-TOKEN': token,
                },
            });
        }, slideId);
    }
});
