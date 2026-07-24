import { expect, test } from '@playwright/test';

const CASES = [
    { label: 'medal', id: 61, templateTypes: ['medal'] },
    { label: 'plaque', id: 64, templateTypes: ['plaque'] },
    { label: 'trophy', id: 67, templateTypes: ['trophy'] },
    { label: 'award', id: 69, templateTypes: ['award', 'corporate_award'] },
];

const evidenceDirectory = 'storage/browser-qa/non-honour-product-geometry';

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
    await page.waitForTimeout(900);
}

async function openProductPreview(page, item) {
    await page.locator('#btnThreePreview').click();
    await page.waitForFunction(
        (templateTypes) =>
            templateTypes.includes(window.__nonHonour3DDebug?.templateType) &&
            window.__nonHonour3DDebug?.cameraType === 'orthographic' &&
            window.__nonHonour3DDebug?.fullArtboardMeshUsed === false,
        item.templateTypes,
        { timeout: 120_000 },
    );
    await page.waitForTimeout(400);
}

function expectProductGeometry(debug, item) {
    expect(debug).toEqual(expect.objectContaining({
        templateType: expect.any(String),
        editorMode: expect.any(String),
        canvasWidth: expect.any(Number),
        canvasHeight: expect.any(Number),
        productBounds: expect.objectContaining({
            left: expect.any(Number),
            top: expect.any(Number),
            width: expect.any(Number),
            height: expect.any(Number),
        }),
        physicalObjectCount: expect.any(Number),
        presentationObjectCount: expect.any(Number),
        skippedObjectCount: expect.any(Number),
        renderedMeshCount: expect.any(Number),
        decalCount: expect.any(Number),
        objects: expect.any(Array),
    }));
    expect(item.templateTypes).toContain(debug.templateType);
    expect(debug.cameraType).toBe('orthographic');
    expect(debug.sceneHeight).toBe(10);
    expect(debug.productBounds.width).toBeGreaterThan(0);
    expect(debug.productBounds.height).toBeGreaterThan(0);
    expect(debug.productBounds.left).toBeGreaterThanOrEqual(0);
    expect(debug.productBounds.top).toBeGreaterThanOrEqual(0);
    expect(debug.productBounds.left + debug.productBounds.width).toBeLessThanOrEqual(debug.canvasWidth + 1);
    expect(debug.productBounds.top + debug.productBounds.height).toBeLessThanOrEqual(debug.canvasHeight + 1);
    expect(debug.sceneWidth).toBeCloseTo(
        (debug.productBounds.width / debug.productBounds.height) * 10,
        8,
    );
    expect(debug.fullCanvasTextureUsed).toBe(false);
    expect(debug.fullArtboardMeshUsed).toBe(false);
    expect(debug.physicalObjectCount).toBeGreaterThan(0);
    expect(debug.renderedMeshCount).toBeGreaterThan(0);
    expect(debug.objects.length).toBeGreaterThanOrEqual(debug.physicalObjectCount);

    for (const object of debug.objects) {
        expect(object).toEqual(expect.objectContaining({
            name: expect.any(String),
            type: expect.any(String),
            role: expect.any(String),
            geometryMode: expect.any(String),
            material: expect.any(String),
            depth: expect.any(Number),
            layer: expect.any(Number),
            transformedBounds: expect.any(Object),
            sceneBounds: expect.any(Object),
        }));
        expect(object.depth).toBeGreaterThanOrEqual(0);
        expect(object.depth).toBeLessThanOrEqual(0.08);
        expect(object.transformedBounds.width).toBeGreaterThan(0);
        expect(object.transformedBounds.height).toBeGreaterThan(0);
        expect(object.productNormalizedBounds.width).toBeGreaterThan(0);
        expect(object.productNormalizedBounds.height).toBeGreaterThan(0);
        expect(object.sceneX).toBeCloseTo(
            (object.normalizedX - 0.5) * debug.sceneWidth,
            7,
        );
        expect(object.sceneY).toBeCloseTo(
            (0.5 - object.normalizedY) * debug.sceneHeight,
            7,
        );
    }

    expect(debug.objects.some((object) => object.skippedReason === 'logo-placeholder')).toBe(true);
    expect(debug.objects.some((object) => object.skippedReason === 'presentation-outside-product')).toBe(
        item.label !== 'plaque',
    );
}

for (const item of CASES) {
    test(`${item.label} preview uses physical product geometry and isolated decals`, async ({ page }) => {
        const errors = [];
        page.on('console', (message) => {
            if (message.type() === 'error') errors.push(message.text());
        });
        page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));

        await loginAsAdmin(page);
        await page.goto(`/editor/templates/${item.id}/edit`, { waitUntil: 'domcontentloaded' });
        await waitForEditor(page);
        await page.screenshot({ path: `${evidenceDirectory}/${item.label}-2d.png`, fullPage: true });

        await openProductPreview(page, item);
        const frontDebug = await page.evaluate(() => ({ ...window.__nonHonour3DDebug }));
        expectProductGeometry(frontDebug, item);
        await expect(page.locator('h2')).toHaveText(`3D ${item.label === 'award' ? 'Award' : item.label[0].toUpperCase() + item.label.slice(1)} Preview`);
        await page.screenshot({ path: `${evidenceDirectory}/${item.label}-3d-front.png`, fullPage: true });

        await page.getByRole('button', { name: 'Angle', exact: true }).click();
        await page.waitForTimeout(400);
        await page.screenshot({ path: `${evidenceDirectory}/${item.label}-3d-angle.png`, fullPage: true });

        await page.getByRole('button', { name: 'Reset', exact: true }).click();
        await page.waitForTimeout(250);
        const resetDebug = await page.evaluate(() => ({ ...window.__nonHonour3DDebug }));
        expect(resetDebug.cameraType).toBe('orthographic');

        await page.locator('[data-test="three-preview-close"]').click();
        await page.waitForTimeout(350);
        expect(await page.locator('canvas.h-full.w-full').count()).toBe(0);
        expect(errors).toEqual([]);
    });
}

test('medal edits remain reflected when the physical product preview is reopened', async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto('/editor/templates/61/edit', { waitUntil: 'domcontentloaded' });
    await waitForEditor(page);

    await openProductPreview(page, CASES[0]);
    const before = await page.evaluate(() =>
        window.__nonHonour3DDebug?.objects?.find((object) => object.name === 'medal_body'),
    );
    expect(before).toBeTruthy();
    await page.locator('[data-test="three-preview-close"]').click();

    const changed = await page.evaluate(async () => {
        const snapshot = window.__creativeHonourEditorAiBridge?.getSessionSnapshot?.() || {};
        const object = (snapshot.canvasJson?.objects || []).find((entry) => entry.name === 'medal_body');
        if (!object) return false;

        const result = await window.__creativeHonourEditorAiBridge?.applyPatch?.([
            {
                op: 'set_props',
                target: 'medal_body',
                props: {
                    left: Number(object.left || 0) + 72,
                    top: Number(object.top || 0) + 32,
                },
            },
        ]);

        return Boolean(result?.ok && result?.appliedCount);
    });
    expect(changed).toBe(true);
    await page.waitForTimeout(500);
    await page.waitForTimeout(500);

    await openProductPreview(page, CASES[0]);
    const after = await page.evaluate(() =>
        window.__nonHonour3DDebug?.objects?.find((object) => object.name === 'medal_body'),
    );
    expect(after).toBeTruthy();
    expect(after.transformedCenterX).not.toBe(before.transformedCenterX);
    expect(after.transformedCenterY).not.toBe(before.transformedCenterY);
});
