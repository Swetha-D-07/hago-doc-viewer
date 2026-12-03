import { test, expect } from '@playwright/test';
import { start, open, fx, btn, events } from '../helpers';

test.beforeEach(({ page }) => start(page));

test('loaded carries page count and type', async ({ page }) => {
    await open(page, { url: fx('sample.pdf') });
    const ev = (await events(page)).filter((e) => e.name === 'hago-loaded');
    expect(ev).toHaveLength(1);
    expect(ev[0].detail).toMatchObject({ pageCount: 3, mimeType: 'application/pdf' });
});

test('pageChange fires on next, not on the first open', async ({ page }) => {
    await open(page, { url: fx('sample.pdf') });
    expect((await events(page)).filter((e) => e.name === 'hago-pagechange')).toHaveLength(0);
    await btn(page, 'Next page').click();
    const ev = (await events(page)).filter((e) => e.name === 'hago-pagechange');
    expect(ev.at(-1)!.detail).toEqual({ page: 2, pageCount: 3 });
});

test('error carries a kind for each failure type', async ({ page }) => {
    const cases: [Record<string, unknown>, string][] = [
        [{ as: 'blob', bytes: [] }, 'empty'],
        [{ url: fx('sample.zip') }, 'unsupported'],
        [{ url: fx('corrupt.pdf') }, 'error'],
        [{ url: fx('sample.pdf'), attrs: { 'max-file-size': '10' } }, 'tooLarge'],
    ];
    for (const [o, kind] of cases) {
        await open(page, o);
        expect((await events(page)).find((e) => e.name === 'hago-error')!.detail.kind).toBe(kind);
    }
});

test('a listener that throws does not break the viewer', async ({ page }) => {
    await start(page);
    await page.evaluate(() => { (window as any).__boom = true; });
    await open(page, { url: fx('sample.pdf') });
    await page.locator('#v').evaluate((v) => v.addEventListener('hago-pagechange', () => { throw new Error('boom'); }));
    await btn(page, 'Next page').click();
    await expect(page.locator('.hdv-page-input')).toHaveValue('2');
});