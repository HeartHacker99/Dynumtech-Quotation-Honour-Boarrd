import { expect, test } from '@playwright/test';

const TEMPLATE_CASES = [
    {
        label: 'Template 39',
        url: 'http://127.0.0.1:8003/editor/templates/39/edit?description=Glass%20Effect%20Hill%20Top%20Honour%20Board%20%281200mm%20%C3%97%20600mm%29&name=Glass%20Effect%20Boards%20-%20Hill%20Top',
        nominal: { width: 1200, height: 600 },
    },
    {
        label: 'Template 38',
        url: 'http://127.0.0.1:8003/editor/templates/38/edit?description=Glass%20Effect%20Hill%20Top%20Honour%20Board%20%28600mm%20%C3%97%201200mm%29&name=Glass%20Effect%20Boards%20-%20Hill%20Top',
        nominal: { width: 600, height: 1200 },
    },
    {
        label: '1200 × 1200 Hill Top',
        url: 'http://127.0.0.1:8003/editor/templates/22/edit?description=Budget%20Hill%20Top%20Honour%20Board%20%281200mm%20%C3%97%201200mm%29&name=Budget%20Wooden%20Boards%20-%20Hill%20Top',
        nominal: { width: 1200, height: 1200 },
    },
];

const waitForEditor = async (page) => {
    await page.waitForFunction(
        () => Boolean(window.__creativeHonourEditorAiBridge?.getSnapshot),
        undefined,
        { timeout: 120_000 },
    );
    await page.locator('#canvas').waitFor({ state: 'visible', timeout: 120_000 });
    await page.waitForTimeout(6000);
};

const loginAsAdmin = async (page) => {
    await page.goto('http://127.0.0.1:8003/login', { waitUntil: 'domcontentloaded' });
    await page.locator('#email').fill('admin@dynumtech.com');
    await page.locator('#password').fill('admin123');
    await page.locator('[data-test="login-button"]').click();
    await page.waitForURL(/\/dashboard/, { timeout: 120_000 });
};

const clickBoard = async (page) => {
    const point = await page.evaluate(async () => {
        const snapshot = window.__creativeHonourEditorAiBridge?.getSessionSnapshot?.() || null;
        const objects = Array.isArray(snapshot?.canvasJson?.objects) ? snapshot.canvasJson.objects : [];
        const boardJson =
            objects.find(
                (object) =>
                    String(object?.editorRole || '') === 'board-background' ||
                    String(object?.name || '') === 'board-background-fill',
            ) || null;

        const canvas = document.getElementById('canvas');
        const box = canvas?.getBoundingClientRect();
        if (!canvas || !box || !boardJson || !window.fabric?.util?.enlivenObjects) {
            return null;
        }

        const [board] = await new Promise((resolve) => {
            window.fabric.util.enlivenObjects([boardJson], (enlivened) => resolve(enlivened));
        });

        if (!board || typeof board.getBoundingRect !== 'function') {
            return null;
        }

        const rect = board.getBoundingRect(true, true);
        const scaleX = box.width / Number(canvas.width || box.width || 1);
        const scaleY = box.height / Number(canvas.height || box.height || 1);
        const boardLeft = rect.left;
        const boardTop = rect.top;
        const boardRight = rect.left + rect.width;
        const boardBottom = rect.top + rect.height;

        const otherBounds = objects
            .filter((object) => object && object !== boardJson)
            .map((object) => {
                const scaleXValue = Number(object.scaleX || 1);
                const scaleYValue = Number(object.scaleY || 1);

                return {
                    left: Number(object.left || 0),
                    top: Number(object.top || 0),
                    right: Number(object.left || 0) + Number(object.width || 0) * scaleXValue,
                    bottom: Number(object.top || 0) + Number(object.height || 0) * scaleYValue,
                };
            });

        const candidateOffsets = [
            [24, 24],
            [24, -24],
            [-24, 24],
            [-24, -24],
            [24, 0],
            [-24, 0],
            [0, 24],
            [0, -24],
        ];

        const isInsideOtherObject = (x, y) =>
            otherBounds.some(
                (bound) =>
                    x >= bound.left &&
                    x <= bound.right &&
                    y >= bound.top &&
                    y <= bound.bottom,
            );

        let selectedPoint = null;

        for (const [offsetX, offsetY] of candidateOffsets) {
            const canvasX = offsetX >= 0 ? boardLeft + offsetX : boardRight + offsetX;
            const canvasY = offsetY >= 0 ? boardTop + offsetY : boardBottom + offsetY;

            if (
                canvasX > boardLeft &&
                canvasX < boardRight &&
                canvasY > boardTop &&
                canvasY < boardBottom &&
                !isInsideOtherObject(canvasX, canvasY)
            ) {
                selectedPoint = {
                    x: box.left + canvasX * scaleX,
                    y: box.top + canvasY * scaleY,
                };
                break;
            }
        }

        return selectedPoint || {
            x: box.left + (rect.left + rect.width / 2) * scaleX,
            y: box.top + (rect.top + rect.height / 2) * scaleY,
        };
    });

    expect(point).not.toBeNull();
    if (!point) return;

    await page.mouse.click(point.x, point.y);
};

