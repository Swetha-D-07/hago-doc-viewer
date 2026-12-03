import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { start, open, fx, events } from '../helpers';

test.skip(!fs.existsSync('e2e/fixtures/protected.pdf'), 'install qpdf or add e2e/fixtures/protected.pdf (password: secret)');
test.beforeEach(({ page }) => start(page));

const prompt = (page: any) => page.locator('.hdv-empty-title', { hasText: 'password protected' });

test('prompt appears; Unlock is disabled until something is typed', async ({ page }) => {
    await open(page, { url: fx('protected.pdf') }, false);
    await expect(prompt(page)).toBeVisible();
    await expect(page.locator('.hdv-form .hdv-primary')).toBeDisabled();
    await page.locator('.hdv-input').fill('x');
    await expect(page.locator('.hdv-form .hdv-primary')).toBeEnabled();
});

test('wrong password shows an error and allows a retry; right one opens', async ({ page }) => {
    await open(page, { url: fx('protected.pdf') }, false);
    await page.locator('.hdv-input').fill('nope');
    await page.locator('.hdv-form .hdv-primary').click();
    await expect(page.locator('.hdv-form-error')).toContainText('Incorrect password');
    await page.locator('.hdv-input').fill('secret');
    await page.locator('.hdv-form .hdv-primary').click();
    await expect(page.locator('.hdv-slot canvas').first()).toBeVisible();
    await expect(page.locator('.hdv-toolbar button[title="Zoom in"]')).toBeVisible();
});

test('password attribute opens directly; a wrong one falls back to the prompt', async ({ page }) => {
    await open(page, { url: fx('protected.pdf'), attrs: { password: 'secret' } });
    await expect(page.locator('.hdv-slot').first()).toBeVisible();
    await open(page, { url: fx('protected.pdf'), attrs: { password: 'wrong' } }, false);
    await expect(page.locator('.hdv-form-error')).toContainText('Incorrect password');
});

test('Cancel and Esc leave the prompt with "Preview not available"', async ({ page }) => {
    await open(page, { url: fx('protected.pdf') }, false);
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.locator('.hdv-empty-title')).toHaveText('Preview not available');
    expect((await events(page)).filter((e) => e.name === 'hago-error')).toHaveLength(1);

    await open(page, { url: fx('protected.pdf') }, false);
    await page.locator('.hdv-input').press('Escape');
    await expect(page.locator('.hdv-empty-title')).toHaveText('Preview not available');
});

test('Download instead saves the original file', async ({ page }) => {
    await open(page, { url: fx('protected.pdf') }, false);
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download instead' }).click()]);
    expect(dl.suggestedFilename()).toBe('protected.pdf');
});