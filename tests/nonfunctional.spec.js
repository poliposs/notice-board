// Non-functional tests - performance, load, responsiveness, cross-browser compatibility.
// Runs in Chromium, Firefox and WebKit (see playwright.config.js).
const { test, expect } = require('@playwright/test');

test.describe('Non-functional', () => {
  test('NF-T1 home page loads in under 2 seconds', async ({ page }) => {
    const start = Date.now();
    await page.goto('/');
    const elapsed = Date.now() - start;
    console.log(`Home page load: ${elapsed} ms`);
    expect(elapsed).toBeLessThan(2000);
  });

  test('NF-T2 server handles 50 concurrent requests', async ({ request }) => {
    const start = Date.now();
    const responses = await Promise.all(
      Array.from({ length: 50 }, () => request.get('/'))
    );
    const elapsed = Date.now() - start;
    console.log(`50 concurrent requests: ${elapsed} ms`);
    for (const r of responses) expect(r.status()).toBe(200);
    expect(elapsed).toBeLessThan(5000);
  });

  test('NF-T3 search responds in under 1 second', async ({ request }) => {
    const start = Date.now();
    const res = await request.get('/search?q=cat');
    const elapsed = Date.now() - start;
    console.log(`Search response: ${elapsed} ms`);
    expect(res.status()).toBe(200);
    expect(elapsed).toBeLessThan(1000);
  });

  test('NF-T4 layout fits a mobile screen without horizontal scrolling', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/');
    const overflows = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflows).toBe(false);
  });

  test('NF-T5 core pages render in this browser', async ({ page }) => {
    for (const path of ['/', '/login', '/register', '/notices/1', '/search?q=cat']) {
      const res = await page.goto(path);
      expect(res.status(), path).toBe(200);
      await expect(page.locator('.site-header')).toBeVisible();
    }
  });
});