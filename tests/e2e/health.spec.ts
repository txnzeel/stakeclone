import { expect, test } from '@playwright/test';

const API_URL = `http://localhost:${process.env.API_PORT ?? 4000}`;

test.describe('service health', () => {
  test('web health endpoint responds', async ({ request }) => {
    const res = await request.get('/api/health');
    expect(res.status()).toBe(200);
    expect(await res.json()).toMatchObject({ service: 'web', status: 'ok' });
  });

  test('api liveness endpoint responds', async ({ request }) => {
    const res = await request.get(`${API_URL}/health/live`);
    expect(res.status()).toBe(200);
    expect(await res.json()).toMatchObject({ service: 'api', status: 'ok' });
  });

  test('api readiness reports postgres and redis up', async ({ request }) => {
    const res = await request.get(`${API_URL}/health`);
    const body = await res.json();
    expect(body.checks.redis.status, 'redis').toBe('up');
    expect(body.checks.postgres.status, 'postgres').toBe('up');
    expect(res.status()).toBe(200);
  });

  test('status page renders shared packages', async ({ page }) => {
    await page.goto('/status');
    await expect(page.getByTestId('demo-currency')).toHaveText('DEMO_CREDITS');
    await expect(page.getByTestId('ui-button')).toBeVisible();
  });
});
