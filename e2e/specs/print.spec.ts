import { test, expect } from '@playwright/test';
import { start, open, fx, btn } from '../helpers';

test.beforeEach(async ({ page }) => {
    await start(page);
    await page.evaluate(() => {
        (window as any).print = () => {
            (window as any).__print = {
                printing: document.body.classList.contains('hdv-printing'),
                pages: document.querySelectorAll('.hdv-print-page').length,
                bg: getComputedStyle(document.querySelector('.hdv-print-page')!).backgroundColor,
                transform: (document.querySelector('.hdv-print-page .hdv-host') as HTMLElement).style.transform,
            };
        };
    });
});

test('print builds one sheet per page, then cleans up', async ({ page }) => {
    await open(page, { url: fx('sample.pdf') });
    await btn(page, 'Print').click();
    await page.waitForFunction(() => (window as any).__print);
    const p = await page.evaluate(() => (window as any).__print);
    expect(p).toMatchObject({ printing: true, pages: 3 });
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    await expect(page.locator('.hdv-print-root')).toHaveCount(0);
    expect(await page.evaluate(() => document.body.classList.contains('hdv-printing'))).toBe(false);
});

test('pages print white in dark theme and keep rotation', async ({ page }) => {
    await open(page, { url: fx('sample.pdf'), attrs: { theme: 'dark' } });
    await btn(page, 'Rotate clockwise').click();
    await page.emulateMedia({ media: 'print' });
    await btn(page, 'Print').click();
    await page.waitForFunction(() => (window as any).__print);
    const p = await page.evaluate(() => (window as any).__print);
    expect(p.bg).toBe('rgb(255, 255, 255)');
    expect(p.transform).toContain('rotate(90deg)');
});

test('other formats print too', async ({ page }) => {
    for (const [f, n] of [['sample.xlsx', 2], ['sample.png', 1]] as const) {
        await open(page, { url: fx(f) });
        await page.evaluate(() => { (window as any).__print = undefined; });
        await btn(page, 'Print').click();
        await page.waitForFunction(() => (window as any).__print);
        expect((await page.evaluate(() => (window as any).__print)).pages).toBe(n);
        await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    }
});