import { defineConfig, devices } from '@playwright/test'

const backendPython = process.env.ORBITA_PYTHON || 'python'
const baseEnv = {
  ...process.env,
  DATABASE_URL: 'sqlite:///./e2e.db',
  MEDIA_DIR: './e2e-media',
  JWT_SECRET: 'e2e-secret-key-for-playwright-at-least-32-bytes',
  AUTO_CREATE_TABLES: 'false',
  CORS_ORIGINS: 'http://localhost:4173,http://127.0.0.1:4173',
  SEED_AUTHOR_USERNAME: 'valin3story',
  SEED_AUTHOR_PASSWORD: 'orbita2026',
  SEED_READER_USERNAME: 'reader',
  SEED_READER_PASSWORD: 'orbita2026',
}

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [
    ['list'],
    ['html', { open: 'never', outputFolder: 'playwright-report' }],
    ['junit', { outputFile: 'junit-e2e.xml' }],
  ],
  use: {
    baseURL: 'http://localhost:4173',
    viewport: { width: 1440, height: 1024 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1440, height: 1024 },
        ...(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {}),
      },
    },
  ],
  webServer: [
    {
      command: `"${backendPython}" -m uvicorn app.main:app --host 127.0.0.1 --port 8000`,
      cwd: '../backend',
      env: baseEnv,
      url: 'http://127.0.0.1:8000/api/health',
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
    {
      command: 'npm run preview -- --port 4173 --strictPort',
      url: 'http://localhost:4173',
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
  ],
})
