// Security tests - expected to FAIL on the insecure branch and PASS on the secure branch.
const { test, expect } = require('@playwright/test');
const { login, trackDialogs } = require('./helpers');

test.describe('SQL injection', () => {
  test("SEC-T1 login bypass with alice' -- is rejected", async ({ page }) => {
    await login(page, "alice' --", 'anything');
    await expect(page.getByText('Log out')).toHaveCount(0);
    await expect(page.locator('.error')).toContainText('Invalid username or password');
  });

  test("SEC-T2 login bypass with ' OR 1=1 -- is rejected", async ({ page }) => {
    await login(page, "' OR 1=1 --", 'anything');
    await expect(page.getByText('Log out')).toHaveCount(0);
  });

  test('SEC-T3 UNION injection in search does not leak user data', async ({ page }) => {
    const payload = "' UNION SELECT id, username, password, email, created_at, 'leaked' FROM users --";
    await page.goto('/search?q=' + encodeURIComponent(payload));
    await expect(page.locator('body')).not.toContainText('alice@example.com');
  });

  test('SEC-T4 a single quote in search does not cause a database error', async ({ page }) => {
    const res = await page.goto('/search?q=%27');
    expect(res.status()).toBe(200);
    await expect(page.locator('body')).not.toContainText('SQLITE_ERROR');
  });
});

test.describe('Cross-site scripting', () => {
  test('SEC-T5 reflected XSS in search does not execute', async ({ page }) => {
    const dialogs = trackDialogs(page);
    await page.goto('/search?q=' + encodeURIComponent("<script>alert('reflected')</script>"));
    await page.waitForTimeout(500);
    expect(dialogs.fired).toBe(false);
    await expect(page.locator('h1')).toContainText('<script>');   // shown as text
  });

  test('SEC-T6 stored XSS in a notice does not execute', async ({ page }) => {
    const dialogs = trackDialogs(page);
    await login(page);
    await page.goto('/notices/new');
    await page.fill('#title', 'XSS test');
    await page.fill('#description', `<img src=x onerror="alert('stored')">`);
    await page.click('form.card button[type="submit"]');
    await page.waitForTimeout(500);
    expect(dialogs.fired).toBe(false);
  });

  test('SEC-T7 DOM-based XSS via URL fragment does not execute', async ({ page }) => {
    const dialogs = trackDialogs(page);
    await page.goto('/#msg=' + encodeURIComponent('<img src=x onerror=alert("dom")>'));
    await page.waitForTimeout(500);
    expect(dialogs.fired).toBe(false);
    await expect(page.locator('#banner')).toContainText('<img');
  });
});

test.describe('Sensitive data exposure', () => {
  test('SEC-T8 /api/users is not available', async ({ request }) => {
    const res = await request.get('/api/users');
    expect(res.status()).toBe(404);
  });

  test('SEC-T9 profile page does not show the password', async ({ page }) => {
    await login(page);
    await page.goto('/profile');
    await expect(page.locator('body')).not.toContainText('password123');
  });

  test('SEC-T10 session cookie is HttpOnly and SameSite=Strict', async ({ page }) => {
    await login(page);
    const cookies = await page.context().cookies();
    const sid = cookies.find(c => c.name.endsWith('.sid'));
    expect(sid).toBeDefined();
    expect(sid.httpOnly).toBe(true);
    expect(sid.sameSite).toBe('Strict');
  });

  test('SEC-T11 security headers are set and X-Powered-By is hidden', async ({ request }) => {
    const res = await request.get('/');
    const headers = res.headers();
    expect(headers['content-security-policy']).toBeDefined();
    expect(headers['x-frame-options']).toBeDefined();
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['x-powered-by']).toBeUndefined();
  });

  test('SEC-T12 duplicate registration does not reveal database errors', async ({ page }) => {
    await page.goto('/register');
    await page.fill('#username', 'alice');
    await page.fill('#email', 'alice@example.com');
    await page.fill('#password', 'Password123!');
    await page.click('form.card button[type="submit"]');
    await expect(page.locator('body')).not.toContainText('UNIQUE constraint');
  });
});

// Keep this LAST - it trips the rate limiter
test.describe('Brute-force protection', () => {
  test('SEC-T13 repeated failed logins are rate limited', async ({ page }) => {
    let blocked = false;
    for (let i = 0; i < 8 && !blocked; i++) {
      await login(page, 'alice', 'wrong-password-' + i);
      blocked = await page.getByText('Too many login attempts').isVisible();
    }
    expect(blocked).toBe(true);
  });
});