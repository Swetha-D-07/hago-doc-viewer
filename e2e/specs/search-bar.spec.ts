import { test, expect, Page } from '@playwright/test';
import { start, open, fx, btn, zoomValue } from '../helpers';

const bar = (page: Page) => page.locator('.hdv-searchbar');
const openSearch = (page: Page) => btn(page, 'Search (Ctrl+F)').click();

/** Is the element at the centre of `target` really `target` (or inside it), i.e. not covered? */
const onTop = (page: Page, selector: string) =>
    page.locator(selector).first().evaluate((el) => {
        const r = el.getBoundingClientRect();
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return !!hit && el.contains(hit);
    });

test.describe('desktop', () => {
    test.beforeEach(async ({ page }) => {
        await start(page);
        await open(page, { url: fx('sample.pdf') });
        await expect(page.locator('.hdv-slot canvas').first()).toBeVisible();
    });

    test('hidden by default, and lives inside the page area, not between toolbar and pages', async ({ page }) => {
        await expect(bar(page)).toBeHidden();
        await expect(page.locator('.hdv-body > .hdv-searchbar')).toHaveCount(1);
        await expect(page.locator('.hdv-root > .hdv-searchbar')).toHaveCount(0);
    });

    test('floats at the top-right of the page area', async ({ page }) => {
        await openSearch(page);
        await expect(bar(page)).toBeVisible();
        expect(await bar(page).evaluate((e) => getComputedStyle(e).position)).toBe('absolute');

        const body = (await page.locator('.hdv-body').boundingBox())!;
        const b = (await bar(page).boundingBox())!;
        expect(Math.abs(b.y - (body.y + 8))).toBeLessThan(3);                    // top: 8px
        expect(Math.abs(body.x + body.width - (b.x + b.width) - 16)).toBeLessThan(3); // right: 16px
        expect(b.x).toBeGreaterThan(body.x + body.width / 2);                    // on the right half
    });

    test('opening it does not shift or resize anything else', async ({ page }) => {
        const toolbar = await page.locator('.hdv-toolbar').boundingBox();
        const stage = await page.locator('.hdv-stage').boundingBox();
        const slot = await page.locator('.hdv-slot').first().boundingBox();
        const zoom = await zoomValue(page);

        await openSearch(page);
        await expect(bar(page)).toBeVisible();

        expect(await page.locator('.hdv-toolbar').boundingBox()).toEqual(toolbar);
        expect(await page.locator('.hdv-stage').boundingBox()).toEqual(stage);
        expect(await page.locator('.hdv-slot').first().boundingBox()).toEqual(slot);
        expect(await zoomValue(page)).toBe(zoom); // no re-fit triggered by the bar
    });

    test('draws above the pages', async ({ page }) => {
        await openSearch(page);
        expect(await onTop(page, '.hdv-searchbar')).toBe(true);
        expect(await onTop(page, '.hdv-search-input')).toBe(true);
    });

    test('stays put while the pages scroll', async ({ page }) => {
        await openSearch(page);
        const before = await bar(page).boundingBox();
        await page.locator('.hdv-stage').evaluate((s) => (s.scrollTop = s.scrollHeight));
        await expect(page.locator('.hdv-page-input')).toHaveValue('3');
        expect(await bar(page).boundingBox()).toEqual(before);
    });

    test('input gets focus; Esc closes it and returns focus to the viewer', async ({ page }) => {
        await openSearch(page);
        await expect(page.locator('.hdv-search-input')).toBeFocused();
        await page.keyboard.press('Escape');
        await expect(bar(page)).toBeHidden();
        expect(await page.evaluate(() => !!document.querySelector('.hdv-root')?.contains(document.activeElement))).toBe(true);
    });

    test('the close button and the toolbar toggle both close it', async ({ page }) => {
        await openSearch(page);
        await page.locator('.hdv-searchbar button[title="Close search"]').click();
        await expect(bar(page)).toBeHidden();
        await openSearch(page);
        await openSearch(page);
        await expect(bar(page)).toBeHidden();
    });

    test('reopening keeps the last query selected', async ({ page }) => {
        await openSearch(page);
        await page.locator('.hdv-search-input').fill('needle');
        await page.keyboard.press('Escape');
        await openSearch(page);
        await expect(page.locator('.hdv-search-input')).toHaveValue('needle');
    });

    test('uses the toolbar colours in both themes', async ({ page }) => {
        await openSearch(page);
        const bg = () => bar(page).evaluate((e) => getComputedStyle(e).backgroundColor);
        await btn(page, 'Theme: light').click();
        expect(await bg()).toBe('rgb(255, 255, 255)');
        await btn(page, 'Theme: dark').click();
        expect(await bg()).toBe('rgb(43, 47, 54)');
    });

    test('works together with page view and keeps matches visible', async ({ page }) => {
        await btn(page, 'Page view (one page at a time)').click();
        await openSearch(page);
        await page.locator('.hdv-search-input').fill('needle');
        await expect(page.locator('.hdv-search-count')).toHaveText('1 / 3');
        await page.locator('.hdv-search-input').press('Enter');
        await expect(page.locator('.hdv-page-input')).toHaveValue('2');
        expect(await onTop(page, '.hdv-searchbar')).toBe(true);
    });

    test('stays inside the viewer when the window is narrowed while open', async ({ page }) => {
        await openSearch(page);
        await page.setViewportSize({ width: 500, height: 700 });
        const body = (await page.locator('.hdv-body').boundingBox())!;
        const b = (await bar(page).boundingBox())!;
        expect(b.x).toBeGreaterThanOrEqual(body.x);
        expect(b.x + b.width).toBeLessThanOrEqual(body.x + body.width);
    });

    test('a long query does not make the bar grow past its maximum width', async ({ page }) => {
        await openSearch(page);
        await page.locator('.hdv-search-input').fill('x'.repeat(200));
        expect((await page.locator('.hdv-search-input').boundingBox())!.width).toBeLessThanOrEqual(361);
    });
});

