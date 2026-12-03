import { test, expect } from '@playwright/test';
import { start, open, fx, btn, events } from '../helpers';

const bar = (page: any) => page.locator('.hdv-toolbar').evaluate((e: any) => getComputedStyle(e).backgroundColor);

test.beforeEach(({ page }) => start(page));

test('default follows the device: light then dark', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await open(page, { url: fx('sample.pdf') });
    expect(await bar(page)).toBe('rgb(255, 255, 255)');
    await page.emulateMedia({ colorScheme: 'dark' });
    expect(await bar(page)).toBe('rgb(43, 47, 54)');
});

test('light and dark buttons override the device', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await open(page, { url: fx('sample.pdf') });
    await btn(page, 'Theme: light').click();
    expect(await bar(page)).toBe('rgb(255, 255, 255)');
    await btn(page, 'Theme: dark').click();
    await expect(page.locator('.hdv-root')).toHaveAttribute('data-theme', 'dark');
});

test('theme attribute sets the start theme; pages stay white', async ({ page }) => {
    await open(page, { url: fx('sample.pdf'), attrs: { theme: 'dark' } });
    await expect(page.locator('.hdv-root')).toHaveAttribute('data-theme', 'dark');
    const bg = await page.locator('.hdv-slot').first().evaluate((e) => getComputedStyle(e).backgroundColor);
    expect(bg).toBe('rgb(255, 255, 255)');
});

test('user click rings themeChange; setting the attribute does not', async ({ page }) => {
    await open(page, { url: fx('sample.pdf') });
    await btn(page, 'Theme: dark').click();
    expect((await events(page)).filter((e) => e.name === 'hago-themechange')).toHaveLength(1);
    await page.locator('#v').evaluate((v) => v.setAttribute('theme', 'light'));
    await page.waitForTimeout(300);
    expect((await events(page)).filter((e) => e.name === 'hago-themechange')).toHaveLength(1);
    await expect(page.locator('.hdv-root')).toHaveAttribute('data-theme', 'light');
});

test('the message screens have the theme switcher too', async ({ page }) => {
    await open(page, { url: fx('sample.zip') });
    await btn(page, 'Theme: dark').click();
    await expect(page.locator('.hdv-root')).toHaveAttribute('data-theme', 'dark');
});