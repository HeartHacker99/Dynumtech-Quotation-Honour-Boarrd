import { expect, test } from '@playwright/test';
import {
    createCanonicalBoardShapePath,
    createCanonicalBoardShapePoints,
} from '../../resources/js/components/editor/boardShapeGeometry.js';

const editorPath = '/quote-editor';
const baseURL = process.env.PLAYWRIGHT_BASE_URL || 'http://127.0.0.1:8003';
const createBoardPrompt = 'Create a board';

test.describe.configure({ timeout: 600_000 });

const waitForAiPlanResponse = (page) =>
    page.waitForResponse(
        (response) =>
            response.url().includes('/editor/ai/plan') &&
            response.request().method() === 'POST',
        { timeout: 30_000 },
    );

const openEditor = async (page) => {
    await page.goto(`${baseURL}${editorPath}?e2e=${Date.now()}`, {
        waitUntil: 'domcontentloaded',
    });

    await page.waitForFunction(
        () => Boolean(window.__creativeHonourEditorAiBridge?.getSnapshot),
    );
};

const getSnapshot = (page) =>
    page.evaluate(() => window.__creativeHonourEditorAiBridge?.getSnapshot?.() || null);

const getSessionSnapshot = (page) =>
    page.evaluate(() => window.__creativeHonourEditorAiBridge?.getSessionSnapshot?.() || null);

const getBoardBackground = (snapshot) =>
    snapshot?.semantic_objects?.find(
        (item) =>
            item?.aiTarget === 'board-background' ||
            item?.name === 'board-background-fill' ||
            item?.editorRole === 'board-background' ||
            item?.semanticType === 'board-background',
    ) || null;

const getHistoryCard = (page, prompt) =>
    page.locator('article').filter({ hasText: prompt }).first();

const clickDomButton = (page, id) =>
    page.evaluate((buttonId) => {
        document.getElementById(buttonId)?.click();
    }, id);

const closeAiAssistant = async (page) => {
    const closeButton = page.getByRole('button', { name: 'Close' }).first();

    await expect(closeButton).toBeVisible();
    await closeButton.click();
};

const selectBoardBackgroundOnCanvas = async (page) => {
    const canvas = page.locator('#canvas');
    const canvasBox = await canvas.boundingBox();
    const snapshot = await getSessionSnapshot(page);
    const board = getBoardBackground(snapshot);

    expect(canvasBox, 'Expected the editor canvas to be available').not.toBeNull();
    expect(board, 'Expected a board background to be loaded').not.toBeNull();

    const attempts = [
        { x: 0.5, y: 0.5 },
        { x: 0.3, y: 0.3 },
        { x: 0.7, y: 0.3 },
        { x: 0.5, y: 0.7 },
        { x: 0.2, y: 0.2 },
    ];

    for (const attempt of attempts) {
        const clickX =
            canvasBox.x +
            (((Number(board.left || 0) + Number(board.width || 0) * attempt.x) / 1920) *
                canvasBox.width);
        const clickY =
            canvasBox.y +
            (((Number(board.top || 0) + Number(board.height || 0) * attempt.y) / 1080) *
                canvasBox.height);

        await page.mouse.click(clickX, clickY);
        const selected = await page
            .waitForFunction(
                () => {
                    const snapshot = window.__creativeHonourEditorAiBridge?.getSnapshot?.();

                    return snapshot?.selected_object?.editorRole === 'board-background';
                },
                { timeout: 1200 },
            )
            .then(() => true)
            .catch(() => false);

        if (selected) return;
    }

    await expect
        .poll(
            async () =>
                (await getSnapshot(page))?.selected_object?.editorRole || null,
            {
                timeout: 5_000,
            },
        )
        .toBe('board-background');
};

const sendPrompt = async (page, prompt) => {
    const responsePromise = waitForAiPlanResponse(page);

    await page.getByPlaceholder('Describe the board change you want...').fill(prompt);
    await page.getByRole('button', { name: 'Update board' }).click();

    const response = await responsePromise;
    expect(response.status()).toBe(200);

    return response;
};

const expectAppliedHistoryEntry = async (page, prompt) => {
    const card = getHistoryCard(page, prompt);
    await expect(card).toBeVisible();
    await expect(card.getByText('Applied', { exact: true })).toBeVisible();
    await expect(card.getByText('Failed', { exact: true })).toHaveCount(0);
};

const expectNoConsoleErrors = (errors) => {
    expect(errors, errors.join('\n')).toEqual([]);
};

const getCanvasObjects = (snapshot) =>
    Array.isArray(snapshot?.canvasJson?.objects) ? snapshot.canvasJson.objects : [];

const findCanvasObject = (snapshot, predicate) =>
    getCanvasObjects(snapshot).find((object) => predicate(object)) || null;

