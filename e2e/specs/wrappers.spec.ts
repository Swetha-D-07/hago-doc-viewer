import { test, expect } from '@playwright/test';

// Run once per app:  APP_URL=http://localhost:4200 npx playwright test wrappers
// The app must show a document on load (or after you click its first sample).
test.skip(!process.env.APP_URL, 'set APP_URL to an Angular/React/Vue playground app');

test('wrapper renders the shared toolbar and a page', async ({ page }) => {
    await page.goto(process.env.APP_URL!);
    await expect(page.locator('.hdv-root')).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('button[title="Zoom in"]')).toBeVisible();
    await expect(page.locator('.hdv-slot').first()).toBeVisible();
    await page.locator('button[title="Theme: dark"]').click();
    await expect(page.locator('.hdv-root')).toHaveAttribute('data-theme', 'dark');
});