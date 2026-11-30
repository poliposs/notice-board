// Functional tests - derived from the use cases. Expected to PASS on both branches.
const { test, expect } = require('@playwright/test');
const { login } = require('./helpers');

test.describe('UC1 Register', () => {
  test('UC1-T1 new user can register and is sent to the login page', async ({ page }) => {
    const name = 'u' + Date.now();
    await page.goto('/register');
    await page.fill('#username', name);
    await page.fill('#email', `${name}@example.com`);
    await page.fill('#password', 'Password123!');
    await page.click('form.card button[type="submit"]');
    await expect(page).toHaveURL(/\/login$/);
  });
});

test.describe('UC2 Log in', () => {
  test('UC2-T1 valid credentials log the user in', async ({ page }) => {
    await login(page);
    await expect(page.getByText('Log out (alice)')).toBeVisible();
  });

  test('UC2-T2 wrong password shows an error', async ({ page }) => {
    await login(page, 'alice', 'wrongpassword');
    await expect(page.locator('.error')).toHaveText('Invalid username or password.');
  });
});

test.describe('UC3 Log out', () => {
  test('UC3-T1 logged-in user can log out', async ({ page }) => {
    await login(page);
    await page.getByText('Log out (alice)').click();
    await expect(page.getByRole('link', { name: 'Log in' })).toBeVisible();
  });
});

test.describe('UC4 Post a notice', () => {
  test('UC4-T1 logged-in user can post a notice', async ({ page }) => {
    const title = 'Test notice ' + Date.now();
    await login(page);
    await page.goto('/notices/new');
    await page.fill('#title', title);
    await page.selectOption('#category', 'Events');
    await page.fill('#description', 'Created by an automated test.');
    await page.click('form.card button[type="submit"]');

    await expect(page.getByRole('link', { name: title })).toBeVisible();
    await expect(page.locator('#banner')).toHaveText('Notice posted!');
  });

  test('UC4-T2 logged-out user is redirected to login', async ({ page }) => {
    await page.goto('/notices/new');
    await expect(page).toHaveURL(/\/login$/);
  });
});

test.describe('UC5 View a notice and comment', () => {
  test('UC5-T1 notice page shows the notice and its comments', async ({ page }) => {
    await page.goto('/notices/1');
    await expect(page.getByRole('heading', { name: 'Lost cat' })).toBeVisible();
    await expect(page.getByText('I think I saw him on Main Street yesterday!')).toBeVisible();
  });

  test('UC5-T2 logged-in user can add a comment', async ({ page }) => {
    const comment = 'Test comment ' + Date.now();
    await login(page);
    await page.goto('/notices/1');
    await page.fill('#body', comment);
    await page.click('form.card button[type="submit"]');
    await expect(page.getByText(comment)).toBeVisible();
  });
});

test.describe('UC6 Search', () => {
  test('UC6-T1 search finds a matching notice', async ({ page }) => {
    await page.goto('/');
    await page.fill('input[name="q"]', 'bike');
    await page.getByRole('button', { name: 'Search' }).click();
    await expect(page.getByRole('link', { name: 'Bike for sale' })).toBeVisible();
  });

  test('UC6-T2 search with no matches shows 0 results', async ({ page }) => {
    await page.goto('/search?q=zzzzzz');
    await expect(page.getByText('0 result(s)')).toBeVisible();
  });
});

test.describe('UC7 View profile', () => {
  test('UC7-T1 profile shows the user\'s email', async ({ page }) => {
    await login(page);
    await page.goto('/profile');
    await expect(page.getByText('alice@example.com')).toBeVisible();
  });
});