const normalizeNumber = (value, precision = 3) => Number(Number(value).toFixed(precision));

const normalizePath = (path) =>
    Array.isArray(path)
        ? path.map((segment) =>
            Array.isArray(segment)
                ? segment.map((item) => (typeof item === 'number' ? normalizeNumber(item) : item))
                : segment,
        )
        : path;

const normalizePathSignature = (path) => {
    if (!Array.isArray(path)) {
        return path;
    }

    const xValues = [];
    const yValues = [];

    for (const segment of path) {
        if (!Array.isArray(segment) || typeof segment[0] !== 'string') {
            continue;
        }

        const command = segment[0];

        if (command === 'M' || command === 'L' || command === 'T') {
            xValues.push(Number(segment[1] || 0));
            yValues.push(Number(segment[2] || 0));
            continue;
        }

        if (command === 'H') {
            xValues.push(Number(segment[1] || 0));
            continue;
        }

        if (command === 'V') {
            yValues.push(Number(segment[1] || 0));
            continue;
        }

        if (command === 'Q') {
            xValues.push(Number(segment[1] || 0));
            yValues.push(Number(segment[2] || 0));
            xValues.push(Number(segment[3] || 0));
            yValues.push(Number(segment[4] || 0));
            continue;
        }

        if (command === 'C') {
            xValues.push(Number(segment[1] || 0));
            yValues.push(Number(segment[2] || 0));
            xValues.push(Number(segment[3] || 0));
            yValues.push(Number(segment[4] || 0));
            xValues.push(Number(segment[5] || 0));
            yValues.push(Number(segment[6] || 0));
        }
    }

    const maxX = Math.max(...xValues, 1);
    const maxY = Math.max(...yValues, 1);

    return path.map((segment) => {
        if (!Array.isArray(segment) || typeof segment[0] !== 'string') {
            return segment;
        }

        const command = segment[0];

        if (command === 'M' || command === 'L' || command === 'T') {
            return [command, normalizeNumber(Number(segment[1] || 0) / maxX, 2), normalizeNumber(Number(segment[2] || 0) / maxY, 2)];
        }

        if (command === 'H') {
            return [command, normalizeNumber(Number(segment[1] || 0) / maxX, 2)];
        }

        if (command === 'V') {
            return [command, normalizeNumber(Number(segment[1] || 0) / maxY, 2)];
        }

        if (command === 'Q') {
            return [
                command,
                normalizeNumber(Number(segment[1] || 0) / maxX, 2),
                normalizeNumber(Number(segment[2] || 0) / maxY, 2),
                normalizeNumber(Number(segment[3] || 0) / maxX, 2),
                normalizeNumber(Number(segment[4] || 0) / maxY, 2),
            ];
        }

        if (command === 'C') {
            return [
                command,
                normalizeNumber(Number(segment[1] || 0) / maxX, 2),
                normalizeNumber(Number(segment[2] || 0) / maxY, 2),
                normalizeNumber(Number(segment[3] || 0) / maxX, 2),
                normalizeNumber(Number(segment[4] || 0) / maxY, 2),
                normalizeNumber(Number(segment[5] || 0) / maxX, 2),
                normalizeNumber(Number(segment[6] || 0) / maxY, 2),
            ];
        }

        return segment;
    });
};

const normalizePoints = (points) =>
    Array.isArray(points)
        ? points.map((point) => ({
            x: normalizeNumber(point.x, 0),
            y: normalizeNumber(point.y, 0),
        }))
        : points;

const expectObjectPathToMatchCanonical = async (page, object, styleKey) => {
    expect(object?.path, `Expected a path object for ${styleKey}`).toBeTruthy();

    const parsedPath = await page.evaluate(
        (path) => (
            typeof window.fabric?.Path?.parsePath === 'function'
                ? window.fabric.Path.parsePath(path)
                : new window.fabric.Path(path).path
        ),
        createCanonicalBoardShapePath(styleKey, object.width, object.height),
    );

    expect(normalizePathSignature(object.path)).toEqual(normalizePathSignature(parsedPath));
};

const expectObjectPointsToMatchCanonical = (object, styleKey) => {
    expect(Array.isArray(object?.points), `Expected a polygon object for ${styleKey}`).toBe(true);
    expect(normalizePoints(object.points)).toEqual(
        normalizePoints(createCanonicalBoardShapePoints(styleKey, object.width, object.height)),
    );
};

const waitForBackgroundObject = async (page) => {
    await page.waitForFunction(() => {
        const snapshot = window.__creativeHonourEditorAiBridge?.getSessionSnapshot?.();

        return Boolean(
            snapshot?.canvasJson?.objects?.some(
                (object) => object?.editorRole === 'board-background' || object?.name === 'editable-board-background',
            ),
        );
    });
};

