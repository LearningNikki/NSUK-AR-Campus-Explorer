import { test, expect } from '@playwright/test';

test('faculty selection shows the current destination and navigation can start', async ({ page }) => {
  page.on('console', message => console.log('BROWSER CONSOLE:', message.type(), message.text()));
  page.on('pageerror', error => console.log('BROWSER PAGE ERROR:', error.message));
  page.on('requestfailed', request => console.log('REQUEST FAILED:', request.url(), request.failure()?.errorText));
  await page.goto('/');
  await page.context().grantPermissions(['geolocation'], { origin: 'http://127.0.0.1:4173' });
  await page.context().setGeolocation({ latitude: 8.84316, longitude: 7.90663 });
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('nsuk_landmarks', JSON.stringify([{
      id: 'public-admin',
      name: 'Faculty of Administration',
      lat: 8.700001,
      lng: 7.700001,
      category: 'Faculty',
      source: 'Public place listing — stale test pin',
      coordinateStatus: 'Stale test coordinate'
    }]));
  });
  await page.reload();

  await page.getByLabel('Your name').fill('Campus Tester');
  await page.getByLabel('Email address').fill('tester@example.com');
  await page.getByRole('button', { name: /Start exploring/ }).click();

  if (await page.locator('.menu-toggle').isVisible()) {
    await page.locator('.menu-toggle').click();
  }
  await page.getByRole('button', { name: 'Faculties' }).click();
  const facultyCard = page.locator('.faculty-card').filter({ hasText: 'Faculty of Administration' });
  await expect(facultyCard).toBeVisible();
  await facultyCard.getByRole('button', { name: 'View on map' }).click();

  await expect(page.getByText('SELECTED DESTINATION')).toBeVisible();
  await expect(page.locator('.destination-meta')).toContainText('8.841228, 7.901223');
  await expect(page.locator('.destination-meta')).not.toContainText('8.700001');

  let routeIntercepted = false;
  await page.route('https://routing.openstreetmap.de/routed-foot/**', async route => {
    routeIntercepted = true;
    console.log('ROUTE API INTERCEPTED:', route.request().url());
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        code: 'Ok',
        routes: [{
          distance: 450,
          duration: 420,
          geometry: {
            coordinates: [
              [7.90663, 8.84316],
              [7.9045, 8.8423],
              [7.9012275, 8.8412275]
            ]
          },
          legs: [{
            steps: [
              {
                maneuver: { type: 'depart', modifier: 'straight', location: [7.90663, 8.84316] },
                name: 'Campus Road',
                distance: 200
              },
              {
                maneuver: { type: 'arrive', location: [7.9012275, 8.8412275] },
                name: '',
                distance: 0
              }
            ]
          }]
        }]
      })
    });
  });

  await page.getByRole('button', { name: /Preview route to this destination/ }).click();
  await page.waitForTimeout(1200);
  console.log('ROUTE INTERCEPTED:', routeIntercepted);
  console.log('ROUTE PREVIEW NOTICE:', await page.locator('.toast').innerText().catch(() => 'No notice displayed'));
  await expect.poll(() => routeIntercepted, { timeout: 10000 }).toBe(true);
  await expect(page.getByText('YOUR WALKING ROUTE')).toBeVisible({ timeout: 10000 });
  await expect(page.locator('.next-direction b')).toContainText('Start straight on Campus Road.');
  await page.getByRole('button', { name: /Start journey/ }).click();
  await expect(page.getByText('LIVE WALKING NAVIGATION')).toBeVisible();
  await expect(page.locator('.next-direction b')).toContainText('Continue along the mapped route');
  await expect(page.getByRole('button', { name: /Pause journey/ })).toBeVisible();
});
