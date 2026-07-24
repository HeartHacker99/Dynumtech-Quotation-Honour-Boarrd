import { expect, test } from '@playwright/test';

const CASES = [
    { label: 'medal', id: 61, templateTypes: ['medal'] },
    { label: 'plaque', id: 64, templateTypes: ['plaque'] },
    { label: 'trophy', id: 67, templateTypes: ['trophy'] },
    { label: 'award', id: 69, templateTypes: ['award', 'corporate_award'] },
];

const evidenceDirectory = 'storage/browser-qa/non-honour-3d-rebuild';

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
    await page.waitForTimeout(800);
}

async function openNonHonourPreview(page, item) {
    await page.locator('#btnThreePreview').click();
    await page.waitForFunction(
        (templateTypes) =>
            templateTypes.includes(window.__nonHonour3DDebug?.templateType) &&
            window.__nonHonour3DDebug?.cameraType === 'orthographic',
        item.templateTypes,
        { timeout: 120_000 },
    );
    await page.waitForTimeout(350);
}

function expectNormalizedScene(debug) {
    expect(debug).toEqual(expect.objectContaining({
        templateType: expect.any(String),
        editorMode: expect.any(String),
        canvasWidth: expect.any(Number),
        canvasHeight: expect.any(Number),
        canvasAspectRatio: expect.any(Number),
        sceneWidth: expect.any(Number),
        sceneHeight: expect.any(Number),
        cameraType: 'orthographic',
        cameraBounds: expect.any(Object),
        sourceObjectCount: expect.any(Number),
        renderedObjectCount: expect.any(Number),
        skippedObjectCount: expect.any(Number),
        fallbackObjectCount: expect.any(Number),
        objects: expect.any(Array),
    }));
    expect(debug.sceneHeight).toBe(10);
    expect(debug.sceneWidth).toBeCloseTo(
        (debug.productBounds.width / debug.productBounds.height) * 10,
        8,
    );
    expect(debug.cameraType).toBe('orthographic');
    expect(debug.cameraBounds.right - debug.cameraBounds.left).toBeGreaterThanOrEqual(debug.sceneWidth);
    expect(debug.cameraBounds.top - debug.cameraBounds.bottom).toBeGreaterThanOrEqual(debug.sceneHeight);
    expect(debug.objects.length).toBe(debug.sourceObjectCount);

    for (const object of debug.objects) {
        expect(object.sceneX).toBeCloseTo((object.normalizedX - 0.5) * debug.sceneWidth, 8);
        expect(object.sceneY).toBeCloseTo((0.5 - object.normalizedY) * debug.sceneHeight, 8);
        if (!object.surfaceTarget) {
            expect(object.sceneZ).toBeCloseTo(object.layer * 0.01, 8);
        } else {
            expect(object.sceneZ).toBeGreaterThan(0);
        }
        expect(object.depth).toBeGreaterThanOrEqual(0);
        expect(object.depth).toBeLessThanOrEqual(0.08);
        expect(object.transformedWidth).toBeGreaterThan(0);
        expect(object.transformedHeight).toBeGreaterThan(0);
        expect(object.localSceneWidth).toBeGreaterThan(0);
        expect(object.localSceneHeight).toBeGreaterThan(0);
    }

    const rendered = debug.objects.filter((object) => object.render);
    expect(rendered.length).toBe(debug.renderedObjectCount);
    expect(debug.skippedObjectCount).toBe(debug.sourceObjectCount - debug.renderedObjectCount);
    expect(debug.objects.some((object) => object.skippedReason === 'logo-placeholder')).toBe(true);
    expect(debug.objects.some((object) => object.skippedReason === 'render-false')).toBe(true);

    for (const object of rendered.filter((entry) => ['textbox', 'i-text', 'text', 'image'].includes(entry.type))) {
        expect(object.textureWidth).toBeGreaterThan(0);
        expect(object.textureHeight).toBeGreaterThan(0);
        expect(object.textureWidth).toBeLessThanOrEqual(debug.canvasWidth * 3);
        expect(object.textureHeight).toBeLessThanOrEqual(debug.canvasHeight * 3);
    }
}

for (const item of CASES) {
    test(`${item.label} 3D preview uses normalized physical product geometry`, async ({ page }) => {
        const errors = [];
        page.on('console', (message) => {
            if (message.type() === 'error') errors.push(message.text());
        });
        page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));

        await loginAsAdmin(page);
        await page.goto(`/editor/templates/${item.id}/edit`, { waitUntil: 'domcontentloaded' });
        await waitForEditor(page);
        await page.screenshot({ path: `${evidenceDirectory}/${item.label}-2d.png`, fullPage: true });

        await openNonHonourPreview(page, item);
        const frontDebug = await page.evaluate(() => ({ ...window.__nonHonour3DDebug }));
        expectNormalizedScene(frontDebug);
        expect(await page.locator('canvas.h-full.w-full').count()).toBe(1);
        await page.screenshot({ path: `${evidenceDirectory}/${item.label}-3d-front.png`, fullPage: true });

        await page.getByRole('button', { name: 'Angle', exact: true }).click();
        await page.waitForTimeout(350);
        await page.screenshot({ path: `${evidenceDirectory}/${item.label}-3d-angle.png`, fullPage: true });

        await page.getByRole('button', { name: 'Reset', exact: true }).click();
        await page.waitForTimeout(250);
        const resetDebug = await page.evaluate(() => ({ ...window.__nonHonour3DDebug }));
        expect(resetDebug.cameraType).toBe('orthographic');
        expect(resetDebug.cameraBounds).toEqual(frontDebug.cameraBounds);

        await page.locator('[data-test="three-preview-close"]').click();
        await page.waitForTimeout(350);
        expect(await page.locator('canvas.h-full.w-full').count()).toBe(0);
        expect(errors).toEqual([]);
    });
}

test('non-Honour 3D rebuild cleans every renderer across ten open-close cycles', async ({ page }) => {
    const errors = [];
    page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
    });
    page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));

    await loginAsAdmin(page);
    await page.goto('/editor/templates/61/edit', { waitUntil: 'domcontentloaded' });
    await waitForEditor(page);

    for (let cycle = 0; cycle < 10; cycle += 1) {
        await openNonHonourPreview(page, CASES[0]);
        expect(await page.locator('canvas.h-full.w-full').count()).toBe(1);
        await page.locator('[data-test="three-preview-close"]').click();
        await page.waitForTimeout(220);
        expect(await page.locator('canvas.h-full.w-full').count()).toBe(0);
    }

    expect(errors).toEqual([]);
});