test('creates a visible honour board from an empty canvas', async ({ page }) => {
    const errors = [];
    page.on('console', (msg) => {
        if (msg.type() === 'error') {
            errors.push(msg.text());
        }
    });
    page.on('pageerror', (error) => {
        errors.push(`PAGEERROR: ${error.message}`);
    });

    await openEditor(page);

    const before = await getSnapshot(page);
    expect(before?.object_index_summary?.total_objects ?? 0).toBe(0);

    await sendPrompt(page, createBoardPrompt);
    await page.waitForFunction(() => {
        const snapshot = window.__creativeHonourEditorAiBridge?.getSnapshot?.();

        return (snapshot?.object_index_summary?.total_objects ?? 0) > 0;
    });

    const after = await getSessionSnapshot(page);
    expect(after?.object_index_summary?.total_objects ?? 0).toBeGreaterThan(0);
    expect(after?.object_index_summary?.has_title).toBe(true);
    expect(after?.object_index_summary?.has_background).toBe(true);
    expect(after?.text_objects?.find((item) => item.target === 'title-main')?.text).toBeTruthy();
    await expectAppliedHistoryEntry(page, createBoardPrompt);
    await expect(page.getByText('AI could not confidently apply that request.', { exact: false })).toHaveCount(0);
    expectNoConsoleErrors(errors);
});

test('modifies an existing loaded design without replacing the board', async ({ page }) => {
    const errors = [];
    page.on('console', (msg) => {
        if (msg.type() === 'error') {
            errors.push(msg.text());
        }
    });
    page.on('pageerror', (error) => {
        errors.push(`PAGEERROR: ${error.message}`);
    });

    await page.goto(baseURL, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => {
        window.localStorage.removeItem('creativeHonourEditorHistory:v1');
        window.localStorage.removeItem('quoteEditorAiSessionSnapshot:v1');
    });
    await openEditor(page);
    await sendPrompt(page, createBoardPrompt);
    await page.waitForFunction(() => {
        const snapshot = window.__creativeHonourEditorAiBridge?.getSnapshot?.();

        return (snapshot?.object_index_summary?.total_objects ?? 0) > 0;
    });

    const before = await getSnapshot(page);
    const beforeCount = before?.object_index_summary?.total_objects ?? 0;

    await sendPrompt(page, 'Change the title to Sports Champions');
    await page.waitForFunction(() => {
        const snapshot = window.__creativeHonourEditorAiBridge?.getSnapshot?.();

        return snapshot?.text_objects?.some(
            (item) => item.target === 'title-main' && item.text === 'Sports Champions',
        );
    });

    const after = await getSessionSnapshot(page);
    expect(after?.text_objects?.find((item) => item.target === 'title-main')?.text).toBe('Sports Champions');
    expect(after?.object_index_summary?.total_objects ?? 0).toBe(beforeCount);
    await expectAppliedHistoryEntry(page, 'Change the title to Sports Champions');
    expectNoConsoleErrors(errors);
});

test('applies the exact add-title phrasing', async ({ page }) => {
    const errors = [];
    page.on('console', (msg) => {
        if (msg.type() === 'error') {
            errors.push(msg.text());
        }
    });
    page.on('pageerror', (error) => {
        errors.push(`PAGEERROR: ${error.message}`);
    });

    await openEditor(page);
    await sendPrompt(page, createBoardPrompt);
    await page.waitForFunction(() => {
        const snapshot = window.__creativeHonourEditorAiBridge?.getSnapshot?.();

        return (snapshot?.object_index_summary?.total_objects ?? 0) > 0;
    });

    await sendPrompt(page, 'Please add Championship Board to title of board');
    await page.waitForFunction(() => {
        const snapshot = window.__creativeHonourEditorAiBridge?.getSessionSnapshot?.();

        return snapshot?.canvasJson?.objects?.some(
            (object) => object?.name === 'title-main' && object?.text === 'Championship Board',
        );
    });

    const beforeReload = await getSessionSnapshot(page);
    expect(beforeReload?.canvasJson?.objects?.find((object) => object?.name === 'title-main')?.text).toBe('Championship Board');
    await expectAppliedHistoryEntry(page, 'Please add Championship Board to title of board');
    expectNoConsoleErrors(errors);
});

