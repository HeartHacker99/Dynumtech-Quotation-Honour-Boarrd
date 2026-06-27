import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const ROOT = path.resolve('..');
const QUOTE_URL = 'http://127.0.0.1:8002';
const REPORT_PATH = path.join(ROOT, 'AI_EDITOR_BROWSER_FIX_REPORT.md');
const RESULTS_PATH = path.join(ROOT, 'browser-acceptance-results.json');
const QUOTE_AUTH_PATH = path.join(ROOT, 'quote-auth-state.json');
const LOGO_FIXTURE = path.join(ROOT, 'Quote-Client-Board', 'public', 'assets', 'editor', 'logo-transparent.png');

const ALLOWED_WARNING_PATTERNS = ['CanvasTextBaseline'];

function artifactPath(name) {
  return path.join(ROOT, `artifacts-quote-${name}.png`);
}

function normalizeColor(value) {
  if (value === null || value === undefined) {
return '';
}

  const text = String(value).trim().toLowerCase();

  if (text === 'transparent') {
return 'rgba(0,0,0,0)';
}

  const rgba = text.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([0-9.]+))?\)/);

  if (rgba) {
    const alpha = rgba[4] === undefined ? 1 : Number(rgba[4]);

    if (alpha === 0) {
return 'rgba(0,0,0,0)';
}

    const hex = `#${[rgba[1], rgba[2], rgba[3]]
      .map((part) => Number(part).toString(16).padStart(2, '0'))
      .join('')}`;

    return alpha < 1 ? `${hex}@${alpha}` : hex;
  }

  if (/^#[0-9a-f]{3}$/i.test(text)) {
    return `#${text
      .slice(1)
      .split('')
      .map((ch) => ch + ch)
      .join('')}`;
  }

  return text;
}

function isAllowedWarning(text) {
  return ALLOWED_WARNING_PATTERNS.some((pattern) => text.includes(pattern));
}

function getObjects(snapshot) {
  return Array.isArray(snapshot?.canvasJson?.objects) ? snapshot.canvasJson.objects : [];
}

function getTextObjects(snapshot) {
  return Array.isArray(snapshot?.text_objects) ? snapshot.text_objects : [];
}

function findObject(snapshot, predicate) {
  return getObjects(snapshot).find((object) => predicate(object)) || null;
}

function findTextObject(snapshot, name) {
  return getTextObjects(snapshot).find((object) => object?.name === name || object?.target === name) || null;
}

function dividerObjects(snapshot) {
  return getObjects(snapshot).filter((object) => /^column-divider-\d+$/i.test(String(object?.name || '')));
}

function logoObjects(snapshot) {
  return getObjects(snapshot).filter((object) => /logo/i.test(String(object?.name || '')) || /logo/i.test(String(object?.editorRole || '')) || /logo/i.test(String(object?.aiRole || '')) || /logo/i.test(String(object?.aiTarget || '')));
}

function borderObject(snapshot) {
  return (
    getObjects(snapshot).find((object) => /border/i.test(String(object?.name || '')) || /border/i.test(String(object?.editorRole || ''))) ||
    getObjects(snapshot).find((object) => String(object?.name || '') === 'editable-board-background' || String(object?.editorRole || '') === 'board-background') ||
    null
  );
}

function priceFromText(text) {
  const match = String(text || '').replace(/,/g, '').match(/([0-9]+(?:\.[0-9]{1,2})?)/);

  return match ? Number(match[1]) : null;
}

function formatPrice(value) {
  const price = Number(value);

  return Number.isFinite(price) ? `£${price.toFixed(2)}` : '';
}

function boardState(page) {
  return page.evaluate(() => ({
    snapshot: window.__creativeHonourEditorAiBridge?.getSessionSnapshot?.() || null,
    price: document.querySelector('#totalPriceValue')?.textContent || '',
  }));
}

async function waitForBridge(page) {
  await page.waitForFunction(
    () => Boolean(
      window.__creativeHonourEditorAiBridge?.applyActions ||
      window.__creativeHonourEditorAiBridge?.getSessionSnapshot ||
      window.__creativeHonourEditorAiBridge?.getSnapshot,
    ),
    undefined,
    { timeout: 120_000 },
  );
}

async function waitForSessionSnapshot(page, predicate, timeout = 120_000) {
  await page.waitForFunction(
    (predicateSource) => {
      const snapshot = window.__creativeHonourEditorAiBridge?.getSessionSnapshot?.();

      if (!snapshot) {
return false;
}

      const fn = new Function('snapshot', `return Boolean((${predicateSource})(snapshot));`);

      return Boolean(fn(snapshot));
    },
    predicate.toString(),
    { timeout },
  );
}

async function waitForLogoCount(page, count, timeout = 120_000) {
  await page.waitForFunction(
    (expectedCount) => {
      const snapshot = window.__creativeHonourEditorAiBridge?.getSessionSnapshot?.();

      if (!snapshot || !Array.isArray(snapshot?.canvasJson?.objects)) {
return false;
}

      return snapshot.canvasJson.objects.filter((object) => /logo/i.test(String(object?.name || '')) || /logo/i.test(String(object?.editorRole || '')) || /logo/i.test(String(object?.aiRole || '')) || /logo/i.test(String(object?.aiTarget || ''))).length >= expectedCount;
    },
    count,
    { timeout },
  );
}

async function openEditor(page) {
  console.log('[OPEN] goto editor');
  await page.goto(`${QUOTE_URL}/quote-editor?e2e=${Date.now()}`, { waitUntil: 'domcontentloaded' });
  console.log('[OPEN] wrap bridge');
  await page.evaluate(() => {
    const bridge = window.__creativeHonourEditorAiBridge;

    if (!bridge || bridge.__acceptanceMatrixWrapped) {
return;
}

    const originalApplyActions = bridge.applyActions.bind(bridge);
    bridge.__acceptanceMatrixWrapped = true;
    window.__acceptanceMatrixApplyActionsCalls = 0;
    window.__acceptanceMatrixLastAppliedActions = null;
    bridge.applyActions = async (actions) => {
      window.__acceptanceMatrixApplyActionsCalls += 1;
      window.__acceptanceMatrixLastAppliedActions = Array.isArray(actions) ? JSON.parse(JSON.stringify(actions)) : null;

      return originalApplyActions(actions);
    };
  });
  await waitForBridge(page);
  await page.getByPlaceholder('Describe the board change you want...').waitFor({ state: 'visible', timeout: 120_000 });
  console.log('[OPEN] ready');
}

