import { API_URL, expect, test } from './fixtures';

test.describe('admin area', () => {
  test('sends anonymous visitors to log in', async ({ page }) => {
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/login\?next=%2Fadmin/);
  });

  test('shows players an access-denied message', async ({ page, player: _ }) => {
    await page.goto('/admin/users');
    await expect(page.getByText('Administrators only')).toBeVisible();
    await expect(page.getByRole('table')).toHaveCount(0);
  });

  test('the API refuses non-admins regardless of the UI', async ({ playwright, page, player: _ }) => {
    // A fresh request context: the shared `request` fixture holds the player's cookie.
    const anonymous = await playwright.request.newContext();
    expect((await anonymous.get(`${API_URL}/v1/admin/overview`)).status()).toBe(401);
    await anonymous.dispose();
    // Through the web proxy, with the player's session cookie.
    const res = await page.request.get('/v1/admin/overview');
    expect(res.status()).toBe(403);
    expect((await res.json()).error.code).toBe('ADMIN_ONLY');
  });
});
