import { test, expect } from '@playwright/test';
import { start, open, fx, btn, zoomValue } from '../helpers';

test.beforeEach(({ page }) => start(page));

const count = (page: any) => page.locator('.hdv-search-count');
const search = async (page: any, q: string) => {
    await btn(page, 'Search (Ctrl+F)').click();
    await page.locator('.hdv-search-input').fill(q);
};

test('PDF: selectable text layer', async ({ page }) => {
    await open(page, { url: fx('sample.pdf') });
    await expect(page.locator('.textLayer span').first()).toBeAttached();
    await expect(page.locator('.textLayer').first()).toContainText('hello');
});

test('PDF search: count, next, previous, highlight, close', async ({ page }) => {
    await open(page, { url: fx('sample.pdf') });
    await search(page, 'needle');
    await expect(count(page)).toHaveText('1 / 3');
    await page.locator('.hdv-search-input').press('Enter');
    await expect(count(page)).toHaveText('2 / 3');
    await page.locator('.hdv-search-input').press('Shift+Enter');
    await expect(count(page)).toHaveText('1 / 3');
    expect(await page.evaluate(() => (CSS as any).highlights?.has('hdv-search-current'))).toBe(true);
    await page.locator('.hdv-search-input').press('Escape');
    await expect(page.locator('.hdv-searchbar')).toBeHidden();
    expect(await page.evaluate(() => (CSS as any).highlights?.has('hdv-search-current'))).toBe(false);
});

test('search: no results, and case-insensitive', async ({ page }) => {
    await open(page, { url: fx('sample.pdf') });
    await search(page, 'zzzz');
    await expect(count(page)).toHaveText('No results');
    await page.locator('.hdv-search-input').fill('NEEDLE');
    await expect(count(page)).toHaveText('1 / 3');
});

test('search works on text, DOCX and XLSX', async ({ page }) => {
    for (const [f, n] of [['sample.txt', '1 / 3'], ['sample.docx', '1 / 1'], ['sample.xlsx', '1 / 1']] as const) {
        await open(page, { url: fx(f) });
        await search(page, 'needle');
        await expect(count(page)).toHaveText(n);
    }
});

test('images have no search button', async ({ page }) => {
    await open(page, { url: fx('sample.png') });
    await expect(btn(page, 'Search (Ctrl+F)')).toHaveCount(0);
});

test('Ctrl+F opens the viewer search when the viewer has focus', async ({ page }) => {
    await open(page, { url: fx('sample.pdf') });
    await page.locator('.hdv-stage').click({ position: { x: 20, y: 20 } });
    await page.keyboard.press('Control+f');
    await expect(page.locator('.hdv-searchbar')).toBeVisible();
});

test('Ctrl + wheel zooms the page', async ({ page }) => {
    await open(page, { url: fx('sample.pdf') });
    const before = await zoomValue(page);
    await page.mouse.move(640, 400);
    await page.keyboard.down('Control');
    await page.mouse.wheel(0, -400);
    await page.keyboard.up('Control');
    await expect.poll(() => zoomValue(page)).toBeGreaterThan(before);
});