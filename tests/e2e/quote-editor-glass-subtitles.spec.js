import { expect, test } from '@playwright/test';

const SUBTITLES = [
    'Sub Title A',
    'Sub Title B',
    'Sub Title C',
    'Sub Title D',
    'Sub Title E',
];

const RECOLOUR = 'rgba(194, 24, 91, 1)';
const LEGACY_BASELINE_WARNING =
    "The provided value 'alphabetical' is not a valid enum value of type CanvasTextBaseline";

const waitForBridge = async (page) => {
    await page.waitForFunction(
        () => Boolean(window.__creativeHonourEditorAiBridge?.getSessionSnapshot),
        undefined,
        { timeout: 120_000 },
    );
};

const getSelectValues = async (page, selector) =>
    page.locator(`${selector} option`).evaluateAll((options) =>
        options.map((option) => option.value),
    );

const getSubtitleClickPoint = async (page, text) =>
    page.evaluate((targetText) => {
        const object = window.__creativeHonourEditorAiBridge
            .getSnapshot()
            .text_objects.find(
                (textObject) => String(textObject.text || '').trim() === targetText,
            );
        const canvas =
            document.querySelector('canvas.upper-canvas') ||
            document.getElementById('canvas');
        const rect = canvas.getBoundingClientRect();
        const zoom = window.__creativeHonourEditorUxDebug?.currentZoom || rect.width / 1920;

        return {
            x: rect.left + (object.left + object.width / 2) * zoom,
            y: rect.top + (object.top + object.height / 2) * zoom,
        };
    }, text);

const getSubtitleCanvasObjects = async (page) =>
    page.evaluate((subtitles) => {
        const snapshot = window.__creativeHonourEditorAiBridge.getSessionSnapshot();
        const objects = Array.isArray(snapshot?.canvasJson?.objects)
            ? snapshot.canvasJson.objects
            : [];

        return subtitles.map((subtitle) => {
            const object = objects.find(
                (canvasObject) => String(canvasObject.text || '').trim() === subtitle,
            );
            const styleFills = [
                ...new Set(
                    Object.values(object?.styles || {}).flatMap((line) =>
                        Object.values(line || {})
                            .map((style) => style?.fill)
                            .filter(Boolean),
                    ),
                ),
            ];

            return {
                text: subtitle,
                fill: object?.fill || null,
                selectable: object?.selectable,
                evented: object?.evented,
                editable: object?.editable,
                styleFills,
            };
        });
    }, SUBTITLES);

test('glass quote editor keeps subtitle columns selectable and recolourable', async ({
    page,
}) => {
    const consoleMessages = [];

    await page.addInitScript(() => {
        sessionStorage.clear();
        localStorage.clear();
    });
    page.on('console', (message) => {
        consoleMessages.push({
            type: message.type(),
            text: message.text(),
        });
    });

    await page.goto('/quote-editor?e2e=' + Date.now(), {
        waitUntil: 'domcontentloaded',
    });
    await waitForBridge(page);
    await page.locator('#canvas').waitFor({ state: 'visible', timeout: 120_000 });

    await expect(page.locator('.ai-assistant-panel')).toHaveCount(0);

    await page.getByLabel('Board type').selectOption('glass-effect');
    await expect
        .poll(() => getSelectValues(page, '#boardFinishSelect'), {
            timeout: 30_000,
        })
        .toEqual(['clear', 'frosted-green-edge']);

    await expect
        .poll(() => getSelectValues(page, '#boardStyleSelect'), {
            timeout: 30_000,
        })
        .toEqual(['straight-top', 'gable-top', 'hill-top']);

    await page.getByLabel('Board style').selectOption('straight-top');
    await page.getByLabel('Board size').selectOption('1800x1200');
    await page.locator('#boardFinishSelect').selectOption('frosted-green-edge');
    await page.getByRole('button', { name: 'Load selected board style' }).click();

    await page.waitForFunction(
        (subtitles) => {
            const texts =
                window.__creativeHonourEditorAiBridge
                    ?.getSnapshot?.()
                    .text_objects?.map((object) => String(object.text || '').trim()) || [];

            return subtitles.every((subtitle) => texts.includes(subtitle));
        },
        SUBTITLES,
        { timeout: 120_000 },
    );

    const before = await getSubtitleCanvasObjects(page);
    expect(before).toEqual(
        SUBTITLES.map((subtitle) =>
            expect.objectContaining({
                text: subtitle,
                selectable: true,
                evented: true,
                editable: true,
            }),
        ),
    );

    for (const subtitle of SUBTITLES) {
        const point = await getSubtitleClickPoint(page, subtitle);
        await page.mouse.click(point.x, point.y);
        await expect
            .poll(
                () =>
                    page.evaluate(
                        () =>
                            window.__creativeHonourEditorAiBridge.getSnapshot()
                                .selected_object?.text || null,
                    ),
                { timeout: 15_000 },
            )
            .toBe(subtitle);

        await page.locator('#textColor').evaluate((input) => {
            input.value = '#C2185B';
            input.dispatchEvent(new Event('input', { bubbles: true }));
            input.dispatchEvent(new Event('change', { bubbles: true }));
        });
    }

    const after = await getSubtitleCanvasObjects(page);

    expect(after).toEqual(
        SUBTITLES.map((subtitle) =>
            expect.objectContaining({
                text: subtitle,
                fill: RECOLOUR,
                selectable: true,
                evented: true,
                editable: true,
            }),
        ),
    );
    after
        .filter((object) => object.styleFills.length > 0)
        .forEach((object) => expect(object.styleFills).toEqual([RECOLOUR]));

    expect(
        consoleMessages.filter((message) => message.text.includes(LEGACY_BASELINE_WARNING)),
    ).toEqual([]);
});
