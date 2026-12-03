import { defineConfig } from '@playwright/test';

export default defineConfig({
    testDir: './e2e/specs',
    timeout: 60_000,
    reporter: [['list'], ['html', { open: 'never' }]],
    use: {
        baseURL: 'http://localhost:4173',
        viewport: { width: 1280, height: 720 },
        acceptDownloads: true,
    },
    webServer: {
        command: 'node e2e/server.mjs',
        url: 'http://localhost:4173/e2e/test-page.html',
        reuseExistingServer: true,
    },
    projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
});