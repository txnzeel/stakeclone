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

  test('walks through how to play, with a worked example and the house edge', async ({ page }) => {
    await page.goto('/casino/dice');
    await page.getByTestId('how-to-play').click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('heading', { name: 'How it works' })).toBeVisible();
    const next = dialog.getByRole('button', { name: 'Next', exact: true });
    await expect(dialog).toContainText('97 / win chance');

    await next.click();
    await expect(page.getByTestId('how-to-play-step')).toContainText('1.94x');
    await expect(page.getByTestId('how-to-play-step')).toContainText('You get back 19.40');

    await next.click();
    await expect(page.getByTestId('how-to-play-step')).toContainText('3.00%');

    await next.click();
    await expect(page.getByRole('link', { name: 'fairness page' })).toBeVisible();
    await dialog.getByRole('button', { name: 'Start playing' }).click();
    await expect(page.getByRole('dialog')).toBeHidden();

    // Escape also closes it.
    await page.getByTestId('how-to-play').click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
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
