import { test, expect } from '@playwright/test';
import { start, open, fx, btn, zoomValue } from '../helpers';

test.beforeEach(async ({ page }) => {
    await start(page);
    await open(page, { url: fx('sample.pdf') });
    await expect(page.locator('.hdv-slot canvas').first()).toBeVisible();
});

test('next, previous and typing a page number', async ({ page }) => {
    const input = page.locator('.hdv-page-input');
    await btn(page, 'Next page').click();
    await expect(input).toHaveValue('2');
    await btn(page, 'Previous page').click();
    await expect(input).toHaveValue('1');
    await input.fill('3'); await input.press('Enter');
    await expect(input).toHaveValue('3');
    await expect(btn(page, 'Next page')).toBeDisabled();
});

test('scrolling updates the page number', async ({ page }) => {
    await page.locator('.hdv-stage').evaluate((s) => (s.scrollTop = s.scrollHeight));
    await expect(page.locator('.hdv-page-input')).toHaveValue('3');
});

test('scroll view vs page view', async ({ page }) => {
    await btn(page, 'Page view (one page at a time)').click();
    await expect(page.locator('.hdv-slot:not([hidden])')).toHaveCount(1);
    await btn(page, 'Next page').click();
    await expect(page.locator('.hdv-page-input')).toHaveValue('2');
    await expect(page.locator('.hdv-slot:not([hidden])')).toHaveCount(1);
    await btn(page, 'Scroll view (all pages)').click();
    await expect(page.locator('.hdv-slot:not([hidden])')).toHaveCount(3);
});

test('page view fits the whole page (nothing cut)', async ({ page }) => {
    await btn(page, 'Page view (one page at a time)').click();
    const stage = (await page.locator('.hdv-stage').boundingBox())!;
    const slot = (await page.locator('.hdv-slot:not([hidden])').boundingBox())!;
    expect(slot.height).toBeLessThanOrEqual(stage.height);
    expect(slot.width).toBeLessThanOrEqual(stage.width);
});

test('zoom in, zoom out, fit', async ({ page }) => {
    const start100 = await zoomValue(page);
    await btn(page, 'Zoom in').click();
    expect(await zoomValue(page)).toBeGreaterThan(start100);
    await btn(page, 'Zoom out').click(); await btn(page, 'Zoom out').click();
    expect(await zoomValue(page)).toBeLessThan(start100);
    await page.locator('.hdv-zoom-label').click();
    expect(await zoomValue(page)).toBeGreaterThan(0);
});

test('rotate turns a portrait page sideways without clipping', async ({ page }) => {
    const before = (await page.locator('.hdv-slot').first().boundingBox())!;
    expect(before.height).toBeGreaterThan(before.width);
    await btn(page, 'Rotate clockwise').click();
    const after = (await page.locator('.hdv-slot').first().boundingBox())!;
    expect(after.width).toBeGreaterThan(after.height);
});

test('sidebar thumbnails and toggle', async ({ page }) => {
    await expect(page.locator('.hdv-sidebar')).toBeVisible();
    await expect(page.locator('.hdv-thumb')).toHaveCount(3);
    await page.locator('.hdv-thumb').nth(2).click();
    await expect(page.locator('.hdv-page-input')).toHaveValue('3');
    await btn(page, 'Toggle sidebar').click();
    await expect(page.locator('.hdv-sidebar')).toBeHidden();
});

test('download saves the original with its name', async ({ page }) => {
    await open(page, { url: fx('sample.pdf'), as: 'blob', attrs: { 'file-name': 'report.pdf' } });
    const [dl] = await Promise.all([page.waitForEvent('download'), btn(page, 'Download').click()]);
    expect(dl.suggestedFilename()).toBe('report.pdf');
});

test('layout: navigation centred, theme buttons at the far right', async ({ page }) => {
    const bar = (await page.locator('.hdv-toolbar').boundingBox())!;
    const mid = (await page.locator('.hdv-center').boundingBox())!;
    expect(Math.abs(mid.x + mid.width / 2 - (bar.x + bar.width / 2))).toBeLessThan(40);
    const dark = (await btn(page, 'Theme: dark').boundingBox())!;
    expect(dark.x).toBeGreaterThan(bar.x + bar.width - 80);
});

test('same toolbar on other formats', async ({ page }) => {
    for (const f of ['sample.docx', 'sample.xlsx', 'sample.txt', 'sample.png']) {
        await open(page, { url: fx(f) });
        await expect(btn(page, 'Zoom in')).toBeVisible();
        await expect(btn(page, 'Rotate clockwise')).toBeVisible();
        await expect(btn(page, 'Download')).toBeVisible();
    }
});