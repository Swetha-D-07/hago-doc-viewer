import { Page } from '@playwright/test';

export const fx = (name: string) => `/e2e/fixtures/${name}`;
export const w = (page: Page) => page; // readability alias

export async function start(page: Page) {
    await page.goto('/e2e/test-page.html');
    await page.waitForFunction(() => !!(window as any).HagoDocViewerWC);
}

/** Open a document; by default wait until the viewer reports "loaded" or "error" */
export async function open(page: Page, o: Record<string, unknown>, wait = true) {
    await page.evaluate((x) => (window as any).openDoc(x), o);
    if (wait) {
        await page.waitForFunction(
            () => (window as any).events.some((e: any) => e.name === 'hago-loaded' || e.name === 'hago-error'),
            null,
            { timeout: 30_000 },
        );
    }
}

export const events = (page: Page): Promise<{ name: string; detail: any }[]> =>
    page.evaluate(() => (window as any).events);

export const btn = (page: Page, title: string) => page.locator(`button[title="${title}"]`);
export const zoomValue = async (page: Page) =>
    parseInt((await page.locator('.hdv-zoom-label').textContent()) ?? '0', 10);
export const bytesOf = (...parts: (Buffer | number[])[]) =>
    [...Buffer.concat(parts.map((p) => (Buffer.isBuffer(p) ? p : Buffer.from(p))))];