const parseSize = (value) => {
    const match = String(value || '').match(/(\d+)\s*[x×]\s*(\d+)/i);

    return match
        ? {
            width: Number(match[1]),
            height: Number(match[2]),
        }
        : { width: null, height: null };
};

const getMetrics = async (page) => {
    const snapshot = await page.evaluate(() => window.__creativeHonourEditorAiBridge?.getSessionSnapshot?.() || null);
    const selected = await page.evaluate(() => window.__creativeHonourEditorAiBridge?.getSnapshot?.()?.selected_object || null);
    const inspector = await page.evaluate(() => ({
        width: String(document.getElementById('objW')?.value || ''),
        height: String(document.getElementById('objH')?.value || ''),
        dropdown: String(document.getElementById('boardSizeSelect')?.value || ''),
        dropdownLabel: String(document.getElementById('boardSizeSelect')?.selectedOptions?.[0]?.textContent || ''),
    }));

    const objects = Array.isArray(snapshot?.canvasJson?.objects) ? snapshot.canvasJson.objects : [];
    const selectedId = String(selected?.id || '');
    const selectedName = String(selected?.name || '');
    const selectedRole = String(selected?.editorRole || '');

    const boardObject =
        objects.find((object) => String(object?.id || '') === selectedId) ||
        objects.find((object) => String(object?.name || '') === selectedName) ||
        objects.find((object) => String(object?.editorRole || '') === selectedRole) ||
        objects.find(
            (object) =>
                String(object?.editorRole || '') === 'board-background' ||
                String(object?.name || '') === 'board-background-fill',
        ) ||
        null;

    const boardBounds = boardObject
        ? await page.evaluate(async (boardJson) => {
            const objects = await new Promise((resolve) => {
                window.fabric.util.enlivenObjects([boardJson], (enlivened) => resolve(enlivened));
            });
            const object = objects?.[0] || null;

            if (!object || typeof object.getBoundingRect !== 'function') {
                return null;
            }

            const rect = object.getBoundingRect(true, true);

            return {
                width: Number(rect.width),
                height: Number(rect.height),
            };
        }, boardObject)
        : null;

    return {
        activeObjectType: String(selected?.type || ''),
        objectId: String(selected?.id || ''),
        objectRole: String(selected?.editorRole || ''),
        rawWidth: Number(boardObject?.width || 0),
        rawHeight: Number(boardObject?.height || 0),
        scaleX: Number(boardObject?.scaleX || 1),
        scaleY: Number(boardObject?.scaleY || 1),
        scaledWidth: Number(selected?.width || 0),
        scaledHeight: Number(selected?.height || 0),
        rectWidth: Number(boardBounds?.width || 0),
        rectHeight: Number(boardBounds?.height || 0),
        inspectorWidth: Number(inspector.width || 0),
        inspectorHeight: Number(inspector.height || 0),
        dropdown: inspector.dropdown,
        dropdownLabel: inspector.dropdownLabel,
        nominalWidth: parseSize(inspector.dropdownLabel).width ?? parseSize(inspector.dropdown).width,
        nominalHeight: parseSize(inspector.dropdownLabel).height ?? parseSize(inspector.dropdown).height,
    };
};

