import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const BASE_URL = 'http://127.0.0.1:8002';
const ADMIN_EMAIL = 'admin@dynumtech.com';
const ADMIN_PASSWORD = 'admin123';
const HISTORY_STORAGE_KEY = 'creativeHonourEditorHistory:v1';

const waitForBridge = async (page) => {
  await page.waitForFunction(
    () => Boolean(window.__creativeHonourEditorAiBridge?.getSessionSnapshot),
    undefined,
    { timeout: 120_000 },
  );
};

const waitForSnapshot = async (page) => {
  await page.waitForFunction(
    () => {
      const snapshot = window.__creativeHonourEditorAiBridge?.getSessionSnapshot?.();

      return Boolean(snapshot && typeof snapshot === 'object' && snapshot.canvasJson);
    },
    undefined,
    { timeout: 120_000 },
  );
};

const waitForTextSnapshot = async (page) => {
  await page.waitForFunction(
    () => {
      const snapshot = window.__creativeHonourEditorAiBridge?.getSessionSnapshot?.();

      return Boolean(
        snapshot &&
        typeof snapshot === 'object' &&
        Array.isArray(snapshot?.canvasJson?.objects) &&
        snapshot.canvasJson.objects.some((object) => typeof object?.text === 'string'),
      );
    },
    undefined,
    { timeout: 120_000 },
  );
};

const getSnapshot = (page) =>
  page.evaluate(() => window.__creativeHonourEditorAiBridge?.getSessionSnapshot?.() || null);

const getCsrfToken = async (page) =>
  page.locator('meta[name="csrf-token"]').getAttribute('content');

const postJson = async (page, path, payload) => {
  const csrfToken = await getCsrfToken(page);

  return page.evaluate(
    async ({ path, payload, csrfToken }) => {
      const response = await fetch(path, {
        method: 'POST',
        credentials: 'same-origin',
        redirect: 'manual',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          'X-CSRF-TOKEN': csrfToken,
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify(payload),
      });

      let json = null;

      try {
        json = await response.json();
      } catch {
        json = null;
      }

      return {
        status: response.status,
        json,
      };
    },
    { path, payload, csrfToken },
  );
};

const login = async (page) => {
  await page.goto(`${BASE_URL}/login?e2e=${Date.now()}`, {
    waitUntil: 'domcontentloaded',
  });

  await page.getByLabel('Email address').fill(ADMIN_EMAIL);
  await page.locator('#password').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Log in' }).click();

  await page.waitForURL(/\/(dashboard|editor|quote-editor)/, {
    timeout: 120_000,
  });
};

const routeContextFor = ({
  pathname,
  templateId = null,
  templateRevision = null,
  boardTypeKey = null,
  boardStyleKey = null,
  boardSizeKey = null,
  slideId = null,
}) => ({
  pathname,
  templateId: templateId === null ? null : String(templateId),
  templateRevision: templateRevision === null ? null : String(templateRevision),
  boardTypeKey: boardTypeKey === null ? null : String(boardTypeKey),
  boardStyleKey: boardStyleKey === null ? null : String(boardStyleKey),
  boardSizeKey: boardSizeKey === null ? null : String(boardSizeKey),
  slideId: slideId === null ? null : String(slideId),
});

const seedHistorySnapshot = async (page, canvasJson, routeContext) => {
  await page.evaluate(
    async ({ key, historyEntry, contextValue }) => {
      window.localStorage.setItem(
        key,
        JSON.stringify({
          history: [historyEntry],
          historyIndex: 0,
          routeContext: contextValue,
        }),
      );
    },
    {
      key: HISTORY_STORAGE_KEY,
      historyEntry: JSON.stringify(canvasJson),
      contextValue: routeContext,
    },
  );
};

const mutateHistoryEntryMarker = (snapshot, marker) => {
  const clone = JSON.parse(JSON.stringify(snapshot?.canvasJson || snapshot || null));
  const canvasObjects = Array.isArray(clone?.objects) ? clone.objects : [];
  const textObject = canvasObjects.find((object) => typeof object?.text === 'string');

  assert.ok(textObject, 'Expected a text object in the session snapshot.');

  textObject.text = marker;

  return clone;
};

const expectMarkerPresent = async (page, marker) => {
  await page.waitForFunction(
    (expectedMarker) => {
      const snapshot = window.__creativeHonourEditorAiBridge?.getSessionSnapshot?.();

      return Boolean(JSON.stringify(snapshot || {}).includes(expectedMarker));
    },
    marker,
    { timeout: 120_000 },
  );
};