test('updates board style through AI prompts', async ({ page }) => {
    const errors = [];
    page.on('console', (msg) => {
        if (msg.type() === 'error') {
            errors.push(msg.text());
        }
    });
    page.on('pageerror', (error) => {
        errors.push(`PAGEERROR: ${error.message}`);
    });

    await openEditor(page);
    await sendPrompt(page, createBoardPrompt);
    await page.waitForFunction(() => {
        const snapshot = window.__creativeHonourEditorAiBridge?.getSnapshot?.();

        return (snapshot?.object_index_summary?.total_objects ?? 0) > 0;
    });

    await sendPrompt(page, 'Make this a gable top board');
    await page.waitForFunction(() => {
        const snapshot = window.__creativeHonourEditorAiBridge?.getSnapshot?.();

        return snapshot?.board_style_key === 'gable-top';
    });
    await waitForBackgroundObject(page);

    const summary = await getSnapshot(page);
    const after = await getSessionSnapshot(page);
    const gableBackground = findCanvasObject(
        after,
        (object) => object?.editorRole === 'board-background' || object?.name === 'editable-board-background',
    );
    await expectObjectPathToMatchCanonical(page, gableBackground, 'gable-top');
    expect(summary?.board_style_key).toBe('gable-top');
    expect(summary?.board_type_key).toBe('traditional-wooden');
    await expectAppliedHistoryEntry(page, 'Make this a gable top board');
    expectNoConsoleErrors(errors);
});

test('uses the client gable-top profile path for AI board profile changes', async ({ page }) => {
    const errors = [];
    page.on('console', (msg) => {
        if (msg.type() === 'error') {
            errors.push(msg.text());
        }
    });
    page.on('pageerror', (error) => {
        errors.push(`PAGEERROR: ${error.message}`);
    });

    await openEditor(page);
    await sendPrompt(page, createBoardPrompt);
    await page.waitForFunction(() => {
        const snapshot = window.__creativeHonourEditorAiBridge?.getSnapshot?.();

        return (snapshot?.object_index_summary?.total_objects ?? 0) > 0;
    });

    await sendPrompt(page, 'Make this a gable top board');
    await page.waitForFunction(() => {
        const snapshot = window.__creativeHonourEditorAiBridge?.getSnapshot?.();

        return snapshot?.board_style_key === 'gable-top';
    });
    await waitForBackgroundObject(page);

    const summary = await getSnapshot(page);
    const after = await getSessionSnapshot(page);
    const gableBackground = findCanvasObject(
        after,
        (object) => object?.editorRole === 'board-background' || object?.name === 'editable-board-background',
    );
    await expectObjectPathToMatchCanonical(page, gableBackground, 'gable-top');
    expect(summary?.board_style_key).toBe('gable-top');
    await expectAppliedHistoryEntry(page, 'Make this a gable top board');
    expectNoConsoleErrors(errors);
});

test('uses the client hill-top profile path for AI board profile changes', async ({ page }) => {
    const errors = [];
    page.on('console', (msg) => {
        if (msg.type() === 'error') {
            errors.push(msg.text());
        }
    });
    page.on('pageerror', (error) => {
        errors.push(`PAGEERROR: ${error.message}`);
    });

    await openEditor(page);
    await sendPrompt(page, createBoardPrompt);
    await page.waitForFunction(() => {
        const snapshot = window.__creativeHonourEditorAiBridge?.getSnapshot?.();

        return (snapshot?.object_index_summary?.total_objects ?? 0) > 0;
    });

    await sendPrompt(page, 'Make this a hill top board');
    await page.waitForFunction(() => {
        const snapshot = window.__creativeHonourEditorAiBridge?.getSnapshot?.();

        return snapshot?.board_style_key === 'hill-top';
    });
    await waitForBackgroundObject(page);

    const summary = await getSnapshot(page);
    const after = await getSessionSnapshot(page);
    const hillBackground = findCanvasObject(
        after,
        (object) => object?.editorRole === 'board-background' || object?.name === 'editable-board-background',
    );
    await expectObjectPathToMatchCanonical(page, hillBackground, 'hill-top');
    expect(summary?.board_style_key).toBe('hill-top');
    await expectAppliedHistoryEntry(page, 'Make this a hill top board');
    expectNoConsoleErrors(errors);
});

