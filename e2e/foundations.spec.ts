import { expect, test } from '@playwright/test';

const account = '/__pruebas/cuenta';
const host = '/__pruebas/anfitrion/eventos';
const invitation = '/__pruebas/invitacion/token-de-prueba';

test('applies the theme immediately with the keyboard and restores the preference', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto(account);
  const root = page.locator('html');
  const moon = page.getByRole('button', { name: 'Tema oscuro' });
  const email = page.getByLabel('Correo electrónico');
  const password = page.getByLabel('Contraseña', { exact: true });

  await expect(moon).toHaveCount(1);
  await expect(moon).toHaveAttribute('aria-pressed', 'false');
  await expect(root).toHaveAttribute('data-theme', 'light');
  await expect(moon.locator('svg')).toHaveCSS('fill', 'none');
  await expect(moon).toHaveCSS('width', '44px');
  await expect(moon).toHaveCSS('height', '44px');

  await email.fill('prueba@example.invalid');
  await password.fill('clave-de-prueba');
  await email.focus();
  await page.keyboard.press('Shift+Tab');
  await expect(moon).toBeFocused();
  await expect(moon).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('Space');

  await expect(root).toHaveAttribute('data-theme', 'dark');
  await expect(moon).toHaveAttribute('aria-pressed', 'true');
  await expect(moon.locator('svg')).toHaveCSS('fill', 'rgb(166, 154, 255)');
  await expect(moon).toBeFocused();
  await expect(email).toHaveValue('prueba@example.invalid');
  await expect(password).toHaveValue('clave-de-prueba');
  expect(await page.evaluate(() => ({ ...localStorage }))).toEqual({ 'gtog-theme': 'dark' });

  await page.reload();
  await expect(moon).toHaveAttribute('aria-pressed', 'true');
  await moon.click();
  await expect(root).toHaveAttribute('data-theme', 'light');
  expect(await page.evaluate(() => localStorage.getItem('gtog-theme'))).toBe('light');
});

test('uses a light fallback for an invalid preference and a blocked storage', async ({ page }) => {
  await page.addInitScript(() => {
    if (location.search) {
      Object.defineProperty(window, 'localStorage', {
        get: () => { throw new DOMException('Almacenamiento bloqueado', 'SecurityError'); },
      });
      return;
    }
    localStorage.setItem('gtog-theme', 'auto');
  });

  const root = page.locator('html');
  const moon = page.getByRole('button', { name: 'Tema oscuro' });
  await page.goto(account);
  await expect(root).toHaveAttribute('data-theme', 'light');
  await page.goto(account + '?almacenamiento=bloqueado');
  await expect(root).toHaveAttribute('data-theme', 'light');
  await moon.click();
  await expect(root).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(root).toHaveAttribute('data-theme', 'light');
});

test('keeps host navigation and controls usable at the configured viewport', async ({ page }) => {
  await page.goto(host);
  const width = page.viewportSize()!.width;
  const mobile = width <= 720;
  const navigation = page.getByRole('navigation', { name: 'Anfitrión' });
  await expect(navigation).toHaveCount(1);
  await expect(navigation).toHaveCSS('position', mobile ? 'fixed' : 'static');
  await expect(navigation.getByRole('link', { name: 'Mis eventos' })).toHaveAttribute('aria-current', 'page');

  const action = page.getByRole('button', { name: /Crear evento/ });
  await action.scrollIntoViewIfNeeded();
  await action.click({ trial: true });
  if (mobile) {
    const actionBox = (await action.boundingBox())!;
    const navigationBox = (await navigation.boundingBox())!;
    expect(actionBox.y + actionBox.height).toBeLessThanOrEqual(navigationBox.y);
  }

  await navigation.getByRole('link', { name: 'Perfil' }).click();
  await expect(page).toHaveURL(/\/anfitrion\/perfil$/);
  await expect(navigation.getByRole('link', { name: 'Perfil' })).toHaveAttribute('aria-current', 'page');

  await page.goto(account);
  await expect(page.getByLabel('Correo electrónico')).toHaveCSS('font-size', mobile ? '16px' : '14px');
  await expect(page.getByLabel('Contraseña', { exact: true })).toHaveCSS('height', '44px');

  // Responsive y reflujo con la mitad del ancho CSS de una ventana de 1280 px.
  await page.setViewportSize({ width: Math.min(width, 640), height: 720 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    page.viewportSize()!.width,
  );
});

test('opens the public fixture directly and forwards nested API paths without a referer', async ({ page }) => {
  const apiRequests: string[] = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith('/api/')) apiRequests.push(path);
  });

  await page.goto(invitation);
  await expect(page.getByRole('heading', { name: 'Invitación no disponible' })).toBeVisible();
  await expect(page).toHaveURL(/\/invitacion\/token-de-prueba$/);
  await expect(page.getByRole('navigation', { name: 'Anfitrión' })).toHaveCount(0);
  await expect(page.locator('meta[name=referrer]')).toHaveAttribute('content', 'strict-origin');
  expect(apiRequests).toEqual([]);

  const anonymous = await page.evaluate(async () => {
    const response = await fetch('/api/auth/me', { referrerPolicy: 'no-referrer' });
    return { status: response.status, body: await response.json() };
  });
  expect(anonymous).toEqual({ status: 401, body: { status: 401, hasReferer: false } });
});