const openAndMeasure = async (page, url) => {
    await loginAsAdmin(page);
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await waitForEditor(page);
    await clickBoard(page);
    await page.waitForTimeout(1500);
    return await getMetrics(page);
};

const saveTemplate = async (page) => {
    const responsePromise = page.waitForResponse(
        (response) =>
            response.request().method() === 'PUT' &&
            /\/editor\/templates\/\d+$/.test(response.url()),
        { timeout: 120_000 },
    );

    await page.evaluate(() => document.getElementById('btnPublish')?.click());
    await page.locator('#editorEntityName').waitFor({ state: 'visible', timeout: 120_000 });

    await page.locator('#editorEntityName').fill(await page.locator('#editorEntityName').inputValue());

    const descriptionField = page.locator('#editorEntityDescription');
    if (await descriptionField.count()) {
        await descriptionField.fill(await descriptionField.inputValue());
    }

    await page.locator('.swal2-confirm').click();
    await responsePromise;
    await page.waitForTimeout(1000);
};

const measureAfterReopen = async (page, url) => {
    await page.reload({ waitUntil: 'domcontentloaded' });
    await waitForEditor(page);
    await clickBoard(page);
    await page.waitForTimeout(1500);
    return await getMetrics(page);
};

const formatDimension = (value) => String(Math.round(value));

const formatResult = (metrics) =>
    `dropdown ${metrics.dropdownLabel || metrics.dropdown}, inspector ${formatDimension(metrics.inspectorWidth)} × ${formatDimension(metrics.inspectorHeight)}, Fabric bounds ${formatDimension(metrics.rectWidth)} × ${formatDimension(metrics.rectHeight)}`;

test.describe.configure({ timeout: 600_000 });

for (const item of TEMPLATE_CASES) {
    test(`${item.label} keeps the nominal physical board size`, async ({ page }) => {
        const beforeSave = await openAndMeasure(page, item.url);

        expect(beforeSave.dropdown).toBeTruthy();
        expect(beforeSave.activeObjectType).toBe('path');
        expect(beforeSave.objectRole).toBe('board-background');
        expect(beforeSave.inspectorWidth).toBe(item.nominal.width);
        expect(beforeSave.inspectorHeight).toBe(item.nominal.height);
        expect(beforeSave.rectWidth).toBe(item.nominal.width);
        expect(beforeSave.rectHeight).toBe(item.nominal.height);

        await saveTemplate(page);

        const afterReopen = await measureAfterReopen(page, item.url);

        expect(afterReopen.dropdown).toBeTruthy();
        expect(afterReopen.activeObjectType).toBe('path');
        expect(afterReopen.objectRole).toBe('board-background');
        expect(afterReopen.inspectorWidth).toBe(item.nominal.width);
        expect(afterReopen.inspectorHeight).toBe(item.nominal.height);
        expect(afterReopen.rectWidth).toBe(item.nominal.width);
        expect(afterReopen.rectHeight).toBe(item.nominal.height);

        test.info().annotations.push({
            type: 'before-save',
            description: `${item.label}: ${formatResult(beforeSave)}`,
        });
        test.info().annotations.push({
            type: 'after-reopen',
            description: `${item.label}: ${formatResult(afterReopen)}`,
        });
    });
}
