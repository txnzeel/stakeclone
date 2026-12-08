import { expect, minor, test } from './fixtures';

test.describe('wallet', () => {
  test('adds demo credits and lists the ledger entry', async ({ page, player: _ }) => {
    await page.goto('/wallet');
    const balance = page.getByTestId('header-balance');
    await expect(balance).toBeVisible();
    const before = minor(await balance.textContent());

    await page.getByLabel('Amount (demo credits)').fill('12.50');
    await page.getByRole('button', { name: 'Add demo credits' }).click();

    await expect.poll(async () => minor(await balance.textContent())).toBe(before + 1250);
    await expect(page.getByTestId('transactions')).toContainText(/demo top-up|top up|deposit/i);
  });
});

test.describe('casino', () => {
  test('anonymous visitors are asked to log in before playing', async ({ page }) => {
    await page.goto('/casino/dice');
    const cta = page.getByRole('link', { name: 'Log in to play' });
    await expect(cta).toHaveAttribute('href', '/login?next=%2Fcasino%2Fdice');
    await expect(page.getByTestId('play')).toHaveCount(0);
  });

  test('plays a dice round settled by the server', async ({ page, player: _ }) => {
    await page.goto('/casino/dice');
    const balance = page.getByTestId('header-balance');
    await expect(balance).toBeVisible();
    const before = minor(await balance.textContent());

    await page.getByLabel('Bet amount').fill('1.00');
    await page.getByTestId('play').click();

    await expect(page.getByTestId('dice-result')).toHaveText(/^\d{1,2}\.\d{2}$/);
    // Balance moves by exactly -1.00 (loss) or by the net win; either way it changed.
    await expect.poll(async () => minor(await balance.textContent())).not.toBe(before);
  });
});
