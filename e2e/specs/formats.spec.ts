import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { start, open, fx, events } from '../helpers';

test.beforeEach(({ page }) => start(page));

test('PDF: all pages, canvas drawn, loaded event', async ({ page }) => {
    await open(page, { url: fx('sample.pdf') });
    await expect(page.locator('.hdv-slot')).toHaveCount(3);
    await expect(page.locator('.hdv-slot canvas').first()).toBeVisible();
    expect((await events(page))[0].detail).toMatchObject({ pageCount: 3, mimeType: 'application/pdf' });
});

test('PNG image', async ({ page }) => {
    await open(page, { url: fx('sample.png') });
    await expect(page.locator('.hdv-slot img')).toBeVisible();
    await expect(page.locator('.hdv-slot')).toHaveCount(1);
});

test('SVG image', async ({ page }) => {
    await open(page, { url: fx('evil.svg') });
    await expect(page.locator('.hdv-slot img')).toBeVisible();
});

test('plain text', async ({ page }) => {
    await open(page, { url: fx('sample.txt') });
    await expect(page.locator('.hdv-slot').first()).toContainText('needle one');
});

test('JSON is pretty-printed', async ({ page }) => {
    await open(page, { url: fx('sample.json') });
    expect(await page.locator('.hdv-slot div[dir]').count()).toBeGreaterThan(3);
});

test('TIFF (single page)', async ({ page }) => {
    await open(page, { url: fx('sample.tiff') });
    await expect(page.locator('.hdv-slot canvas')).toBeVisible();
});

test('TIFF (multi page)', async ({ page }) => {
    test.skip(!fs.existsSync('e2e/fixtures/multi.tiff'), 'add e2e/fixtures/multi.tiff');
    await open(page, { url: fx('multi.tiff') });
    expect(await page.locator('.hdv-slot').count()).toBeGreaterThan(1);
});

test('DOCX renders its text', async ({ page }) => {
    await open(page, { url: fx('sample.docx') });
    await expect(page.locator('.hdv-slot').first()).toContainText('Hello docx');
});

test('XLSX: each sheet is a page, table cells shown', async ({ page }) => {
    await open(page, { url: fx('sample.xlsx') });
    await expect(page.locator('.hdv-slot')).toHaveCount(2);
    await expect(page.locator('.hdv-slot').first()).toContainText('Alice');
});

test('ZIP and unknown binary: "Preview not available"', async ({ page }) => {
    for (const f of ['sample.zip', 'unknown.bin']) {
        await open(page, { url: fx(f) });
        await expect(page.locator('.hdv-empty-title')).toHaveText('Preview not available');
        await expect(page.getByRole('button', { name: 'Download document' })).toBeVisible();
        expect((await events(page))[0].detail.kind).toBe('unsupported');
    }
});