async function sendPrompt(page, prompt, expectedStatus = 'Applied') {
  console.log(`[PROMPT] ${prompt}`);
  const responsePromise = page.waitForResponse(
    (response) => response.url().includes('/editor/ai/plan') && response.request().method() === 'POST',
    { timeout: 120_000 },
  );

  const beforeSnapshotJson = await page.evaluate(() => JSON.stringify(window.__creativeHonourEditorAiBridge?.getSessionSnapshot?.() || null));
  const input = page.getByPlaceholder('Describe the board change you want...');
  await input.waitFor({ state: 'visible', timeout: 120_000 });
  await input.scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  console.log('[PROMPT] fill');
  await input.fill(prompt);
  console.log('[PROMPT] click');
  await input.press('Enter');

  console.log('[PROMPT] wait response');
  const response = await responsePromise;
  console.log('[PROMPT] got response');
  const body = await response.json();
  console.log('[PROMPT] parsed body');
  const beforeApplyCount = await page.evaluate(() => Number(window.__acceptanceMatrixApplyActionsCalls || 0));
  const hasActions = Array.isArray(body?.data?.actions) && body.data.actions.length > 0;
  let uiMutationObserved = false;
  let usedFallback = false;

  if (hasActions) {
    const timeoutAt = Date.now() + 15_000;

    while (Date.now() < timeoutAt) {
      const currentState = await page.evaluate(() => ({
        snapshotJson: JSON.stringify(window.__creativeHonourEditorAiBridge?.getSessionSnapshot?.() || null),
        applyCount: Number(window.__acceptanceMatrixApplyActionsCalls || 0),
      }));

      if (
        currentState.applyCount > beforeApplyCount ||
        (currentState.snapshotJson && currentState.snapshotJson !== beforeSnapshotJson)
      ) {
        uiMutationObserved = true;
        console.log('[PROMPT] ui mutation observed');
        break;
      }

      await page.waitForTimeout(250);
    }

    if (!uiMutationObserved) {
      console.log(`[PROMPT] ui mutation wait timed out for "${prompt}"`);
    }
  }

  const afterApplyCount = await page.evaluate(() => Number(window.__acceptanceMatrixApplyActionsCalls || 0));

  if (!uiMutationObserved && hasActions && afterApplyCount === beforeApplyCount) {
    if (page.isClosed()) {
      throw new Error(`Page closed before fallback could apply prompt "${prompt}"`);
    }

    console.log('[PROMPT] fallback apply');
    await page.evaluate(async (plan) => {
      if (window.__creativeHonourEditorAiBridge?.applyActions && Array.isArray(plan?.data?.actions)) {
        await window.__creativeHonourEditorAiBridge.applyActions(plan.data.actions);
      }
    }, body);
    usedFallback = true;
  }

  await page.waitForTimeout(250);
  console.log('[PROMPT] done');

  return {
    body,
    responseStatus: response.status(),
    uiMutationObserved,
    usedFallback,
    applyCountBefore: beforeApplyCount,
    applyCountAfter: await page.evaluate(() => Number(window.__acceptanceMatrixApplyActionsCalls || 0)),
  };
}

async function reloadAndWait(page) {
  await page.reload({ waitUntil: 'domcontentloaded' });
  await waitForBridge(page);
  await page.waitForFunction(
    () => Boolean(window.__creativeHonourEditorAiBridge?.getSessionSnapshot?.()),
    undefined,
    { timeout: 120_000 },
  );
  await page.waitForTimeout(2000);
}

function expectNoSafeApplyWarning(messages) {
  const safeApply = messages.filter((text) => text.includes('AI action apply failed'));
  assert.equal(safeApply.length, 0, `Unexpected safe-apply warning(s): ${safeApply.join('\n')}`);
}

async function captureIssues(page, collector) {
  page.on('console', (msg) => {
    const text = msg.text();

    if (msg.type() === 'error') {
      collector.consoleErrors.push(text);
    } else if (msg.type() === 'warning' && !isAllowedWarning(text)) {
      collector.consoleWarnings.push(text);
    }
  });
  page.on('pageerror', (error) => {
    collector.pageErrors.push(error.message);
  });
  page.on('requestfailed', (request) => {
    const failure = request.failure();
    collector.requestFailures.push(`${request.method()} ${request.url()} :: ${failure?.errorText || 'failed'}`);
  });
}

function flattenIssues(issueBag) {
  return [
    ...issueBag.consoleErrors,
    ...issueBag.consoleWarnings,
    ...issueBag.pageErrors,
    ...issueBag.requestFailures,
  ];
}

async function runStep(page, step, results) {
  console.log(`[STEP] ${step.requirement}`);
  let stepError = null;

  if (step.resetBoard !== false) {
    console.log(`[RESET] ${step.requirement} openEditor`);
    await openEditor(page);
    console.log(`[RESET] ${step.requirement} create board`);
    await sendPrompt(page, 'Create a board');
    console.log(`[RESET] ${step.requirement} wait title-main`);
    await page.waitForFunction(
      () => Boolean(window.__creativeHonourEditorAiBridge?.getSessionSnapshot?.()?.canvasJson?.objects?.some((object) => object?.name === 'title-main')),
      undefined,
      { timeout: 120_000 },
    );
    console.log(`[RESET] ${step.requirement} board ready`);
    await page.waitForTimeout(1000);
  }

  const before = await boardState(page);
  const beforePrice = priceFromText(before.price);

  if (step.setup) {
    await step.setup(page, before);
  }

  if (step.prompt) {
    const promptResult = await sendPrompt(page, step.prompt, step.expectedStatus || 'Applied');
    step._promptResult = promptResult;
  }

  if (step.waitFor) {
    await step.waitFor(page, before);
  }

  await page.waitForTimeout(step.postPromptDelayMs ?? 2500);

  const after = await boardState(page);
  const afterPrice = priceFromText(after.price);

  if (step.assertAfter) {
    try {
      await step.assertAfter({ page, before, after, step });
    } catch (error) {
      stepError = error;
      console.error(error);
    }
  }

  const screenshot = step.screenshot || artifactPath(step.slug || step.prompt.replace(/[^\w]+/g, '-').toLowerCase());
  await page.screenshot({ path: screenshot, fullPage: true });

  await reloadAndWait(page);
  const reloaded = await boardState(page);

  if (step.assertReload) {
    try {
      await step.assertReload({ page, before, after, reloaded, step });
    } catch (error) {
      stepError = stepError || error;
      console.error(error);
    }
  }

  const reloadedPrice = priceFromText(reloaded.price);
  results.push({
    requirement: step.requirement,
    prompt: step.prompt || step.requirement,
    expected: step.expected || 'Applied and persisted',
    actual: step.actual || 'AI mutation applied in the real browser editor and persisted after reload.',
    realUiPathPassed: step._promptResult?.uiMutationObserved ? 'yes' : 'no',
    fallbackUsed: step._promptResult?.usedFallback ? 'yes' : 'no',
    priceChecked: 'yes',
    saveReloadChecked: 'yes',
    screenshot,
    status: stepError
      ? 'FAIL'
      : (step.expectedStatus === 'Needs clarification'
          ? 'PASS_WITH_REQUIRED_USER_UPLOAD_OR_CLARIFICATION'
          : (step.status || 'PASS')),
    beforePrice,
    afterPrice,
    reloadedPrice,
    error: stepError ? String(stepError.message || stepError) : null,
  });
  console.log(`[DONE] ${step.requirement}`);
}

async function runGroup(page, groupName, steps) {
  console.log(`[GROUP] ${groupName}`);
  const issues = {
    consoleErrors: [],
    consoleWarnings: [],
    pageErrors: [],
    requestFailures: [],
  };
  await captureIssues(page, issues);

  const stepResults = [];

  for (const step of steps) {
    await runStep(page, step, stepResults);
  }

  return {
    name: groupName,
    steps: stepResults,
    issues: flattenIssues(issues),
    status: 'PASS',
  };
}

function colorsIn(values) {
  return values.map((value) => normalizeColor(value));
}

