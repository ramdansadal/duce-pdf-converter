import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const model = JSON.parse(readFileSync(new URL('../data/campus-model.json', import.meta.url), 'utf8'));

async function openViewer(page, path = '/?debug=1') {
  const errors = [];
  const warnings = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
    if (message.type() === 'warning') warnings.push(message.text());
  });
  await page.goto(path, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => Boolean(window.__DUCE_3D__));
  await expect(page.locator('#loading')).toBeHidden();
  await expect(page.locator('#fatal-error')).toBeHidden();
  await expect(page.locator('canvas')).toBeVisible();
  return { errors, warnings };
}

function maximumAbsolute(bounds) {
  return Math.max(
    Math.abs(bounds.minX), Math.abs(bounds.maxX),
    Math.abs(bounds.minY), Math.abs(bounds.maxY),
  );
}

async function expectFitted(page) {
  const bounds = await page.evaluate(() => window.__DUCE_3D__.getFitBounds());
  expect(maximumAbsolute(bounds)).toBeLessThanOrEqual(0.86);
  expect(Math.abs((bounds.minX + bounds.maxX) / 2)).toBeLessThan(0.06);
  expect(Math.abs((bounds.minY + bounds.maxY) / 2)).toBeLessThan(0.06);
}

test('desktop renders only local data with the reviewed layer counts', async ({ page }) => {
  const externalRequests = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (['http:', 'https:'].includes(url.protocol) && !['127.0.0.1', 'localhost'].includes(url.hostname)) {
      externalRequests.push(request.url());
    }
  });
  const { errors, warnings } = await openViewer(page);
  const state = await page.evaluate(() => window.__DUCE_3D__.getState());
  expect(state.strictCount).toBe(95);
  expect(state.crossingCount).toBe(2);
  expect(state.crossingVisible).toBe(false);
  expect(state.microsoftLines).toBe(61);
  expect(state.microsoftVisible).toBe(false);
  expect(state.labels).toBe(4);
  expect(state.renderer.triangles).toBeGreaterThan(0);
  await expectFitted(page);
  expect(externalRequests).toEqual([]);
  expect(errors).toEqual([]);
  expect(warnings).toEqual([]);
});

