import { test, expect } from '@playwright/test';
import { start, open, fx, events } from '../helpers';

test.beforeEach(({ page }) => start(page));

test('URL string', async ({ page }) => {
    await open(page, { url: fx('sample.pdf') });
    await expect(page.locator('.hdv-slot')).toHaveCount(3);
});

test('Blob with a correct type', async ({ page }) => {
    await open(page, { url: fx('sample.pdf'), as: 'blob', mime: 'application/pdf' });
    await expect(page.locator('.hdv-slot')).toHaveCount(3);
});

test('Blob with NO type (bytes are sniffed)', async ({ page }) => {
    await open(page, { url: fx('sample.pdf'), as: 'blob' });
    await expect(page.locator('.hdv-slot')).toHaveCount(3);
});

test('ArrayBuffer and Uint8Array with a file name', async ({ page }) => {
    await open(page, { url: fx('sample.pdf'), as: 'buffer', attrs: { 'file-name': 'a.pdf' } });
    await expect(page.locator('.hdv-slot')).toHaveCount(3);
    await open(page, { url: fx('sample.pdf'), as: 'bytes', attrs: { 'file-name': 'a.pdf' } });
    await expect(page.locator('.hdv-slot')).toHaveCount(3);
});

test('explicit mime-type wins over the real type', async ({ page }) => {
    await open(page, { url: fx('sample.pdf'), as: 'blob', attrs: { 'mime-type': 'text/plain' } });
    await expect(page.locator('.hdv-slot').first()).toContainText('%PDF');
});

test('DOCX labelled application/msword still opens', async ({ page }) => {
    await open(page, { url: fx('sample.docx'), as: 'blob', mime: 'application/msword' });
    await expect(page.locator('.hdv-slot').first()).toContainText('Hello docx');
});

test('javascript: source is refused', async ({ page }) => {
    let dialogs = 0;
    page.on('dialog', (d) => { dialogs++; d.dismiss(); });
    await open(page, { url: 'javascript:alert(1)' });
    expect((await events(page))[0].name).toBe('hago-error');
    expect(dialogs).toBe(0);
});