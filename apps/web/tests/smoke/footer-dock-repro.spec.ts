import { expect, test } from '@playwright/test';

test('footer legal text is not obscured at the end of a mobile page', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 600 });
  await page.addInitScript(() => {
    localStorage.setItem('vn-cookie-choices', JSON.stringify({ version: 1, decidedAt: new Date().toISOString(), statistics: false, marketing: false }));
    localStorage.setItem('vn-newsletter-display', JSON.stringify({ version: 1, state: 'confirmed' }));
  });
  await page.goto('/en');
  const result = await page.locator('.mk-footer .vn-footer-privacy').evaluate((node) => {
    node.scrollIntoView({ block: 'end' });
    const r = node.getBoundingClientRect();
    return [...document.querySelectorAll('.vn-cookie-dock, .vn-newsletter-dock, .vn-prana-dock')].map(d => {
      const b = d.getBoundingClientRect();
      return { overlap: r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top, rect: [r.top, r.bottom], dock: [b.top, b.bottom] };
    });
  });
  expect(result.every(item => !item.overlap), JSON.stringify(result)).toBe(true);
});


test('cookie and newsletter controls survive route changes and fit the narrow Contact page', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.addInitScript(() => {
    localStorage.setItem('vn-cookie-choices', JSON.stringify({ version: 1, decidedAt: new Date().toISOString(), statistics: false, marketing: false }));
    localStorage.setItem('vn-newsletter-display', JSON.stringify({ version: 1, state: 'minimized' }));
  });
  for (const path of ['/en', '/', '/en/contact', '/contact', '/en/about', '/en/resources', '/app', '/guest-result?lang=en']) {
    await page.goto(path);
    const cookie = page.locator('.vn-cookie-dock');
    const newsletter = page.locator('.vn-newsletter-dock');
    for (const launcher of [cookie, newsletter]) {
      await expect(launcher).toHaveCount(1);
      await expect(launcher).toBeInViewport();
      const size = await launcher.boundingBox();
      expect(size!.width).toBeGreaterThanOrEqual(44);
      expect(size!.height).toBeGreaterThanOrEqual(44);
    }
    if (path === '/en' || path === '/') {
      await expect(page.locator('footer address')).toHaveCount(0);
      await expect(page.locator('footer')).toContainText('FAQs');
    }
    if (path.endsWith('/contact')) {
      await expect(page.locator('footer address')).toContainText('936 191 371');
      const submit = page.locator('#contact-form [type=submit]');
      await submit.focus();
      await expect(submit).toBeInViewport();
      expect(await submit.evaluate(el => {
        const rect = el.getBoundingClientRect();
        const atCenter = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
        return el.contains(atCenter);
      })).toBe(true);
    }
    await cookie.focus();
    await expect(cookie.locator('.vn-dock-tip')).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page.locator('.vn-preferences-dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(cookie).toBeFocused();
    await newsletter.click();
    await expect(page.locator('.vn-newsletter-dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(newsletter).toBeFocused();
  }
});
