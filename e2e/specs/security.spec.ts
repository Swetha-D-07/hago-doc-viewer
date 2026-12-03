import { test, expect } from '@playwright/test';
import { start, open, fx } from '../helpers';

let dialogs = 0;
test.beforeEach(async ({ page }) => {
    dialogs = 0;
    page.on('dialog', (d) => { dialogs++; d.dismiss(); });
    await start(page);
});

test('text file with <script> and onerror shows as plain text', async ({ page }) => {
    await open(page, { url: fx('evil.txt') });
    await expect(page.locator('.hdv-slot').first()).toContainText('<script>alert');
    await page.waitForTimeout(300);
    expect(dialogs).toBe(0);
});

test('SVG with a script is drawn but never runs', async ({ page }) => {
    await open(page, { url: fx('evil.svg'), as: 'blob', mime: 'image/svg+xml' });
    await expect(page.locator('.hdv-slot img')).toBeVisible();
    await page.waitForTimeout(300);
    expect(dialogs).toBe(0);
});

test('DOCX: javascript: link is neutralised', async ({ page }) => {
    await open(page, { url: fx('evil.docx') });
    const link = page.locator('.hdv-slot a', { hasText: 'Click me' });
    if (await link.count()) {
        const href = await link.first().getAttribute('href');
        expect(href ?? '').not.toMatch(/^javascript:/i); // fails on a build without the sanitizer
    }
    expect(dialogs).toBe(0);
});

test('download file names are cleaned', async ({ page }) => {
    await open(page, { url: fx('sample.pdf'), as: 'blob', attrs: { 'file-name': '..\\evil<>:"|?.pdf' } });
    const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('button[title="Download"]').click()]);
    expect(dl.suggestedFilename()).not.toMatch(/[<>:"|?\\/]/);
    expect(dl.suggestedFilename().startsWith('.')).toBe(false);
});