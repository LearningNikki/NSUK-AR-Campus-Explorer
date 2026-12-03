import { test, expect } from '@playwright/test';

test('campus explorer displays the Supabase account registration form', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('heading', { name: /Your campus\./ })).toBeVisible();
  await expect(page.getByLabel('Your name')).toBeVisible();
  await expect(page.getByLabel('Email address')).toBeVisible();
  await expect(page.getByLabel('Password')).toBeVisible();
  await expect(page.getByRole('button', { name: /Create account/ })).toBeVisible();
  await expect(page.getByText(/Your account and progress are securely saved online/)).toBeVisible();
});