test('selection, height modes, scale, review layers and top view work together', async ({ page }) => {
  const { errors } = await openViewer(page);
  await page.evaluate(() => window.__DUCE_3D__.selectBuilding('way/365657097'));
  await expect(page.locator('#building-card')).toBeVisible();
  await expect(page.locator('#building-content')).toContainText('Duce hall');
  await expect(page.locator('#building-content')).toContainText('21 m');
  await expect(page.locator('#building-content')).toContainText('not a measured roof');

  await page.locator('.segment').filter({ hasText: 'Uniform 6 m' }).click();
  expect(await page.evaluate(() => window.__DUCE_3D__.getState().mode)).toBe('uniform');
  await expect(page.locator('#building-content')).toContainText('Uniform 6 m is a layout display device');
  await page.locator('#vertical-scale').evaluate((element) => {
    element.value = '1.5';
    element.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await expect(page.locator('#vertical-scale-output')).toHaveText('×1.5');

  await page.locator('#toggle-crossing').check();
  await page.locator('#toggle-microsoft').check();
  const layered = await page.evaluate(() => window.__DUCE_3D__.getState());
  expect(layered.crossingVisible).toBe(true);
  expect(layered.microsoftVisible).toBe(true);
  await expect(page.locator('#feature-count')).toContainText('+2 crossing review');
  await expect(page.locator('#feature-count')).toContainText('61 Microsoft outlines');

  await page.locator('#top-view').click();
  await expectFitted(page);
  await page.locator('.segment').filter({ hasText: 'Model sample' }).click();
  const zero = model.buildings.find((building) => building.sample.heightM === 0);
  await page.evaluate((id) => window.__DUCE_3D__.selectBuilding(id), zero.id);
  await expect(page.locator('#building-content')).toContainText('Zero → unknown');
  await expect(page.locator('#building-content')).toContainText('0.12 m grey slab');
  await expect(page.locator('.detail-list dd').first()).toHaveText('0.12 m → 0.18 m scaled');
  expect(errors).toEqual([]);
});

test('GLB download is valid glTF 2.0 and retains schematic provenance', async ({ page }, testInfo) => {
  const { errors, warnings } = await openViewer(page);
  await page.locator('#toggle-crossing').check();
  await page.locator('#toggle-microsoft').check();
  const downloadPromise = page.waitForEvent('download', { timeout: 120_000 });
  await page.locator('#export-glb').click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toContain('duce-changombe-schematic-sample');
  const path = testInfo.outputPath('campus.glb');
  await download.saveAs(path);
  const buffer = readFileSync(path);
  expect(buffer.subarray(0, 4).toString('ascii')).toBe('glTF');
  expect(buffer.readUInt32LE(4)).toBe(2);
  expect(buffer.readUInt32LE(8)).toBe(buffer.length);
  expect(buffer.readUInt32LE(16)).toBe(0x4e4f534a);
  const jsonLength = buffer.readUInt32LE(12);
  const gltf = JSON.parse(buffer.subarray(20, 20 + jsonLength).toString('utf8'));
  expect(gltf.asset.version).toBe('2.0');
  expect(gltf.nodes.length).toBeGreaterThan(0);
  expect(gltf.meshes.length).toBeGreaterThan(0);
  expect(gltf.extensionsUsed).toContain('KHR_materials_unlit');
  const root = gltf.nodes.find((node) => node.name === 'DUCE_CHANGOMBE_SCHEMATIC_NOT_SURVEYED');
  expect(root.extras.status).toContain('NOT_SURVEYED');
  expect(root.extras.heightMode).toBe('sample');
  expect(root.extras.crossingReviewVisible).toBe(true);
  expect(root.extras.microsoftComparisonVisible).toBe(true);
  expect(root.extras.warning).toContain('Not surveyed or accuracy-validated');
  expect(root.extras.sources.osm.attribution).toContain('OpenStreetMap');
  expect(errors).toEqual([]);
  expect(warnings).toEqual([]);
});

test('mobile framing, labels, controls and details remain usable', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  const { errors } = await openViewer(page);
  await expect(page.locator('#sidebar-open')).toBeVisible();
  await expectFitted(page);

  const assertLabelsInside = async () => {
    const rectangles = await page.locator('.building-label:visible').evaluateAll((elements) =>
      elements.map((element) => {
        const rect = element.getBoundingClientRect();
        return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom };
      }),
    );
    expect(rectangles.length).toBe(4);
    for (const rect of rectangles) {
      expect(rect.left).toBeGreaterThanOrEqual(0);
      expect(rect.right).toBeLessThanOrEqual(390);
      expect(rect.top).toBeGreaterThanOrEqual(0);
      expect(rect.bottom).toBeLessThanOrEqual(844);
    }
  };
  await assertLabelsInside();
  await page.locator('#sidebar-open').click();
  await expect(page.locator('#sidebar')).toHaveClass(/open/);
  await expect(page.locator('#sidebar-open')).toHaveAttribute('aria-expanded', 'true');
  await expect.poll(() => page.locator('#sidebar').evaluate((element) => element.getBoundingClientRect().x)).toBe(0);
  await page.locator('#sidebar-close').click();
  await expect(page.locator('#sidebar-open')).toHaveAttribute('aria-expanded', 'false');

  await page.evaluate(() => window.__DUCE_3D__.topView(false));
  await expectFitted(page);
  await assertLabelsInside();
  await page.evaluate(() => window.__DUCE_3D__.selectBuilding('way/365657097'));
  await expect(page.locator('#building-card')).toBeVisible();
  await expect(page.locator('#building-content')).toContainText('Duce hall');
  await page.locator('#close-building').click();
  await expect(page.locator('#building-card')).toBeHidden();
  expect(errors).toEqual([]);
  await context.close();
});
