const { defineConfig, devices } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1,                 // run in order - the rate-limit test must come last
  retries: 0,
  reporter: [['html', { open: 'never' }], ['list']],
  use: {
    baseURL: 'http://localhost:3001',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure'
  },
  // Playwright starts a fresh, freshly seeded server on port 3001 for every run
  webServer: {
    command: 'npm run seed && npm start',
    url: 'http://localhost:3001',
    env: { PORT: '3001' },
    reuseExistingServer: false,
    timeout: 60000
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    // Cross-browser (non-functional) - only the non-functional tests run here
    { name: 'firefox', use: { ...devices['Desktop Firefox'] }, testMatch: /nonfunctional\.spec\.js/ },
    { name: 'webkit',  use: { ...devices['Desktop Safari'] },  testMatch: /nonfunctional\.spec\.js/ }
  ]
});