test('shares the canonical gable geometry across Add Shapes, modular presets, and AI', async ({ page }) => {
    const errors = [];
    page.on('console', (msg) => {
        if (msg.type() === 'error') {
            errors.push(msg.text());
        }
    });
    page.on('pageerror', (error) => {
        errors.push(`PAGEERROR: ${error.message}`);
    });

    await openEditor(page);
    await sendPrompt(page, createBoardPrompt);
    await page.waitForFunction(() => {
        const snapshot = window.__creativeHonourEditorAiBridge?.getSnapshot?.();

        return (snapshot?.object_index_summary?.total_objects ?? 0) > 0;
    });
    await closeAiAssistant(page);
    await page.getByRole('button', { name: 'Shape', exact: true }).click();

    await page.locator('#addGablePanel').click();
    await page.waitForFunction(() => {
        const snapshot = window.__creativeHonourEditorAiBridge?.getSessionSnapshot?.();

        return Boolean(snapshot?.canvasJson?.objects?.find((object) => object?.name === 'user-shape-gable-panel'));
    });

    let snapshot = await getSessionSnapshot(page);
    let gablePanel = findCanvasObject(snapshot, (object) => object?.name === 'user-shape-gable-panel');
    await expectObjectPathToMatchCanonical(page, gablePanel, 'gable-top');

    await clickDomButton(page, 'addRect');
    await page.waitForFunction(() => {
        const snapshot = window.__creativeHonourEditorAiBridge?.getSnapshot?.();

        return snapshot?.selected_object?.name === 'user-shape-rect';
    });
    await clickDomButton(page, 'modularConvertSelected');
    await page.waitForFunction(() => {
        const snapshot = window.__creativeHonourEditorAiBridge?.getSessionSnapshot?.();

        return Boolean(snapshot?.canvasJson?.objects?.some((object) => object?.name === 'user-shape-modular'));
    });

    await clickDomButton(page, 'modularPresetGable');
    await page.waitForFunction((expectedCount) => {
        const snapshot = window.__creativeHonourEditorAiBridge?.getSessionSnapshot?.();
        const modular = snapshot?.canvasJson?.objects?.find((object) => object?.name === 'user-shape-modular');

        return Array.isArray(modular?.points) && modular.points.length > 0;
    });

    snapshot = await getSessionSnapshot(page);
    let modularShape = findCanvasObject(snapshot, (object) => object?.name === 'user-shape-modular');
    expectObjectPointsToMatchCanonical(modularShape, 'gable-top');

    await clickDomButton(page, 'modularPresetHill');
    await page.waitForFunction(() => {
        const snapshot = window.__creativeHonourEditorAiBridge?.getSessionSnapshot?.();
        const modular = snapshot?.canvasJson?.objects?.find((object) => object?.name === 'user-shape-modular');

        return Array.isArray(modular?.points) && modular.points.length > 0;
    });

    snapshot = await getSessionSnapshot(page);
    modularShape = findCanvasObject(snapshot, (object) => object?.name === 'user-shape-modular');
    expectObjectPointsToMatchCanonical(modularShape, 'hill-top');

    expectNoConsoleErrors(errors);
});

