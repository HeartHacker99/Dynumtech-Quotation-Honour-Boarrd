import fs from 'node:fs';
import { defineConfig } from '@playwright/test';

const baseURL = process.env.PLAYWRIGHT_BASE_URL || 'http://127.0.0.1:8003';
const chromeExecutablePath = process.env.PLAYWRIGHT_CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const launchOptions = fs.existsSync(chromeExecutablePath)
    ? { executablePath: chromeExecutablePath }
    : {};

export default defineConfig({
    testDir: './tests/e2e',
    timeout: 90_000,
    expect: {
        timeout: 15_000,
    },
    fullyParallel: false,
    workers: 1,
    reporter: [
        ['list'],
        ['html', { open: 'never' }],
    ],
    use: {
        baseURL,
        trace: 'retain-on-failure',
        screenshot: 'only-on-failure',
        video: 'retain-on-failure',
        launchOptions,
    },
    webServer: {
        command: process.env.PLAYWRIGHT_WEB_SERVER_COMMAND || 'php artisan serve --host=127.0.0.1 --port=8003',
        url: baseURL,
        reuseExistingServer: true,
        timeout: 120_000,
    },
});
