import { credentials, expect, test } from './fixtures';

test.describe('account', () => {
  test('shows the demo-only notice', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('demo-notice')).toBeVisible();
  });

  test('refuses players under 18', async ({ page }) => {
    const c = credentials();
    await page.goto('/register');
    await page.getByLabel('Email').fill(c.email);
    await page.getByLabel('Username').fill(c.username);
    await page.getByLabel('Password').fill(c.password);
    await page.getByLabel('Date of birth').fill(`${new Date().getUTCFullYear() - 16}-06-01`);
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByText(/at least 18/)).toBeVisible();
    await expect(page).toHaveURL(/\/register/);
  });

  test('registers, logs out and logs back in through the UI', async ({ page }) => {
    const c = credentials();
    await page.goto('/register');
    await page.getByLabel('Email').fill(c.email);
    await page.getByLabel('Username').fill(c.username);
    await page.getByLabel('Password').fill(c.password);
    await page.getByLabel('Date of birth').fill('1992-03-04');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Create account' }).click();

    await expect(page).toHaveURL(/\/casino$/);
    await expect(page.getByTestId('header-balance')).toBeVisible();

    await page.getByTestId('user-menu').click();
    await page.getByRole('menuitem', { name: 'Log out' }).or(page.getByRole('button', { name: 'Log out' })).click();
    await expect(page.getByRole('link', { name: 'Log in' }).first()).toBeVisible();

    await page.goto('/login');
    await page.getByLabel('Email or username').fill(c.username);
    await page.getByLabel('Password').fill(c.password);
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page.getByTestId('header-balance')).toBeVisible();
  });

  test('rejects a wrong password', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email or username').fill(`e2e_nobody${Date.now() % 100000}`);
    await page.getByLabel('Password').fill('not-the-password-1');
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });
});