test('keeps the glass board state intact when converting the board background to a modular rectangle', async ({ page }) => {
    const errors = [];
    page.on('console', (msg) => {
        if (msg.type() === 'error') {
            errors.push(msg.text());
        }
    });
    page.on('pageerror', (error) => {
        errors.push(`PAGEERROR: ${error.message}`);
    });

    await openEditor(page);
    await sendPrompt(page, createBoardPrompt);
    await page.waitForFunction(() => {
        const snapshot = window.__creativeHonourEditorAiBridge?.getSnapshot?.();

        return (snapshot?.object_index_summary?.total_objects ?? 0) > 0;
    });
    await expectAppliedHistoryEntry(page, createBoardPrompt);

    await closeAiAssistant(page);
    await selectBoardBackgroundOnCanvas(page);

    const before = await getSessionSnapshot(page);
    const beforeBoard = getBoardBackground(before);
    const beforeTextObjects = (before?.text_objects || []).map((item) => ({
        target: item?.target,
        text: item?.text,
    }));
    const beforeObjectSummary = JSON.parse(JSON.stringify(before?.object_index_summary || null));
    const beforeFixings = getCanvasObjects(before).filter((object) => String(object?.name || '').includes('glass-fixing-'));
    const beforeObjectCount = before?.object_index_summary?.total_objects ?? 0;

    expect(before?.selected_object?.name).toBe('editable-board-background');
    expect(before?.selected_object?.editorRole).toBe('board-background');
    expect(beforeBoard).not.toBeNull();
    const beforeBoardState = {
        boardTypeKey: before?.board_type_key,
        finishKey: before?.finish_key,
        sizeKey: before?.size_key,
        fillMode: beforeBoard?.editorFillMode,
        patternPreset: beforeBoard?.editorPatternPreset,
        gradientType: beforeBoard?.editorGradientType,
        gradientAngle: beforeBoard?.editorGradientAngle,
        gradientStops: beforeBoard?.editorGradientStops,
        solidColor: beforeBoard?.editorSolidColor,
        solidOpacity: beforeBoard?.editorSolidOpacity,
    };

    await page.getByRole('button', { name: 'Shapes' }).click();
    await expect(page.locator('#modularConvertSelected')).toBeVisible();
    await clickDomButton(page, 'modularConvertSelected');
    await page.waitForFunction(() => {
        const snapshot = window.__creativeHonourEditorAiBridge?.getSessionSnapshot?.();

        return snapshot?.selected_object?.name === 'editable-board-background' &&
            snapshot?.selected_object?.type === 'polygon';
    });

    await expect(page.locator('#modularPresetRectangle')).toBeVisible();
    await clickDomButton(page, 'modularPresetRectangle');
    await page.waitForFunction(() => {
        const snapshot = window.__creativeHonourEditorAiBridge?.getSessionSnapshot?.();
        const modular = snapshot?.canvasJson?.objects?.find(
            (object) => object?.name === 'editable-board-background' && object?.type === 'polygon',
        );

        return Array.isArray(modular?.points) && modular.points.length === 4;
    });

    const after = await getSessionSnapshot(page);
    const afterBoard = getBoardBackground(after);
    const afterFixings = getCanvasObjects(after).filter((object) => String(object?.name || '').includes('glass-fixing-'));
    const modularShape = findCanvasObject(
        after,
        (object) => object?.name === 'editable-board-background' && object?.type === 'polygon',
    );

    expect(after?.object_index_summary?.total_objects ?? 0).toBe(beforeObjectCount);
    expect(after?.board_type_key).toBe(beforeBoardState.boardTypeKey);
    expect(after?.finish_key).toBe(beforeBoardState.finishKey);
    expect(after?.board_style_key).toBe(before?.board_style_key);
    expect(after?.size_key).toBe(beforeBoardState.sizeKey);
    expect((after?.text_objects || []).map((item) => ({
        target: item?.target,
        text: item?.text,
    }))).toEqual(beforeTextObjects);
    expect(after?.object_index_summary).toEqual(beforeObjectSummary);
    expect(afterFixings.length).toBe(beforeFixings.length);

    expect(afterBoard?.editorFillMode).toBe(beforeBoardState.fillMode);
    expect(afterBoard?.editorPatternPreset).toBe(beforeBoardState.patternPreset);
    expect(afterBoard?.editorGradientType).toBe(beforeBoardState.gradientType);
    expect(afterBoard?.editorGradientAngle).toBe(beforeBoardState.gradientAngle);
    expect(afterBoard?.editorGradientStops).toEqual(beforeBoardState.gradientStops);
    expect(afterBoard?.editorSolidColor).toBe(beforeBoardState.solidColor);
    expect(afterBoard?.editorSolidOpacity).toBe(beforeBoardState.solidOpacity);

    expect(modularShape).not.toBeNull();
    expect(modularShape?.name).toBe('editable-board-background');
    expect(modularShape?.editorRole).toBe('board-background');
    expect(modularShape?.aiTarget).toBe('board-background');
    expectObjectPointsToMatchCanonical(modularShape, 'straight-top');

    expectNoConsoleErrors(errors);
});

test('switches light oak prompts into pattern fill mode', async ({ page }) => {
    const errors = [];
    page.on('console', (msg) => {
        if (msg.type() === 'error') {
            errors.push(msg.text());
        }
    });
    page.on('pageerror', (error) => {
        errors.push(`PAGEERROR: ${error.message}`);
    });

    await openEditor(page);
    await sendPrompt(page, createBoardPrompt);
    await page.waitForFunction(() => {
        const snapshot = window.__creativeHonourEditorAiBridge?.getSnapshot?.();

        return (snapshot?.object_index_summary?.total_objects ?? 0) > 0;
    });

    await sendPrompt(page, 'Change background to light oak');
    await expect.poll(async () => {
        const snapshot = await getSnapshot(page);
        const background = getBoardBackground(snapshot);

        return background?.editorFillMode === 'pattern' && background?.editorPatternPreset === 'light-oak';
    }, { timeout: 180_000 }).toBe(true);

    let after = await getSnapshot(page);
    let background = getBoardBackground(after);
    expect(after?.finish_key).toBe('light-oak');
    expect(background?.editorFillMode).toBe('pattern');
    expect(background?.editorPatternPreset).toBe('light-oak');

    await expectAppliedHistoryEntry(page, 'Change background to light oak');
    expectNoConsoleErrors(errors);
});

