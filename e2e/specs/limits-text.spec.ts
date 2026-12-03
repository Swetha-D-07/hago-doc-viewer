import { test, expect } from '@playwright/test';
import { start, open, fx, events } from '../helpers';

test.beforeEach(({ page }) => start(page));

test('maxFileSize: URL and Blob are refused with real sizes', async ({ page }) => {
    await open(page, { url: fx('sample.pdf'), attrs: { 'max-file-size': '1000' } });
    await expect(page.locator('.hdv-empty-title')).toHaveText('This file is too large to preview');
    await expect(page.locator('.hdv-empty-text')).toContainText('limited to');
    expect((await events(page))[0].detail.kind).toBe('tooLarge');

    await open(page, { url: fx('sample.pdf'), as: 'blob', mime: 'application/pdf', attrs: { 'max-file-size': '1000' } });
    await expect(page.locator('.hdv-empty-title')).toHaveText('This file is too large to preview');
});

test('maxFileSize: a big enough limit opens normally', async ({ page }) => {
    await open(page, { url: fx('sample.pdf'), attrs: { 'max-file-size': String(50 * 1024 * 1024) } });
    await expect(page.locator('.hdv-slot')).toHaveCount(3);
});

test('encodings: UTF-8, UTF-16 BOM, Windows-1252', async ({ page }) => {
    for (const [f, text] of [['utf8.txt', 'café naïve'], ['utf16.txt', 'café naïve'], ['win1252.txt', 'café']]) {
        await open(page, { url: fx(f) });
        await expect(page.locator('.hdv-slot').first()).toContainText(text);
    }
});

test('forced text-encoding wins', async ({ page }) => {
    await open(page, { url: fx('win1252.txt'), attrs: { 'text-encoding': 'iso-8859-2' } });
    await expect(page.locator('.hdv-slot').first()).toContainText('caf'); // decoded with the forced charset
});

test('RTL: Arabic line sits to the right of the English line', async ({ page }) => {
    await open(page, { url: fx('rtl.txt') });
    const x = (i: number) => page.locator('.hdv-slot div[dir]').nth(i).evaluate((row) => {
        const r = document.createRange(); r.selectNodeContents(row); return r.getBoundingClientRect().left;
    });
    expect(await x(0)).toBeGreaterThan(await x(1));
});