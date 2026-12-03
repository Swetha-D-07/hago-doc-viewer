import { test, expect } from '@playwright/test';
import { start, open, fx, btn } from '../helpers';

test.describe('phone 375x667', () => {
    test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true });
    test.beforeEach(async ({ page }) => { await start(page); await open(page, { url: fx('sample.pdf') }); });

    test('compact toolbar with three-dots menu', async ({ page }) => {
        await expect(page.locator('.hdv-more')).toBeVisible();
        await expect(btn(page, 'Print')).toBeHidden();
        await expect(btn(page, 'Rotate clockwise')).toBeHidden();
        await expect(btn(page, 'Zoom in')).toBeVisible();
        await expect(page.locator('.hdv-page-input')).toBeVisible();
        await expect(page.locator('.hdv-sidebar')).toBeHidden();
    });

    test('toolbar fits on one row inside the screen', async ({ page }) => {
        const bar = (await page.locator('.hdv-toolbar').boundingBox())!;
        expect(bar.height).toBeLessThan(60);
        const more = (await btn(page, 'More options').boundingBox())!;
        expect(more.x + more.width).toBeLessThanOrEqual(375);
    });

    test('menu lists every moved action', async ({ page }) => {
        await btn(page, 'More options').click();
        for (const name of ['Scroll view', 'Page view', 'Rotate', 'Fit to screen', 'Print', 'Download', 'Default', 'Light', 'Dark']) {
            await expect(page.locator('.hdv-menu-item', { hasText: new RegExp(`^${name}$`) })).toBeVisible();
        }
    });

    test('menu actions work and close the menu', async ({ page }) => {
        await btn(page, 'More options').click();
        await page.locator('.hdv-menu-item', { hasText: /^Page view$/ }).click();
        await expect(page.locator('.hdv-menu')).toBeHidden();
        await expect(page.locator('.hdv-slot:not([hidden])')).toHaveCount(1);
        await btn(page, 'More options').click();
        await page.locator('.hdv-menu-item', { hasText: /^Dark$/ }).click();
        await expect(page.locator('.hdv-root')).toHaveAttribute('data-theme', 'dark');
    });

    test('Esc and outside tap close the menu', async ({ page }) => {
        await btn(page, 'More options').click();
        await page.keyboard.press('Escape');
        await expect(page.locator('.hdv-menu')).toBeHidden();
        await btn(page, 'More options').click();
        await page.locator('.hdv-stage').tap({ position: { x: 20, y: 200 } });
        await expect(page.locator('.hdv-menu')).toBeHidden();
    });

    test('page fits the width (nothing cut sideways)', async ({ page }) => {
        const slot = (await page.locator('.hdv-slot').first().boundingBox())!;
        expect(slot.x + slot.width).toBeLessThanOrEqual(376);
    });

    test('sidebar opens as an overlay and closes after choosing a page', async ({ page }) => {
        await btn(page, 'Toggle sidebar').click();
        await expect(page.locator('.hdv-sidebar')).toBeVisible();
        await page.locator('.hdv-thumb').nth(1).click();
        await expect(page.locator('.hdv-sidebar')).toBeHidden();
        await expect(page.locator('.hdv-page-input')).toHaveValue('2');
    });

    test('text pages narrow to the screen', async ({ page }) => {
        await open(page, { url: fx('sample.txt') });
        const slot = (await page.locator('.hdv-slot').first().boundingBox())!;
        expect(slot.x + slot.width).toBeLessThanOrEqual(376);
    });
});

test.describe('tablet landscape / laptop', () => {
    test.use({ viewport: { width: 1024, height: 600 } });
    test('full toolbar, no dots, sidebar beside the pages', async ({ page }) => {
        await start(page); await open(page, { url: fx('sample.pdf') });
        await expect(page.locator('.hdv-more')).toBeHidden();
        await expect(btn(page, 'Print')).toBeVisible();
        await expect(page.locator('.hdv-sidebar')).toBeVisible();
    });
});

test.describe('resizing', () => {
    test('toolbar re-flows live when the window narrows', async ({ page }) => {
        await start(page); await open(page, { url: fx('sample.pdf') });
        await expect(btn(page, 'Print')).toBeVisible();
        await page.setViewportSize({ width: 600, height: 700 });
        await expect(page.locator('.hdv-more')).toBeVisible();
        await page.setViewportSize({ width: 1280, height: 720 });
        await expect(page.locator('.hdv-more')).toBeHidden();
    });
});