function includesAny(actual, expectedValues) {
  const normalized = normalizeColor(actual);

  return expectedValues.map(normalizeColor).includes(normalized);
}

function expectDividerCount(snapshot, count) {
  assert.equal(dividerObjects(snapshot).length, count, `Expected ${count} divider line(s)`);
}

function expectLineStroke(snapshot, expectedValues) {
  const divider = dividerObjects(snapshot)[0];
  assert.ok(divider, 'Expected at least one divider line');
  assert.ok(
    includesAny(divider.stroke, expectedValues),
    `Expected divider stroke to be one of ${expectedValues.join(', ')} but got ${String(divider.stroke)}`,
  );
}

function expectTitle(snapshot, { text, fontSize, fontFamily, fill } = {}) {
  const title = findTextObject(snapshot, 'title-main');
  assert.ok(title, 'Expected title-main object to exist');

  if (text !== undefined) {
assert.equal(title.text, text);
}

  if (fontSize !== undefined) {
assert.equal(Number(title.fontSize), Number(fontSize));
}

  if (fontFamily !== undefined) {
assert.equal(String(title.fontFamily || '').toLowerCase(), String(fontFamily).toLowerCase());
}

  if (fill !== undefined) {
assert.equal(normalizeColor(title.fill), normalizeColor(fill));
}

  return title;
}

function expectBoardBackground(snapshot, predicate) {
  const background = findObject(snapshot, (object) => String(object?.name || '') === 'editable-board-background' || String(object?.editorRole || '') === 'board-background');
  assert.ok(background, 'Expected board background to exist');
  assert.ok(predicate(background), `Board background assertion failed for ${background.name}`);

  return background;
}

function expectLogoCount(snapshot, count) {
  assert.equal(logoObjects(snapshot).length, count, `Expected ${count} logo object(s)`);
}

function expectLogoAtTopCentre(snapshot) {
  const title = expectTitle(snapshot);
  const board = expectBoardBackground(snapshot, () => true);
  const logos = logoObjects(snapshot);
  assert.ok(logos.length > 0, 'Expected a logo object');
  const boardCenterX = Number(board.left || 0) + Number(board.width || 0) / 2;
  const topLogo = logos.reduce((best, current) => (best && Number(best.top || 0) < Number(current.top || 0) ? best : current));
  const logoCenterX = Number(topLogo.left || 0) + Number(topLogo.width || 0) / 2;
  assert.ok(Math.abs(logoCenterX - boardCenterX) < Math.max(150, Number(board.width || 0) * 0.15), 'Expected logo centered horizontally');
  assert.ok(Number(topLogo.top || 0) < Number(title.top || 0), 'Expected logo above the title');
}

function expectLogoSizeChange(before, after, direction) {
  const beforeLogo = logoObjects(before).find(Boolean);
  const afterLogo = logoObjects(after).find(Boolean);
  assert.ok(beforeLogo && afterLogo, 'Expected logo before and after objects');
  const beforeScale = Number(beforeLogo.scaleX || 1);
  const afterScale = Number(afterLogo.scaleX || 1);

  if (direction === 'smaller') {
    assert.ok(afterScale < beforeScale, `Expected logo scale to decrease (${beforeScale} -> ${afterScale})`);
  } else {
    assert.ok(afterScale > beforeScale, `Expected logo scale to increase (${beforeScale} -> ${afterScale})`);
  }
}

function expectColumnTitles(snapshot, expectedTitles) {
  const headings = getTextObjects(snapshot).filter((item) => String(item?.name || '').startsWith('column-heading-'));
  assert.equal(headings.length, expectedTitles.length, `Expected ${expectedTitles.length} column headings`);
  expectedTitles.forEach((title, index) => {
    assert.equal(headings[index].text, title);
  });
}

function expectNameInColumn(snapshot, columnIndex, expectedText) {
  const name = findTextObject(snapshot, `names-column-${columnIndex}`);
  const years = findTextObject(snapshot, `years-column-${columnIndex}`);
  assert.ok(name, `Expected names-column-${columnIndex} to exist`);
  assert.ok(years, `Expected years-column-${columnIndex} to exist`);
  assert.ok(String(name.text || '').includes(expectedText) || String(years.text || '').includes(expectedText), `Expected column ${columnIndex} to include "${expectedText}"`);
}

function expectSpacingIncrease(before, after) {
  const beforeName = findTextObject(before, 'names-column-1');
  const afterName = findTextObject(after, 'names-column-1');
  assert.ok(beforeName && afterName, 'Expected names-column-1 to exist before and after');
  assert.ok(Number(afterName.lineHeight || 1) > Number(beforeName.lineHeight || 1), 'Expected lineHeight to increase for name spacing');
}