const expectMarkerAbsent = async (page, marker) => {
  await page.waitForTimeout(1500);
  const snapshot = await getSnapshot(page);
  assert.ok(
    !JSON.stringify(snapshot || {}).includes(marker),
    `Did not expect to find marker "${marker}" in the restored snapshot.`,
  );
};

const getFirstTemplateId = async (page) => {
  const templates = await page.evaluate(async () => {
    const response = await fetch('/editor/library/templates', {
      credentials: 'same-origin',
      headers: {
        Accept: 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
    });

    const payload = await response.json();

    return Array.isArray(payload?.data) ? payload.data : [];
  });

  assert.ok(templates.length > 0, 'Expected at least one editable template.');

  return templates[0].id;
};

const getTemplateContext = async (page) =>
  page.evaluate(() => {
    const template = window.EDITOR_APP_CONFIG?.initialTemplate || null;

    return {
      templateRevision: template?.updated_at || null,
      boardTypeKey: template?.board_type_key || null,
      boardStyleKey: template?.board_style_key || null,
      boardSizeKey: template?.board_size_key || null,
    };
  });

const createSlide = async (page, templateId, slideName) => {
  const currentUserId = await page.evaluate(() => window.EDITOR_APP_CONFIG?.currentUser?.id || null);
  assert.ok(currentUserId, 'Expected the editor config to expose the current user id.');

  const response = await postJson(page, '/slides', {
    user_id: currentUserId,
    template_id: templateId,
    name: slideName,
    duration: 30,
    slide_payload: JSON.stringify({
      objects: [
        {
          type: 'text',
          name: 'slide-marker',
          text: slideName,
          left: 100,
          top: 100,
          width: 500,
          height: 60,
          fill: '#000000',
        },
      ],
    }),
  });

  assert.equal(response.status, 302, 'Expected the slide create request to redirect.');

  await page.goto(`${BASE_URL}/slides?e2e=${Date.now()}`, {
    waitUntil: 'domcontentloaded',
  });

  const pageData = await page.locator('#app').getAttribute('data-page');
  const inertiaPage = JSON.parse(pageData || '{}');
  const slides = Array.isArray(inertiaPage?.props?.slides) ? inertiaPage.props.slides : [];
  const createdSlide = slides.find((slide) => slide?.name === slideName);

  assert.ok(createdSlide, 'Expected the newly created slide to appear in the slide list.');

  return createdSlide.id;
};

const openEditorRoute = async (page, url) => {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await waitForBridge(page);
  await waitForSnapshot(page);
};

async function main() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1600, height: 1000 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();

  try {
    console.log('[login]');
    await login(page);

    console.log('[template route]');
    await openEditorRoute(page, `${BASE_URL}/editor?e2e=${Date.now()}`);
    const templateId = await getFirstTemplateId(page);
    const currentUserId = await page.evaluate(() => window.EDITOR_APP_CONFIG?.currentUser?.id || null);
    assert.ok(currentUserId, 'Expected a signed-in user id.');

    console.log('[edit route capture]');
    const editRouteUrl = `${BASE_URL}/editor/templates/${templateId}/edit?e2e=${Date.now()}`;
    await openEditorRoute(page, editRouteUrl);
    await waitForTextSnapshot(page);
    const templateContext = await getTemplateContext(page);
    const editSnapshot = await getSnapshot(page);
    const editMarker = `edit-route-marker-${Date.now()}`;
    const mutatedEditSnapshot = mutateHistoryEntryMarker(editSnapshot, editMarker);

    await seedHistorySnapshot(
      page,
      mutatedEditSnapshot,
      routeContextFor({
        pathname: `/editor/templates/${templateId}/edit`,
        templateId,
        templateRevision: templateContext.templateRevision,
        boardTypeKey: templateContext.boardTypeKey,
        boardStyleKey: templateContext.boardStyleKey,
        boardSizeKey: templateContext.boardSizeKey,
      }),
    );

    console.log('[edit route restore]');
    await openEditorRoute(page, `${BASE_URL}/editor/templates/${templateId}/edit?e2e=${Date.now()}`);
    await expectMarkerPresent(page, editMarker);

    await seedHistorySnapshot(
      page,
      mutatedEditSnapshot,
      routeContextFor({
        pathname: `/editor/templates/${templateId}/edit`,
        templateId,
        templateRevision: templateContext.templateRevision,
        boardTypeKey: templateContext.boardTypeKey,
        boardStyleKey: templateContext.boardStyleKey,
        boardSizeKey: templateContext.boardSizeKey,
      }),
    );

    console.log('[edit route create mismatch]');
    await openEditorRoute(page, `${BASE_URL}/editor/templates/create?e2e=${Date.now()}`);
    await expectMarkerAbsent(page, editMarker);

    console.log('[edit route revision mismatch]');
    await seedHistorySnapshot(
      page,
      mutatedEditSnapshot,
      routeContextFor({
        pathname: `/editor/templates/${templateId}/edit`,
        templateId,
        templateRevision: 'stale-template-revision',
        boardTypeKey: templateContext.boardTypeKey,
        boardStyleKey: templateContext.boardStyleKey,
        boardSizeKey: templateContext.boardSizeKey,
      }),
    );

    await openEditorRoute(page, `${BASE_URL}/editor/templates/${templateId}/edit?e2e=${Date.now()}`);
    await expectMarkerAbsent(page, editMarker);

    console.log('[slide create]');
    const slideName = `Route Context Slide ${Date.now()}`;
    const slideId = await createSlide(page, templateId, slideName);
    const slideRouteUrl = `${BASE_URL}/editor?slide=${slideId}&e2e=${Date.now()}`;

    console.log('[slide route capture]');
    await openEditorRoute(page, slideRouteUrl);
    await waitForTextSnapshot(page);
    const slideSnapshot = await getSnapshot(page);
    const slideMarker = `slide-route-marker-${Date.now()}`;
    const mutatedSlideSnapshot = mutateHistoryEntryMarker(slideSnapshot, slideMarker);

    await seedHistorySnapshot(
      page,
      mutatedSlideSnapshot,
      routeContextFor({
        pathname: '/editor',
        slideId,
      }),
    );

    console.log('[slide route restore]');
    await openEditorRoute(page, `${BASE_URL}/editor?slide=${slideId}&e2e=${Date.now()}`);
    await expectMarkerPresent(page, slideMarker);

    console.log('[slide route base mismatch]');
    await seedHistorySnapshot(
      page,
      mutatedSlideSnapshot,
      routeContextFor({
        pathname: '/editor',
        slideId,
      }),
    );

    console.log('[base mismatch check]');
    await openEditorRoute(page, `${BASE_URL}/editor?e2e=${Date.now()}`);
    await expectMarkerAbsent(page, slideMarker);

    const baseMarkerPrompt = `Create a board for route-context test ${Date.now()}`;
    console.log('[base route prompt]');
    await openEditorRoute(page, `${BASE_URL}/editor?e2e=${Date.now()}`);
    const promptBox = page.getByPlaceholder('Describe the board change you want...');
    await promptBox.fill(baseMarkerPrompt);
    await page.getByRole('button', { name: 'Update board' }).click();

    console.log('[base route wait]');
    await page.waitForFunction(
      () => {
        const snapshot = window.__creativeHonourEditorAiBridge?.getSessionSnapshot?.();

        return Boolean(
          snapshot &&
          Array.isArray(snapshot?.canvasJson?.objects) &&
          snapshot.canvasJson.objects.some((object) => typeof object?.text === 'string'),
        );
      },
      undefined,
      { timeout: 120_000 },
    );

    console.log('[base route capture]');
    await waitForTextSnapshot(page);
    const baseSnapshot = await getSnapshot(page);
    const baseMarker = `base-route-marker-${Date.now()}`;
    const mutatedBaseSnapshot = mutateHistoryEntryMarker(baseSnapshot, baseMarker);

    console.log('[base route restore]');
    await seedHistorySnapshot(
      page,
      mutatedBaseSnapshot,
      routeContextFor({
        pathname: '/editor',
      }),
    );

    console.log('[base route mismatch]');
    await openEditorRoute(page, `${BASE_URL}/editor?e2e=${Date.now()}`);
    await expectMarkerPresent(page, baseMarker);

    console.log('[create route mismatch]');
    await seedHistorySnapshot(
      page,
      mutatedBaseSnapshot,
      routeContextFor({
        pathname: '/editor',
      }),
    );

    await openEditorRoute(page, `${BASE_URL}/editor/templates/create?e2e=${Date.now()}`);
    await expectMarkerAbsent(page, baseMarker);

    console.log('PASS: route-context restore only applies when the route context matches.');
  } finally {
    await context.close();
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