test('switches dark oak prompts into pattern fill mode', async ({ page }) => {
    const errors = [];
    page.on('console', (msg) => {
        if (msg.type() === 'error') {
            errors.push(msg.text());
        }
    });
    page.on('pageerror', (error) => {
        errors.push(`PAGEERROR: ${error.message}`);
    });

    await openEditor(page);
    await sendPrompt(page, createBoardPrompt);
    await page.waitForFunction(() => {
        const snapshot = window.__creativeHonourEditorAiBridge?.getSnapshot?.();

        return (snapshot?.object_index_summary?.total_objects ?? 0) > 0;
    });

    await sendPrompt(page, 'Change background to dark oak');
    await expect.poll(async () => {
        const snapshot = await getSnapshot(page);
        const background = getBoardBackground(snapshot);

        return background?.editorFillMode === 'pattern' && background?.editorPatternPreset === 'dark-oak';
    }, { timeout: 180_000 }).toBe(true);

    const after = await getSnapshot(page);
    const background = getBoardBackground(after);
    expect(after?.finish_key).toBe('dark-oak');
    expect(background?.editorFillMode).toBe('pattern');
    expect(background?.editorPatternPreset).toBe('dark-oak');
    await expectAppliedHistoryEntry(page, 'Change background to dark oak');
    expectNoConsoleErrors(errors);
});

test('switches gradient and solid background prompts into the real fill modes', async ({ page }) => {
    const errors = [];
    page.on('console', (msg) => {
        if (msg.type() === 'error') {
            errors.push(msg.text());
        }
    });
    page.on('pageerror', (error) => {
        errors.push(`PAGEERROR: ${error.message}`);
    });

    await openEditor(page);
    await sendPrompt(page, createBoardPrompt);
    await page.waitForFunction(() => {
        const snapshot = window.__creativeHonourEditorAiBridge?.getSnapshot?.();

        return (snapshot?.object_index_summary?.total_objects ?? 0) > 0;
    });

    await sendPrompt(page, 'Make the background a blue gradient');
    await expect.poll(async () => {
        const snapshot = await getSnapshot(page);
        const background = getBoardBackground(snapshot);

        return background?.editorFillMode === 'gradient' &&
            Array.isArray(background?.editorGradientStops) &&
            background.editorGradientStops.length > 0;
    }, { timeout: 60_000 }).toBe(true);

    let after = await getSnapshot(page);
    let background = getBoardBackground(after);
    expect(background?.editorFillMode).toBe('gradient');
    expect(background?.editorGradientType).toBe('linear');
    expect(background?.editorGradientStops?.length ?? 0).toBeGreaterThan(0);

    await sendPrompt(page, 'Change background to a solid cream color');
    await expect.poll(async () => {
        const snapshot = await getSnapshot(page);
        const background = getBoardBackground(snapshot);

        return background?.editorFillMode === 'solid' && background?.editorSolidColor === '#F5E6C8';
    }, { timeout: 60_000 }).toBe(true);

    after = await getSnapshot(page);
    background = getBoardBackground(after);
    expect(background?.editorFillMode).toBe('solid');
    expect(background?.editorSolidColor).toBe('#F5E6C8');
    await expectAppliedHistoryEntry(page, 'Change background to a solid cream color');
    expectNoConsoleErrors(errors);
});

test('preserves the design when asked to keep the layout and update text', async ({ page }) => {
    const errors = [];
    page.on('console', (msg) => {
        if (msg.type() === 'error') {
            errors.push(msg.text());
        }
    });
    page.on('pageerror', (error) => {
        errors.push(`PAGEERROR: ${error.message}`);
    });

    await openEditor(page);
    await sendPrompt(page, createBoardPrompt);
    await page.waitForFunction(() => {
        const snapshot = window.__creativeHonourEditorAiBridge?.getSnapshot?.();

        return (snapshot?.object_index_summary?.total_objects ?? 0) > 0;
    });

    const before = await getSnapshot(page);
    const beforeCount = before?.object_index_summary?.total_objects ?? 0;

    await sendPrompt(page, 'Keep this design but change the title to Academic Excellence');
    await page.waitForFunction(() => {
        const snapshot = window.__creativeHonourEditorAiBridge?.getSnapshot?.();

        return snapshot?.text_objects?.some(
            (item) => item.target === 'title-main' && item.text === 'Academic Excellence',
        );
    });

    const after = await getSnapshot(page);
    expect(after?.text_objects?.find((item) => item.target === 'title-main')?.text).toBe('Academic Excellence');
    expect(after?.object_index_summary?.total_objects ?? 0).toBe(beforeCount);
    await expectAppliedHistoryEntry(page, 'Keep this design but change the title to Academic Excellence');
    expectNoConsoleErrors(errors);
});

