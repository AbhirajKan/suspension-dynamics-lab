import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4289'
export default defineConfig({
  testDir: './e2e',
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4289 --strictPort',
    url: baseURL,
  },
  use: {
    baseURL,
    reducedMotion: 'reduce',
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'phone', use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
  ],
})
