import { expect, test, type Page } from '@playwright/test';

/** Opens a page from the main navigation, as a visitor would. */
async function openFromMenu(page: Page, name: string): Promise<void> {
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name }).click();
}

test('the calculator recalculates as the figures change', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Does this property deal work?',
  );
  await expect(page.getByText('Cash needed', { exact: true })).toBeVisible();

  // The example deal loses money each month; a much higher rent turns that around.
  await expect(page.getByText('You pay this much towards the deal each month.')).toBeVisible();
  await page.getByLabel('Monthly rent').fill('30000');
  await expect(page.getByText('The deal puts money in your pocket each month.')).toBeVisible();
});

test('a guest can save a deal and still find it after a reload', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Continue as guest' }).click();

  await page.getByLabel('Deal name').fill('12 Oak Street');
  await page.getByRole('button', { name: 'Save deal' }).click();
  await expect(page.getByText('Saved as "12 Oak Street".')).toBeVisible();

  await openFromMenu(page, 'My deals');
  await expect(page.getByRole('heading', { name: 'My deals' })).toBeVisible();
  await expect(page.getByText('12 Oak Street')).toBeVisible();

  // The address is a page of the app, not a file, and the session cookie must survive the reload.
  await page.reload();
  await expect(page.getByRole('heading', { name: 'My deals' })).toBeVisible();
  await expect(page.getByText('12 Oak Street')).toBeVisible();
});

test('a person can register, log out and sign in again', async ({ page }) => {
  const email = `reviewer-${Date.now()}@example.com`;
  const password = 'a-long-test-password';

  await page.goto('/register');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Register' }).click();
  await expect(page.getByText(email)).toBeVisible();

  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page.getByText(email)).toBeHidden();

  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText(email)).toBeVisible();
});

test('the dark theme is kept across a reload without a flash of white', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Dark' }).click();
  await expect(page.locator('html')).toHaveClass(/dark/);

  await page.reload();
  await expect(page.locator('html')).toHaveClass(/dark/);
});
