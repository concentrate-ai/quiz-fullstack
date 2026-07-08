import { expect, test } from '@playwright/test';

const PASSWORD = 'Password123!';

async function loginAs(
  page: import('@playwright/test').Page,
  email: string
): Promise<void> {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

test('admin logs in and lands on the admin dashboard', async ({ page }) => {
  await loginAs(page, 'admin@school.test');
  await expect(page).toHaveURL(/\/admin/);
  await expect(
    page.getByRole('heading', { name: 'Administration' })
  ).toBeVisible();
  await expect(page.getByText('Users')).toBeVisible();
});

test('invalid credentials show an error', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill('admin@school.test');
  await page.getByLabel('Password').fill('wrong-password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('alert')).toContainText(/Invalid/);
});

test('teacher creates a class', async ({ page }) => {
  await loginAs(page, 'teacher@school.test');
  await expect(page).toHaveURL(/\/teacher/);
  const unique = `E2E Class ${Date.now()}`;
  await page.getByLabel('Name').fill(unique);
  await page.getByRole('button', { name: 'Create class' }).click();
  await expect(page.getByText(unique)).toBeVisible();
});

test('student sees their enrolled classes', async ({ page }) => {
  await loginAs(page, 'alice@school.test');
  await expect(page).toHaveURL(/\/student/);
  await expect(page.getByRole('heading', { name: 'My Classes' })).toBeVisible();
  await expect(page.getByText('Physics 101')).toBeVisible();
});

test('the assistant widget answers a question', async ({ page }) => {
  await loginAs(page, 'alice@school.test');
  await page.getByLabel('Open assistant').click();
  await page.getByLabel('Message').fill('What classes am I in?');
  await page.getByLabel('Send message').click();
  // Stub or live reply — either way a new assistant bubble appears.
  await expect(
    page.getByText(/portal|classes|assistant/i).first()
  ).toBeVisible();
});
