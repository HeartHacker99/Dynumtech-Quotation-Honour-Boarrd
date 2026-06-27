import { expect, test } from '@playwright/test';

const waitForBridge = (page) =>
    page.waitForFunction(
        () => Boolean(window.__creativeHonourEditorAiBridge?.replaceCanvasJson),
        undefined,
        { timeout: 120_000 },
    );

const openEditor = async (page) => {
    await page.goto('/quote-editor?e2e=' + Date.now(), {
        waitUntil: 'domcontentloaded',
    });

    await waitForBridge(page);
    await page.locator('#canvas').waitFor({ state: 'visible', timeout: 120_000 });
};

const replaceCanvasJson = async (page, objects) => {
    await page.evaluate(
        async ({ objects: nextObjects }) => {
            const snapshot = window.__creativeHonourEditorAiBridge.getSessionSnapshot?.() || {};
            const canvasJson = {
                ...(snapshot.canvasJson || {}),
                version: '5.3.0',
                objects: nextObjects,
                backgroundColor: '#ffffff',
            };

            await window.__creativeHonourEditorAiBridge.replaceCanvasJson(canvasJson);
        },
        {
            objects,
        },
    );

    await page.waitForFunction(
        (expectedCount) => {
            const snapshot = window.__creativeHonourEditorAiBridge?.getSessionSnapshot?.();

            return Array.isArray(snapshot?.canvasJson?.objects) && snapshot.canvasJson.objects.length === expectedCount;
        },
        objects.length,
        { timeout: 120_000 },
    );
};

test('align left keeps the vertical axis fixed', async ({ page }) => {
    await openEditor(page);

    const objects = [
        {
            type: 'rect',
            name: 'board-background-fill',
            editorRole: 'board-background',
            aiTarget: 'board-background',
            left: 100,
            top: 100,
            width: 1400,
            height: 900,
            fill: '#ffffff',
            stroke: 'rgba(0,0,0,0)',
            strokeWidth: 0,
            originX: 'left',
            originY: 'top',
            scaleX: 1,
            scaleY: 1,
            angle: 0,
            opacity: 1,
            selectable: false,
            evented: false,
        },
        {
            type: 'rect',
            name: 'align-test-left',
            left: 520,
            top: 300,
            width: 140,
            height: 80,
            fill: '#f97316',
            stroke: '#111827',
            strokeWidth: 2,
            originX: 'left',
            originY: 'top',
            scaleX: 1,
            scaleY: 1,
            angle: 0,
            opacity: 1,
            selectable: true,
            evented: true,
        },
    ];

    await replaceCanvasJson(page, objects);

    const canvasBox = await page.locator('#canvas').boundingBox();
    expect(canvasBox).not.toBeNull();
    const target = {
        x: 607,
        y: 309,
    };
    await page.mouse.click(target.x, target.y);

    await page.waitForFunction(
        (expectedName) =>
            window.__creativeHonourEditorAiBridge?.getSnapshot?.()?.selected_object?.name === expectedName,
        'align-test-left',
        { timeout: 120_000 },
    );

    const beforeAlign = await page.evaluate(() => window.__creativeHonourEditorAiBridge.getSnapshot().selected_object);

    await page.keyboard.down('Shift');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.up('Shift');
    await page.keyboard.down('Shift');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.up('Shift');

    await page.waitForFunction(
        (previousLeft) =>
            window.__creativeHonourEditorAiBridge?.getSnapshot?.()?.selected_object?.left > previousLeft,
        beforeAlign.left,
        { timeout: 120_000 },
    );

    const nudged = await page.evaluate(() => window.__creativeHonourEditorAiBridge.getSnapshot().selected_object);

    await page.evaluate(() => document.getElementById('alignLeft')?.click());

    const after = await page.evaluate(() =>
        window.__creativeHonourEditorAiBridge.getSessionSnapshot().canvasJson.objects.map((object) => ({
            name: object.name,
            left: object.left,
            top: object.top,
        })),
    );

    const afterLeft = after.find((object) => object.name === 'align-test-left');
    expect(afterLeft?.left).not.toBe(nudged?.left);
    expect(afterLeft?.top).toBe(nudged?.top);
});
