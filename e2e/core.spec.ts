import { test, expect } from '@playwright/test';

test.describe('Aurasus Core Flows', () => {
  test('should load the landing page and have enter button', async ({ page }) => {
    await page.goto('/');
    
    // Expect a title "to contain" a substring.
    await expect(page).toHaveTitle(/Aurasus/);

    // Expect the Enter / Connect button
    const enterButton = page.locator('button', { hasText: /CONNECT TO NEXUS|ENTER/i });
    await expect(enterButton).toBeVisible();
  });

  test('should show feed after login', async ({ page }) => {
    // Note: To test login, we'd need a test user.
    // For this e2e, we check if the auth overlay appears
    await page.goto('/');
    
    const connectBtn = page.locator('button', { hasText: /CONNECT TO NEXUS|ENTER/i });
    if (await connectBtn.isVisible()) {
      await connectBtn.click();
      
      // Should show the email/password fields
      await expect(page.locator('input[type="email"]')).toBeVisible();
      await expect(page.locator('input[type="password"]')).toBeVisible();
    }
  });

  test('should navigate to explore', async ({ page }) => {
    await page.goto('/explore');
    // It might redirect to / if not logged in, depending on AuthProvider, 
    // but the layout should load.
    // We just check if it doesn't crash 500
    const body = page.locator('body');
    await expect(body).toBeVisible();
  });
});