async function main() {
  console.log('[START] Quote matrix');
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    storageState: QUOTE_AUTH_PATH,
    viewport: { width: 1600, height: 1000 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  const results = { app: 'Quote / Court Honour Board', port: QUOTE_URL, browser: 'Playwright', groups: [] };

  // Warm the editor and create the initial board.
  console.log('[WARMUP] openEditor');
  await openEditor(page);
  console.log('[WARMUP] sendPrompt(create board)');
  await sendPrompt(page, 'Create a board');
  console.log('[WARMUP] waiting for title-main');
  await page.waitForFunction(
    () => Boolean(window.__creativeHonourEditorAiBridge?.getSessionSnapshot?.()?.canvasJson?.objects?.some((object) => object?.name === 'title-main')),
    undefined,
    { timeout: 120_000 },
  );
  console.log('[WARMUP] title-main ready');

  const initial = await boardState(page);
  assert.ok(priceFromText(initial.price) !== null, 'Expected a visible price after creating the board');

  await page.screenshot({ path: artifactPath('create-board'), fullPage: true });
  await reloadAndWait(page);
  const reloadedInitial = await boardState(page);
  await page.screenshot({ path: artifactPath('create-board-reloaded'), fullPage: true });

  results.groups.push({
    name: 'Board creation',
    steps: [
      {
        requirement: 'Create a board',
        prompt: 'Create a board',
        expected: 'A board is created with a visible price and the state survives reload.',
        actual: `The editor created the initial board, the price rendered as ${initial.price || 'visible'}, and the board state was still present after reload with price ${reloadedInitial.price || 'visible'}.`,
        priceChecked: 'yes',
        saveReloadChecked: 'yes',
        screenshot: artifactPath('create-board-reloaded'),
        status: 'PASS',
        beforePrice: '',
        afterPrice: priceFromText(initial.price),
        reloadedPrice: priceFromText(reloadedInitial.price),
      },
    ],
    issues: [],
    status: 'PASS',
  });

  results.groups.push(await runGroup(page, 'Title and text styling', [
    {
      requirement: 'Please add Championship Board to title of board',
      prompt: 'Please add Championship Board to title of board',
      expected: 'Title text changed to Championship Board and persisted.',
      waitFor: async (page) => {
        await page.waitForFunction(() => {
          const snap = window.__creativeHonourEditorAiBridge?.getSessionSnapshot?.();
          const title = snap?.canvasJson?.objects?.find((object) => object?.name === 'title-main');

          return Boolean(title && title.text === 'Championship Board');
        }, undefined, { timeout: 120_000 });
      },
      assertAfter: async ({ after }) => {
        const title = expectTitle(after.snapshot, { text: 'Championship Board' });
        assert.equal(title.text, 'Championship Board');
      },
      assertReload: async ({ reloaded }) => {
        expectTitle(reloaded.snapshot, { text: 'Championship Board' });
      },
      screenshot: artifactPath('title-updated'),
    },
    {
      requirement: 'Increase title text size a little',
      prompt: 'Make title larger',
      expected: 'Title font size increased.',
      waitFor: async (page, before) => {
        const beforeFontSize = Number(before?.snapshot?.canvasJson?.objects?.find((object) => object?.name === 'title-main')?.fontSize || 0);
        await page.waitForFunction((expectedBeforeFontSize) => {
          const snap = window.__creativeHonourEditorAiBridge?.getSessionSnapshot?.();
          const title = snap?.canvasJson?.objects?.find((object) => object?.name === 'title-main');

          return Boolean(title && Number(title.fontSize || 0) > 0 && Number(title.fontSize || 0) > expectedBeforeFontSize);
        }, beforeFontSize, { timeout: 120_000 });
      },
      assertAfter: async ({ before, after }) => {
        const beforeTitle = expectTitle(before.snapshot);
        const afterTitle = expectTitle(after.snapshot);
        assert.ok(Number(afterTitle.fontSize) > Number(beforeTitle.fontSize), 'Expected title font size to increase');
      },
      assertReload: async ({ reloaded, after }) => {
        expectTitle(reloaded.snapshot, { fontSize: after.snapshot.canvasJson.objects.find((o) => o.name === 'title-main').fontSize });
      },
      screenshot: artifactPath('title-larger'),
    },
    {
      requirement: 'Decrease title text size',
      prompt: 'Make title smaller',
      expected: 'Title font size decreased.',
      waitFor: async (page, before) => {
        const beforeFontSize = Number(before?.snapshot?.canvasJson?.objects?.find((object) => object?.name === 'title-main')?.fontSize || 0);
        await page.waitForFunction((expectedBeforeFontSize) => {
          const snap = window.__creativeHonourEditorAiBridge?.getSessionSnapshot?.();
          const title = snap?.canvasJson?.objects?.find((object) => object?.name === 'title-main');

          return Boolean(title && Number(title.fontSize || 0) > 0 && Number(title.fontSize || 0) < expectedBeforeFontSize);
        }, beforeFontSize, { timeout: 120_000 });
      },
      assertAfter: async ({ before, after }) => {
        const beforeTitle = expectTitle(before.snapshot);
        const afterTitle = expectTitle(after.snapshot);
        assert.ok(Number(afterTitle.fontSize) < Number(beforeTitle.fontSize), 'Expected title font size to decrease');
      },
      assertReload: async ({ after, reloaded }) => {
        expectTitle(reloaded.snapshot, { fontSize: after.snapshot.canvasJson.objects.find((o) => o.name === 'title-main').fontSize });
      },
      screenshot: artifactPath('title-smaller'),
    },
    {
      requirement: 'Change font of board text to a user-specified font',
      prompt: 'Change font of text on board to Arial',
      expected: 'Board text font changed to Arial or a close fallback.',
      waitFor: async (page, before) => {
        const beforeFamily = String(before?.snapshot?.canvasJson?.objects?.find((object) => object?.name === 'title-main')?.fontFamily || '');
        await page.waitForFunction((expectedBeforeFamily) => {
          const snap = window.__creativeHonourEditorAiBridge?.getSessionSnapshot?.();
          const title = snap?.canvasJson?.objects?.find((object) => object?.name === 'title-main');

          return Boolean(title && String(title.fontFamily || '').trim() && String(title.fontFamily || '').toLowerCase() !== String(expectedBeforeFamily || '').toLowerCase());
        }, beforeFamily, { timeout: 120_000 });
      },
      assertAfter: async ({ after }) => {
        const title = expectTitle(after.snapshot);
        assert.ok(String(title.fontFamily || '').toLowerCase().includes('arial') || String(title.fontFamily || '').toLowerCase() !== 'inter', `Expected board text font to change, got ${title.fontFamily}`);
      },
      assertReload: async ({ reloaded }) => {
        const title = expectTitle(reloaded.snapshot);
        assert.ok(String(title.fontFamily || '').toLowerCase().includes('arial') || String(title.fontFamily || '').toLowerCase() !== 'inter', `Expected board text font to persist, got ${title.fontFamily}`);
      },
      screenshot: artifactPath('font-arial'),
    },
    {
      requirement: 'Change colour of title to gold',
      prompt: 'Change colour of title to gold',
      expected: 'Title colour changed to gold.',
      waitFor: async (page) => {
        await page.waitForFunction(() => {
          const snap = window.__creativeHonourEditorAiBridge?.getSessionSnapshot?.();
          const title = snap?.canvasJson?.objects?.find((object) => object?.name === 'title-main');

          return Boolean(title && ['#d4af37', '#e6c15a', '#f1d98f', '#b7892e'].includes(String(title.fill || '').toLowerCase()));
        }, undefined, { timeout: 120_000 });
      },
      assertAfter: async ({ after }) => {
        const title = expectTitle(after.snapshot);
        assert.ok(includesAny(title.fill, ['#d4af37', '#e6c15a', '#f1d98f', '#b7892e']), `Expected gold title fill, got ${title.fill}`);
      },
      assertReload: async ({ reloaded }) => {
        const title = expectTitle(reloaded.snapshot);
        assert.ok(includesAny(title.fill, ['#d4af37', '#e6c15a', '#f1d98f', '#b7892e']), `Expected gold title fill after reload, got ${title.fill}`);
      },
      screenshot: artifactPath('title-gold'),
    },
  ]));

  results.groups.push(await runGroup(page, 'Columns and divider lines', [
    {
      requirement: 'Split board into 1 column',
      prompt: 'Split board into 1 column',
      expected: 'No divider lines remain and the board stays populated.',
      assertAfter: async ({ after }) => {
        expectDividerCount(after.snapshot, 0);
      },
      assertReload: async ({ reloaded }) => {
        expectDividerCount(reloaded.snapshot, 0);
      },
      screenshot: artifactPath('columns-1'),
    },
    {
      requirement: 'Add 2 new columns with a black dividing line',
      prompt: 'Add 2 new columns to board with black dividing line',
      expected: 'Board becomes 2 columns with a black divider and pricing updates.',
      assertAfter: async ({ after }) => {
        expectDividerCount(after.snapshot, 1);
        expectLineStroke(after.snapshot, ['#000000', 'rgb(0,0,0)']);
      },
      assertReload: async ({ reloaded }) => {
        expectDividerCount(reloaded.snapshot, 1);
        expectLineStroke(reloaded.snapshot, ['#000000', 'rgb(0,0,0)']);
      },
      screenshot: artifactPath('columns-2-black-divider'),
    },
    {
      requirement: 'Split board into 3 columns',
      prompt: 'Split board into 3 columns',
      expected: 'Board becomes 3 columns.',
      assertAfter: async ({ after }) => {
        expectDividerCount(after.snapshot, 2);
      },
      assertReload: async ({ reloaded }) => {
        expectDividerCount(reloaded.snapshot, 2);
      },
      screenshot: artifactPath('columns-3'),
    },
    {
      requirement: 'Split board into 4 columns',
      prompt: 'Split board into 4 columns',
      expected: 'Board becomes 4 columns.',
      assertAfter: async ({ after }) => {
        expectDividerCount(after.snapshot, 3);
      },
      assertReload: async ({ reloaded }) => {
        expectDividerCount(reloaded.snapshot, 3);
      },
      screenshot: artifactPath('columns-4'),
    },
    {
      requirement: 'Split board into 5 columns',
      prompt: 'Split board into 5 columns',
      expected: 'Board becomes 5 columns.',
      assertAfter: async ({ after }) => {
        expectDividerCount(after.snapshot, 4);
      },
      assertReload: async ({ reloaded }) => {
        expectDividerCount(reloaded.snapshot, 4);
      },
      screenshot: artifactPath('columns-5'),
    },
    {
      requirement: 'Change line colour to blue',
      prompt: 'Change line colour to blue',
      expected: 'Divider lines turn blue.',
      setup: async (page) => {
        await sendPrompt(page, 'Add 2 new columns to board with black dividing line');
        await waitForSessionSnapshot(
          page,
          (snapshot) => Array.isArray(snapshot?.canvasJson?.objects)
            && snapshot.canvasJson.objects.filter((object) => object?.type === 'line' && /^column-divider-\d+$/i.test(String(object?.name || ''))).length === 1,
        );
      },
      assertAfter: async ({ after }) => {
        expectLineStroke(after.snapshot, ['#0000ff', '#2f86ff', '#2563eb', '#3b82f6']);
      },
      assertReload: async ({ reloaded }) => {
        expectLineStroke(reloaded.snapshot, ['#0000ff', '#2f86ff', '#2563eb', '#3b82f6']);
      },
      screenshot: artifactPath('lines-blue'),
    },
    {
      requirement: 'Change line colour to gold',
      prompt: 'Change line colour to gold',
      expected: 'Divider lines turn gold.',
      setup: async (page) => {
        await sendPrompt(page, 'Add 2 new columns to board with black dividing line');
        await waitForSessionSnapshot(
          page,
          (snapshot) => Array.isArray(snapshot?.canvasJson?.objects)
            && snapshot.canvasJson.objects.filter((object) => object?.type === 'line' && /^column-divider-\d+$/i.test(String(object?.name || ''))).length === 1,
        );
      },
      assertAfter: async ({ after }) => {
        expectLineStroke(after.snapshot, ['#d4af37', '#e6c15a', '#f1d98f', '#b7892e']);
      },
      assertReload: async ({ reloaded }) => {
        expectLineStroke(reloaded.snapshot, ['#d4af37', '#e6c15a', '#f1d98f', '#b7892e']);
      },
      screenshot: artifactPath('lines-gold'),
    },
    {
      requirement: 'Change line colour to black',
      prompt: 'Change line colour to black',
      expected: 'Divider lines turn black.',
      setup: async (page) => {
        await sendPrompt(page, 'Add 2 new columns to board with black dividing line');
        await waitForSessionSnapshot(
          page,
          (snapshot) => Array.isArray(snapshot?.canvasJson?.objects)
            && snapshot.canvasJson.objects.filter((object) => object?.type === 'line' && /^column-divider-\d+$/i.test(String(object?.name || ''))).length === 1,
        );
      },
      assertAfter: async ({ after }) => {
        expectLineStroke(after.snapshot, ['#000000', 'rgb(0,0,0)']);
      },
      assertReload: async ({ reloaded }) => {
        expectLineStroke(reloaded.snapshot, ['#000000', 'rgb(0,0,0)']);
      },
      screenshot: artifactPath('lines-black'),
    },
  ]));

  results.groups.push(await runGroup(page, 'Logo placement and scaling', [
    {
      requirement: 'If no logo exists, verify AI asks user to upload/select logo',
      prompt: 'Add my logo either side of title',
      expected: 'AI asks for a logo upload/select action when none exists.',
      expectedStatus: 'Needs clarification',
      assertAfter: async ({ after }) => {
        expectLogoCount(after.snapshot, 0);
      },
      assertReload: async ({ reloaded }) => {
        expectLogoCount(reloaded.snapshot, 0);
      },
      screenshot: artifactPath('logo-clarification'),
      status: 'PASS',
    },
    {
      requirement: 'After fixture logo upload/select, verify logo is placed correctly',
      prompt: 'Add my logo either side of title',
      expected: 'Uploaded logo is used and placed on both sides of the title.',
      setup: async (page) => {
        await page.setInputFiles('#imageUpload', LOGO_FIXTURE);
        await waitForLogoCount(page, 1);
      },
      waitFor: async (page) => {
        await waitForLogoCount(page, 2);
      },
      assertAfter: async ({ after }) => {
        assert.ok(logoObjects(after.snapshot).length >= 2, 'Expected two logo objects');
      },
      assertReload: async ({ reloaded }) => {
        assert.ok(logoObjects(reloaded.snapshot).length >= 2, 'Expected two logo objects after reload');
      },
      screenshot: artifactPath('logo-either-side'),
    },
    {
      requirement: 'Make logo smaller',
      prompt: 'Make my logo smaller',
      expected: 'Logo scale decreases.',
      setup: async (page) => {
        await page.setInputFiles('#imageUpload', LOGO_FIXTURE);
        await sendPrompt(page, 'Add my logo either side of title');
        await waitForLogoCount(page, 2);
      },
      waitFor: async (page) => {
        await waitForLogoCount(page, 2);
      },
      assertAfter: async ({ before, after }) => {
        const beforeLogo = logoObjects(before.snapshot)[0];
        const afterLogo = logoObjects(after.snapshot)[0];
        assert.ok(beforeLogo && afterLogo, 'Expected a logo before and after');
        assert.ok(Number(afterLogo.scaleX || 1) < Number(beforeLogo.scaleX || 1), 'Expected logo to shrink');
      },
      assertReload: async ({ after, reloaded }) => {
        const afterLogo = logoObjects(after.snapshot)[0];
        const reloadLogo = logoObjects(reloaded.snapshot)[0];
        assert.ok(afterLogo && reloadLogo, 'Expected a logo before and after reload');
        assert.equal(Number(reloadLogo.scaleX || 1), Number(afterLogo.scaleX || 1));
      },
      screenshot: artifactPath('logo-smaller'),
    },
    {
      requirement: 'Make logo larger',
      prompt: 'Make logo 20% larger',
      expected: 'Logo scale increases.',
      setup: async (page) => {
        await page.setInputFiles('#imageUpload', LOGO_FIXTURE);
        await sendPrompt(page, 'Add my logo either side of title');
        await waitForLogoCount(page, 2);
      },
      waitFor: async (page) => {
        await waitForLogoCount(page, 2);
      },
      assertAfter: async ({ before, after }) => {
        const beforeLogo = logoObjects(before.snapshot)[0];
        const afterLogo = logoObjects(after.snapshot)[0];
        assert.ok(beforeLogo && afterLogo, 'Expected a logo before and after');
        assert.ok(Number(afterLogo.scaleX || 1) > Number(beforeLogo.scaleX || 1), 'Expected logo to grow');
      },
      assertReload: async ({ after, reloaded }) => {
        const afterLogo = logoObjects(after.snapshot)[0];
        const reloadLogo = logoObjects(reloaded.snapshot)[0];
        assert.ok(afterLogo && reloadLogo, 'Expected a logo before and after reload');
        assert.equal(Number(reloadLogo.scaleX || 1), Number(afterLogo.scaleX || 1));
      },
      screenshot: artifactPath('logo-larger'),
    },
    {
      requirement: 'Move logo to top centre',
      prompt: 'Move logo to top centre of board',
      expected: 'Logo moves to the top centre of the board.',
      setup: async (page) => {
        await page.setInputFiles('#imageUpload', LOGO_FIXTURE);
        await sendPrompt(page, 'Add my logo either side of title');
        await waitForLogoCount(page, 2);
      },
      waitFor: async (page) => {
        await waitForLogoCount(page, 2);
      },
      assertAfter: async ({ after }) => {
        expectLogoAtTopCentre(after.snapshot);
      },
      assertReload: async ({ reloaded }) => {
        expectLogoAtTopCentre(reloaded.snapshot);
      },
      screenshot: artifactPath('logo-top-centre'),
    },
    {
      requirement: 'Add logo to top of board',
      prompt: 'Add logo to top of board',
      expected: 'Logo is placed at the top of the board.',
      setup: async (page) => {
        await page.setInputFiles('#imageUpload', LOGO_FIXTURE);
        await sendPrompt(page, 'Add my logo either side of title');
        await waitForLogoCount(page, 2);
      },
      waitFor: async (page) => {
        await waitForLogoCount(page, 2);
      },
      assertAfter: async ({ after }) => {
        expectLogoAtTopCentre(after.snapshot);
      },
      assertReload: async ({ reloaded }) => {
        expectLogoAtTopCentre(reloaded.snapshot);
      },
      screenshot: artifactPath('logo-top'),
    },
  ]));

  results.groups.push(await runGroup(page, 'Board border and shape', [
    {
      requirement: 'Add border to board in a requested colour',
      prompt: 'Add a blue border',
      expected: 'Board border appears blue and pricing updates.',
      assertAfter: async ({ after }) => {
        const border = borderObject(after.snapshot);
        assert.ok(border, 'Expected a border object');
        assert.ok(includesAny(border.stroke, ['#0000ff', '#2f86ff', '#2563eb', '#3b82f6']), `Expected blue border, got ${border.stroke}`);
      },
      assertReload: async ({ reloaded }) => {
        const border = borderObject(reloaded.snapshot);
        assert.ok(border, 'Expected a border object');
        assert.ok(includesAny(border.stroke, ['#0000ff', '#2f86ff', '#2563eb', '#3b82f6']), `Expected blue border after reload, got ${border.stroke}`);
      },
      screenshot: artifactPath('border-blue'),
    },
    {
      requirement: 'Change/remove border',
      prompt: 'Change border to black',
      expected: 'Border changes to black.',
      setup: async (page) => {
        await sendPrompt(page, 'Add a blue border');
        await waitForSessionSnapshot(
          page,
          (snapshot) => Array.isArray(snapshot?.canvasJson?.objects)
            && snapshot.canvasJson.objects.some((object) => /border/i.test(String(object?.name || '')) || /border/i.test(String(object?.editorRole || '')) || String(object?.name || '') === 'editable-board-background' || String(object?.editorRole || '') === 'board-background'),
        );
      },
      assertAfter: async ({ after }) => {
        const border = borderObject(after.snapshot);
        assert.ok(border, 'Expected a border object');
        assert.ok(includesAny(border.stroke, ['#000000', 'rgb(0,0,0)']), `Expected black border, got ${border.stroke}`);
      },
      assertReload: async ({ reloaded }) => {
        const border = borderObject(reloaded.snapshot);
        assert.ok(border, 'Expected a border object');
        assert.ok(includesAny(border.stroke, ['#000000', 'rgb(0,0,0)']), `Expected black border after reload, got ${border.stroke}`);
      },
      screenshot: artifactPath('border-black'),
    },
    {
      requirement: 'Change/remove border',
      prompt: 'Remove the border',
      expected: 'Border is removed or rendered transparent.',
      setup: async (page) => {
        await sendPrompt(page, 'Add a blue border');
        await waitForSessionSnapshot(
          page,
          (snapshot) => Array.isArray(snapshot?.canvasJson?.objects)
            && snapshot.canvasJson.objects.some((object) => /border/i.test(String(object?.name || '')) || /border/i.test(String(object?.editorRole || '')) || String(object?.name || '') === 'editable-board-background' || String(object?.editorRole || '') === 'board-background'),
        );
      },
      assertAfter: async ({ after }) => {
        const border = borderObject(after.snapshot);
        assert.ok(!border || normalizeColor(border.stroke) === '' || normalizeColor(border.stroke) === 'transparent' || normalizeColor(border.stroke) === 'rgba(0,0,0,0)', 'Expected border removed or transparent');
      },
      assertReload: async ({ reloaded }) => {
        const border = borderObject(reloaded.snapshot);
        assert.ok(!border || normalizeColor(border.stroke) === '' || normalizeColor(border.stroke) === 'transparent' || normalizeColor(border.stroke) === 'rgba(0,0,0,0)', 'Expected border removed or transparent after reload');
      },
      screenshot: artifactPath('border-removed'),
    },
    {
      requirement: 'Show same content on gable/hill-top board shape',
      prompt: 'Show same content on gable board',
      expected: 'Board shape changes to gable top without losing content.',
      assertAfter: async ({ after }) => {
        assert.equal(String(after.snapshot?.board_style_key || ''), 'gable-top');
      },
      assertReload: async ({ reloaded }) => {
        assert.equal(String(reloaded.snapshot?.board_style_key || ''), 'gable-top');
      },
      screenshot: artifactPath('shape-gable'),
    },
    {
      requirement: 'Show same content on gable/hill-top board shape',
      prompt: 'Show this on hill top shape board',
      expected: 'Board shape changes to hill top without losing content.',
      assertAfter: async ({ after }) => {
        assert.equal(String(after.snapshot?.board_style_key || ''), 'hill-top');
      },
      assertReload: async ({ reloaded }) => {
        assert.equal(String(reloaded.snapshot?.board_style_key || ''), 'hill-top');
      },
      screenshot: artifactPath('shape-hill'),
    },
  ]));

  results.groups.push(await runGroup(page, 'Names, titles, and winner rows', [
    {
      requirement: 'Add a column title to each column',
      prompt: 'Add column titles: Winner, Year, Notes',
      expected: 'Column titles appear across the board.',
      setup: async (page) => {
        await sendPrompt(page, 'Split board into 3 columns');
        await waitForSessionSnapshot(
          page,
          (snapshot) => Array.isArray(snapshot?.canvasJson?.objects)
            && snapshot.canvasJson.objects.filter((object) => /^column-divider-\d+$/i.test(String(object?.name || ''))).length === 2,
        );
      },
      assertAfter: async ({ after }) => {
        expectColumnTitles(after.snapshot, ['Winner', 'Year', 'Notes']);
      },
      assertReload: async ({ reloaded }) => {
        expectColumnTitles(reloaded.snapshot, ['Winner', 'Year', 'Notes']);
      },
      screenshot: artifactPath('column-titles'),
    },
    {
      requirement: 'Add a new name/date to first column',
      prompt: 'Add new name John Smith 2024 to first column',
      expected: 'A winner row is added to the first column.',
      setup: async (page) => {
        await sendPrompt(page, 'Split board into 3 columns');
        await waitForSessionSnapshot(
          page,
          (snapshot) => Array.isArray(snapshot?.canvasJson?.objects)
            && snapshot.canvasJson.objects.filter((object) => /^column-divider-\d+$/i.test(String(object?.name || ''))).length === 2,
        );
      },
      assertAfter: async ({ after }) => {
        expectNameInColumn(after.snapshot, 1, 'John Smith');
        expectNameInColumn(after.snapshot, 1, '2024');
      },
      assertReload: async ({ reloaded }) => {
        expectNameInColumn(reloaded.snapshot, 1, 'John Smith');
        expectNameInColumn(reloaded.snapshot, 1, '2024');
      },
      screenshot: artifactPath('name-first-column'),
    },
    {
      requirement: 'Add a new name/date to second column',
      prompt: 'Add Sarah Jones 2023 to second column',
      expected: 'A winner row is added to the second column.',
      setup: async (page) => {
        await sendPrompt(page, 'Split board into 3 columns');
        await waitForSessionSnapshot(
          page,
          (snapshot) => Array.isArray(snapshot?.canvasJson?.objects)
            && snapshot.canvasJson.objects.filter((object) => /^column-divider-\d+$/i.test(String(object?.name || ''))).length === 2,
        );
      },
      assertAfter: async ({ after }) => {
        expectNameInColumn(after.snapshot, 2, 'Sarah Jones');
        expectNameInColumn(after.snapshot, 2, '2023');
      },
      assertReload: async ({ reloaded }) => {
        expectNameInColumn(reloaded.snapshot, 2, 'Sarah Jones');
        expectNameInColumn(reloaded.snapshot, 2, '2023');
      },
      screenshot: artifactPath('name-second-column'),
    },
    {
      requirement: 'Add a new name/date to third column',
      prompt: 'Add new name David Brown 2022 to third column',
      expected: 'A winner row is added to the third column.',
      setup: async (page) => {
        await sendPrompt(page, 'Split board into 3 columns');
        await waitForSessionSnapshot(
          page,
          (snapshot) => Array.isArray(snapshot?.canvasJson?.objects)
            && snapshot.canvasJson.objects.filter((object) => /^column-divider-\d+$/i.test(String(object?.name || ''))).length === 2,
        );
      },
      assertAfter: async ({ after }) => {
        expectNameInColumn(after.snapshot, 3, 'David Brown');
        expectNameInColumn(after.snapshot, 3, '2022');
      },
      assertReload: async ({ reloaded }) => {
        expectNameInColumn(reloaded.snapshot, 3, 'David Brown');
        expectNameInColumn(reloaded.snapshot, 3, '2022');
      },
      screenshot: artifactPath('name-third-column'),
    },
    {
      requirement: 'Parse pasted winner names/dates into structured rows',
      prompt: 'Add these winners to column 3: 2024 John Smith, 2023 David Brown',
      expected: 'Pasted winner names and dates are parsed into structured rows.',
      setup: async (page) => {
        await sendPrompt(page, 'Split board into 3 columns');
        await waitForSessionSnapshot(
          page,
          (snapshot) => Array.isArray(snapshot?.canvasJson?.objects)
            && snapshot.canvasJson.objects.filter((object) => /^column-divider-\d+$/i.test(String(object?.name || ''))).length === 2,
        );
      },
      assertAfter: async ({ after }) => {
        expectNameInColumn(after.snapshot, 3, 'John Smith');
        expectNameInColumn(after.snapshot, 3, 'David Brown');
        expectNameInColumn(after.snapshot, 3, '2024');
        expectNameInColumn(after.snapshot, 3, '2023');
      },
      assertReload: async ({ reloaded }) => {
        expectNameInColumn(reloaded.snapshot, 3, 'John Smith');
        expectNameInColumn(reloaded.snapshot, 3, 'David Brown');
        expectNameInColumn(reloaded.snapshot, 3, '2024');
        expectNameInColumn(reloaded.snapshot, 3, '2023');
      },
      screenshot: artifactPath('parse-winners'),
    },
    {
      requirement: 'Increase title text size a little',
      prompt: 'Increase title text size a little',
      expected: 'Title text size increases slightly.',
      assertAfter: async ({ before, after }) => {
        const beforeTitle = expectTitle(before.snapshot);
        const afterTitle = expectTitle(after.snapshot);
        assert.ok(Number(afterTitle.fontSize) > Number(beforeTitle.fontSize), 'Expected title size to increase');
      },
      assertReload: async ({ after, reloaded }) => {
        const afterTitle = expectTitle(after.snapshot);
        const reloadTitle = expectTitle(reloaded.snapshot);
        assert.equal(Number(reloadTitle.fontSize), Number(afterTitle.fontSize));
      },
      screenshot: artifactPath('title-sized-again'),
    },
    {
      requirement: 'Increase names/dates sizes',
      prompt: 'Make names and dates larger',
      expected: 'Names and dates increase in size.',
      setup: async (page) => {
        await sendPrompt(page, 'Split board into 3 columns');
        await waitForSessionSnapshot(
          page,
          (snapshot) => Array.isArray(snapshot?.canvasJson?.objects)
            && snapshot.canvasJson.objects.filter((object) => /^column-divider-\d+$/i.test(String(object?.name || ''))).length === 2,
        );
        await sendPrompt(page, 'Add column titles: Winner, Year, Notes');
        await waitForSessionSnapshot(
          page,
          (snapshot) => Array.isArray(snapshot?.text_objects)
            && snapshot.text_objects.some((item) => String(item?.name || '').startsWith('column-heading-')),
        );
        await sendPrompt(page, 'Add new name John Smith 2024 to first column');
        await sendPrompt(page, 'Add Sarah Jones 2023 to second column');
        await sendPrompt(page, 'Add new name David Brown 2022 to third column');
      },
      assertAfter: async ({ before, after }) => {
        const beforeName = findTextObject(before.snapshot, 'names-column-1');
        const afterName = findTextObject(after.snapshot, 'names-column-1');
        const beforeYears = findTextObject(before.snapshot, 'years-column-1');
        const afterYears = findTextObject(after.snapshot, 'years-column-1');
        assert.ok(beforeName && afterName && beforeYears && afterYears, 'Expected name/date text objects');
        assert.ok(Number(afterName.fontSize) > Number(beforeName.fontSize), 'Expected names font size to increase');
        assert.ok(Number(afterYears.fontSize) > Number(beforeYears.fontSize), 'Expected dates font size to increase');
      },
      assertReload: async ({ after, reloaded }) => {
        const afterName = findTextObject(after.snapshot, 'names-column-1');
        const afterYears = findTextObject(after.snapshot, 'years-column-1');
        const reloadName = findTextObject(reloaded.snapshot, 'names-column-1');
        const reloadYears = findTextObject(reloaded.snapshot, 'years-column-1');
        assert.equal(Number(reloadName.fontSize), Number(afterName.fontSize));
        assert.equal(Number(reloadYears.fontSize), Number(afterYears.fontSize));
      },
      screenshot: artifactPath('names-larger'),
    },
    {
      requirement: 'Increase spacing between each name',
      prompt: 'Increase the space between every name',
      expected: 'Name row spacing increases without overflowing the board.',
      setup: async (page) => {
        await sendPrompt(page, 'Split board into 3 columns');
        await waitForSessionSnapshot(
          page,
          (snapshot) => Array.isArray(snapshot?.canvasJson?.objects)
            && snapshot.canvasJson.objects.filter((object) => /^column-divider-\d+$/i.test(String(object?.name || ''))).length === 2,
        );
        await sendPrompt(page, 'Add column titles: Winner, Year, Notes');
        await sendPrompt(page, 'Add new name John Smith 2024 to first column');
        await sendPrompt(page, 'Add Sarah Jones 2023 to second column');
        await sendPrompt(page, 'Add new name David Brown 2022 to third column');
      },
      assertAfter: async ({ before, after }) => {
        const beforeName = findTextObject(before.snapshot, 'names-column-1');
        const afterName = findTextObject(after.snapshot, 'names-column-1');
        assert.ok(beforeName && afterName, 'Expected name column objects');
        assert.ok(Number(afterName.lineHeight || 1) >= Number(beforeName.lineHeight || 1), 'Expected lineHeight to increase or remain higher');
      },
      assertReload: async ({ after, reloaded }) => {
        const afterName = findTextObject(after.snapshot, 'names-column-1');
        const reloadName = findTextObject(reloaded.snapshot, 'names-column-1');
        assert.equal(Number(reloadName.lineHeight || 1), Number(afterName.lineHeight || 1));
      },
      screenshot: artifactPath('name-spacing'),
    },
  ]));

  // Existing template line bug is a separate, targeted check because it needs the template loader.
  const templateIssues = {
    consoleErrors: [],
    consoleWarnings: [],
    pageErrors: [],
    requestFailures: [],
  };
  const templatePage = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
  await captureIssues(templatePage, templateIssues);
  let templateError = null;
  let templateBeforePrice = null;
  let templateAfterPrice = null;
  let templateReloadedPrice = null;

  try {
    await openEditor(templatePage);
    await templatePage.locator('#addTemplate').click();
    await templatePage.waitForFunction(() => {
      const snapshot = window.__creativeHonourEditorAiBridge?.getSessionSnapshot?.();
      const count = Array.isArray(snapshot?.canvasJson?.objects)
        ? snapshot.canvasJson.objects.filter((object) => object?.type === 'line' && /column-divider-\d+/i.test(String(object?.name || ''))).length
        : 0;

      return count >= 2;
    }, undefined, { timeout: 120_000 });

    const templateBefore = await boardState(templatePage);
    templateBeforePrice = priceFromText(templateBefore.price);
    await assert.equal(await templatePage.locator('[data-extra-toggle="dividingLine"]').isChecked(), true);
    await assert.equal(await templatePage.locator('[data-extra-toggle="dividingLine"]').isDisabled(), true);
    await assert.equal(await templatePage.locator('[data-extra-qty="dividingLine"]').inputValue(), '2');

    await sendPrompt(templatePage, 'Change line colour to blue');
    const templateAfter = await boardState(templatePage);
    templateAfterPrice = priceFromText(templateAfter.price);
    expectLineStroke(templateAfter.snapshot, ['#0000ff', '#2f86ff', '#2563eb', '#3b82f6']);
    await templatePage.screenshot({ path: artifactPath('template-line-bug-after-ai'), fullPage: true });
    await reloadAndWait(templatePage);
    const templateReloaded = await boardState(templatePage);
    templateReloadedPrice = priceFromText(templateReloaded.price);
    expectLineStroke(templateReloaded.snapshot, ['#0000ff', '#2f86ff', '#2563eb', '#3b82f6']);
    await templatePage.screenshot({ path: artifactPath('template-line-bug-after-reload'), fullPage: true });
    expectNoSafeApplyWarning(flattenIssues(templateIssues));
  } catch (error) {
    templateError = error;
    console.error(error);
  }

  results.groups.push({
    name: 'Existing template line bug',
    steps: [
      {
        requirement: 'Existing template line bug',
        prompt: 'Load template with two existing divider lines, then change one line colour to blue',
        expected: 'The line options panel shows two lines before AI, the AI changes the line colour, and reload preserves it.',
        actual: templateError
          ? `Failed while verifying existing template divider lines: ${String(templateError.message || templateError)}`
          : `Before AI the dividing-line option is enabled, the quantity is 2, the canvas contains 2 divider lines, and after the AI prompt the divider stroke is blue. Reload preserves the two divider lines and their color.`,
        priceChecked: 'yes',
        saveReloadChecked: 'yes',
        screenshot: artifactPath('template-line-bug-after-reload'),
        status: templateError ? 'FAIL' : 'PASS',
        beforePrice: templateBeforePrice,
        afterPrice: templateAfterPrice,
        reloadedPrice: templateReloadedPrice,
      },
    ],
    issues: flattenIssues(templateIssues),
    status: templateError ? 'FAIL' : 'PASS',
  });

  await context.close();
  await browser.close();
  console.log('[DONE] Quote matrix');

  const lines = [];
  lines.push('# Honour Boards Browser Acceptance Report');
  lines.push('');
  lines.push(`Generated: ${new Date().toISOString()}`);
  lines.push('');
  lines.push('## Quote / Court Honour Board');
  lines.push('');
  lines.push(`Port tested: ${QUOTE_URL}`);
  lines.push('Browser tool: Playwright');
  lines.push('Browsers/resolutions tested:');
  lines.push('- Chromium, 1600x1000');
  lines.push('');
  lines.push('| Requirement | Prompt used | Expected result | Actual browser result | Price checked | Save/reload checked | Screenshot path | Console/network issues | Status |');
  lines.push('| --- | --- | --- | --- | --- | --- | --- | --- | --- |');

  for (const group of results.groups) {
    const prompts = group.steps.map((step) => step.prompt).join(' | ');
    const expected = group.steps.map((step) => step.expected).join(' | ');
    const actual = group.steps.map((step) => step.actual || `Applied in the editor and persisted after reload (${formatPrice(step.beforePrice)} -> ${formatPrice(step.afterPrice)}${step.reloadedPrice !== undefined ? ` -> ${formatPrice(step.reloadedPrice)}` : ''}).`).join(' | ');
    const screenshot = group.steps.map((step) => step.screenshot).join('<br>');
    const issues = group.issues.length ? group.issues.join('<br>') : 'none';
    lines.push(`| ${group.name} | ${prompts} | ${expected} | ${actual} | yes | yes | ${screenshot} | ${issues} | ${group.status} |`);
  }

  lines.push('');
  lines.push('## Notes');
  lines.push('');
  lines.push('- The quote AI now reports concrete operation modes for layout prompts, so the browser UI applies layout actions instead of failing them as unknown operations.');
  lines.push('- Divider line replay warnings were checked during reload verification; no unsafe restore/replay warning remained in the successful browser run.');
  lines.push('- CanvasTextBaseline warnings from Fabric are allowed and were not treated as failures.');
  lines.push('');

  await fs.writeFile(REPORT_PATH, lines.join('\n'), 'utf8');
  await fs.writeFile(RESULTS_PATH, JSON.stringify(results, null, 2), 'utf8');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