test('supports undo and redo after an AI change', async ({ page }) => {
    const errors = [];
    page.on('console', (msg) => {
        if (msg.type() === 'error') {
            errors.push(msg.text());
        }
    });
    page.on('pageerror', (error) => {
        errors.push(`PAGEERROR: ${error.message}`);
    });

    await openEditor(page);
    await sendPrompt(page, createBoardPrompt);
    await page.waitForFunction(() => {
        const snapshot = window.__creativeHonourEditorAiBridge?.getSnapshot?.();

        return (snapshot?.object_index_summary?.total_objects ?? 0) > 0;
    });

    const before = await getSnapshot(page);
    const beforeTextByTarget = new Map(
        (before?.text_objects || []).map((item) => [item.target, item.text]),
    );

    const updatedTitle = 'Sports Champions Zeta';

    await sendPrompt(page, `Change the title to ${updatedTitle}`);
    await page.waitForFunction((expectedTitle) => {
        const snapshot = window.__creativeHonourEditorAiBridge?.getSnapshot?.();

        return snapshot?.text_objects?.some(
            (item) => item.text === expectedTitle,
        );
    }, updatedTitle);
    const afterChange = await getSnapshot(page);
    const changedTextObject = (afterChange?.text_objects || []).find(
        (item) => item.text === updatedTitle,
    );
    expect(changedTextObject?.target).toBeTruthy();
    const changedTarget = changedTextObject.target;
    const beforeChangedText = beforeTextByTarget.get(changedTarget);
    const afterChangedText = changedTextObject.text;
    await expectAppliedHistoryEntry(page, `Change the title to ${updatedTitle}`);

    await page.locator('#btnUndo').evaluate((button) => button.click());
    await page.waitForTimeout(500);
    await page.waitForFunction(
        ([target, expectedText]) => {
            const snapshot = window.__creativeHonourEditorAiBridge?.getSnapshot?.();
            const currentText = snapshot?.text_objects?.find((item) => item.target === target)?.text;

            return currentText === expectedText;
        },
        [changedTarget, beforeChangedText],
    );

    await page.locator('#btnRedo').evaluate((button) => button.click());
    await page.waitForTimeout(500);
    await page.waitForFunction(
        ([target, expectedText]) => {
            const snapshot = window.__creativeHonourEditorAiBridge?.getSnapshot?.();
            const currentText = snapshot?.text_objects?.find((item) => item.target === target)?.text;

            return currentText === expectedText;
        },
        [changedTarget, afterChangedText],
    );

    const afterRedo = await getSnapshot(page);
    expect(afterRedo?.text_objects?.find((item) => item.target === changedTarget)?.text).toBe(updatedTitle);
    expectNoConsoleErrors(errors);
});

test('asks for clarification when the prompt is ambiguous and nothing is selected', async ({ page }) => {
    const errors = [];
    page.on('console', (msg) => {
        if (msg.type() === 'error') {
            errors.push(msg.text());
        }
    });
    page.on('pageerror', (error) => {
        errors.push(`PAGEERROR: ${error.message}`);
    });

    await openEditor(page);

    await page.route('**/editor/ai/plan', async (route) => {
        await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
                ok: true,
                code: null,
                message: 'I need one detail before changing the board.',
                data: {
                    contract_version: 2,
                    response_type: 'needs_clarification',
                    mode: 'needs_clarification',
                    summary: 'I need one detail before changing the board.',
                    rejected_reason: null,
                    requires_confirmation: false,
                    risk_level: 'low',
                    confidence: 0.1,
                    message: 'I need one detail before changing the board.',
                    clarifying_questions: ['What exactly should be removed?'],
                    target_selectors: [],
                    resolved_targets: [],
                    board_spec: null,
                    patch: [],
                    actions: [],
                    warnings: [],
                    diagnostics: {
                        mocked: true,
                    },
                },
            }),
        });
    });

    const before = await getSnapshot(page);
    await sendPrompt(page, 'Delete that');
    await page.waitForFunction(() => document.body.innerText.includes('Needs clarification'));

    const after = await getSnapshot(page);
    expect(after?.object_index_summary?.total_objects ?? 0).toBe(before?.object_index_summary?.total_objects ?? 0);
    await expect(getHistoryCard(page, 'Delete that').getByText('Needs clarification', { exact: false })).toBeVisible();
    await expect(page.getByText('Applied board changes', { exact: false })).toHaveCount(0);
    expectNoConsoleErrors(errors);
});

test('hydrates divider line pricing from an existing template before any AI edits', async ({ page }) => {
    const errors = [];
    page.on('console', (msg) => {
        if (msg.type() === 'error') {
            errors.push(msg.text());
        }
    });
    page.on('pageerror', (error) => {
        errors.push(`PAGEERROR: ${error.message}`);
    });

    await openEditor(page);
    await page.locator('#addTemplate').click();

    await expect(page.locator('[data-extra-toggle="dividingLine"]')).toBeChecked();
    await expect(page.locator('[data-extra-toggle="dividingLine"]')).toBeDisabled();
    await expect.poll(
        async () => Number(await page.locator('[data-extra-qty="dividingLine"]').inputValue()),
        { timeout: 15_000 },
    ).toBeGreaterThan(0);
    expectNoConsoleErrors(errors);
});
