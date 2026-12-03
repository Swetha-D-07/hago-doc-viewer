import { test, expect } from '@playwright/test';
import { start, open, fx, btn, events, bytesOf } from '../helpers';

test.beforeEach(({ page }) => start(page));

test('loading spinner is centred', async ({ page }) => {
    await page.route('**/sample.pdf', async (r) => { await new Promise((s) => setTimeout(s, 1500)); r.continue(); });
    await open(page, { url: fx('sample.pdf') }, false);
    const spin = page.locator('.hdv-spinner');
    await expect(spin).toBeVisible();
    const b = (await spin.boundingBox())!;
    expect(Math.abs(b.x + b.width / 2 - 640)).toBeLessThan(60);
    expect(Math.abs(b.y + b.height / 2 - 360)).toBeLessThan(60);
    await expect(page.locator('.hdv-slot').first()).toBeVisible();
});

test('empty file: message, no download anywhere', async ({ page }) => {
    await open(page, { as: 'blob', bytes: [] });
    await expect(page.locator('.hdv-empty-title')).toHaveText('This file is empty');
    await expect(btn(page, 'Download')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Download document' })).toHaveCount(0);
    expect((await events(page))[0].detail.kind).toBe('empty');
});

test('corrupt PDF: error screen + details in the console only', async ({ page }) => {
    const logs: string[] = [];
    page.on('console', (m) => logs.push(m.text()));
    await open(page, { url: fx('corrupt.pdf') });
    await expect(page.locator('.hdv-empty-title')).toHaveText("We couldn't open this document");
    await expect(page.locator('body')).not.toContainText('is not a function');
    expect(logs.join('\n')).toContain('[hago-doc-viewer]');
});

test('404 URL shows the error screen', async ({ page }) => {
    await open(page, { url: fx('nope.pdf') });
    await expect(page.locator('.hdv-empty-title')).toHaveText("We couldn't open this document");
});

test('download from the unsupported screen', async ({ page }) => {
    await open(page, { url: fx('sample.zip') });
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download document' }).click()]);
    expect(dl.suggestedFilename()).toBe('sample.zip');
});

test('byte sniffing: PNG, DOCX, XLSX and TIFF without a type', async ({ page }) => {
    await open(page, { url: fx('sample.png'), as: 'blob' });
    await expect(page.locator('.hdv-slot img')).toBeVisible();
    await open(page, { url: fx('sample.docx'), as: 'blob' });
    await expect(page.locator('.hdv-slot').first()).toContainText('Hello docx');
    await open(page, { url: fx('sample.xlsx'), as: 'blob' });
    await expect(page.locator('.hdv-slot')).toHaveCount(2);
    await open(page, { url: fx('sample.tiff'), as: 'blob' });
    await expect(page.locator('.hdv-slot canvas')).toBeVisible();
});

test('unknown bytes with no type: not available', async ({ page }) => {
    await open(page, { as: 'bytes', bytes: [1, 2, 3, 4] });
    await expect(page.locator('.hdv-empty-title')).toHaveText('Preview not available');
});

test('old .doc and protected Office files', async ({ page }) => {
    const ole = [0xd0, 0xcf, 0x11, 0xe0];
    await open(page, { as: 'blob', mime: 'application/msword', bytes: bytesOf(ole, Buffer.alloc(64)) });
    await expect(page.locator('.hdv-empty-title')).toHaveText('Preview not available');

    const encrypted = bytesOf(ole, Buffer.alloc(64), Buffer.from('EncryptedPackage', 'utf16le'));
    for (const mime of ['application/msword', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']) {
        await open(page, { as: 'blob', mime, bytes: encrypted });
        await expect(page.locator('.hdv-empty-title')).toHaveText('This document is password protected');
        expect((await events(page))[0].detail.kind).toBe('encrypted');
    }
});