test.describe('phone 375x667', () => {
    test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true });

    test.beforeEach(async ({ page }) => {
        await start(page);
        await open(page, { url: fx('sample.pdf') });
        await expect(page.locator('.hdv-slot canvas').first()).toBeVisible();
    });

    // On a phone the toolbar has no Search button, so it is opened from the three-dots menu
    const openFromMenu = async (page: Page) => {
        await btn(page, 'More options').click();
        await page.locator('.hdv-menu-item', { hasText: /^Search$/ }).click();
    };

    test('opens from the menu, closes the menu, and fits inside the screen', async ({ page }) => {
        await openFromMenu(page);
        await expect(bar(page)).toBeVisible();
        await expect(page.locator('.hdv-menu')).toBeHidden();
        const b = (await bar(page).boundingBox())!;
        expect(b.x).toBeGreaterThanOrEqual(0);
        expect(b.x + b.width).toBeLessThanOrEqual(375);
    });

    test('does not push the toolbar or the page down', async ({ page }) => {
        const toolbar = await page.locator('.hdv-toolbar').boundingBox();
        const slot = await page.locator('.hdv-slot').first().boundingBox();
        await openFromMenu(page);
        expect(await page.locator('.hdv-toolbar').boundingBox()).toEqual(toolbar);
        expect(await page.locator('.hdv-slot').first().boundingBox()).toEqual(slot);
    });

    test('typing and stepping work with the large touch controls', async ({ page }) => {
        await openFromMenu(page);
        await page.locator('.hdv-search-input').fill('needle');
        await expect(page.locator('.hdv-search-count')).toHaveText('1 / 3');
        await page.locator('.hdv-searchbar button[title="Next match"]').tap();
        await expect(page.locator('.hdv-search-count')).toHaveText('2 / 3');
        // 16px text stops iOS from zooming in on focus
        expect(await page.locator('.hdv-search-input').evaluate((e) => getComputedStyle(e).fontSize)).toBe('16px');
    });

    test('sits above the overlay sidebar', async ({ page }) => {
        await btn(page, 'Toggle sidebar').click();
        await expect(page.locator('.hdv-sidebar')).toBeVisible();
        await openFromMenu(page);
        expect(await onTop(page, '.hdv-searchbar')).toBe(true);
    });

    test('the three-dots menu opens above the search bar', async ({ page }) => {
        await openFromMenu(page);
        await btn(page, 'More options').click();
        expect(await onTop(page, '.hdv-menu-item')).toBe(true);
    });

    test('stays usable after rotating the phone to landscape', async ({ page }) => {
        await openFromMenu(page);
        await page.setViewportSize({ width: 667, height: 375 });
        const b = (await bar(page).boundingBox())!;
        expect(b.x + b.width).toBeLessThanOrEqual(667);
        expect(b.y).toBeGreaterThanOrEqual(0);
    });
});

test.describe('other formats', () => {
    test('floating bar works the same on DOCX, XLSX and text', async ({ page }) => {
        await start(page);
        for (const [f, n] of [['sample.docx', '1 / 1'], ['sample.xlsx', '1 / 1'], ['sample.txt', '1 / 3']] as const) {
            await open(page, { url: fx(f) });
            await openSearch(page);
            await page.locator('.hdv-search-input').fill('needle');
            await expect(page.locator('.hdv-search-count')).toHaveText(n);
            await expect(page.locator('.hdv-body > .hdv-searchbar')).toBeVisible();
            await page.keyboard.press('Escape');
        }
    });
});