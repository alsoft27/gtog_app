import { readFileSync } from 'node:fs';
import { expect, test, type Locator } from '@playwright/test';

const v6 = readFileSync('docs/prototype/gtog-fresh-prototipo-global-v6.html', 'utf8')
  .replace(/@import url\('https:\/\/fonts\.googleapis\.com[^']+'\);/, `
    @font-face {
      font-family: Inter;
      src: url('/fonts/InterVariable.woff2') format('woff2');
      font-weight: 400 800;
    }
    .demo, .demo-global { display: none !important; }
  `);

const screens = [
  {
    name: 'cuenta',
    route: '/__pruebas/cuenta',
    scenario: "session=false; navigate('auth')",
    heading: '¡Qué bien verte!',
    pairs: [
      ['.auth-layout', '.authwrap'],
      ['.auth-intro', '.authhero'],
      ['input[type=email]', 'input[type=email]'],
      ['button.primary', 'button.primary'],
    ],
  },
  {
    name: 'anfitrion',
    route: '/__pruebas/anfitrion/eventos',
    scenario: "events.length=0; session=true; account.emailVerified=true; navigate('home')",
    heading: 'Momentos que reúnen.',
    pairs: [
      ['main h1', 'main h1'],
      ['.stats', '.stats'],
      ['.stat', '.stat'],
      ['main h2', 'main h2'],
      ['.filters', '.tabline'],
      ['.events p', '.empty'],
    ],
  },
  {
    name: 'invitacion',
    route: '/__pruebas/invitacion/token-de-prueba',
    scenario: "session=false; openInvitation('notfound')",
    heading: 'Invitación no disponible',
    pairs: [['main .card', 'main .card'], ['main h1', 'main h1']],
  },
];

const palette = [
  ['--background', '--bg'], ['--surface', '--card'], ['--text', '--text'],
  ['--muted', '--muted'], ['--primary', '--primary'], ['--on-primary', '--on'],
  ['--border', '--border'], ['--soft', '--soft'], ['--success', '--mint'],
  ['--success-background', '--mintbg'], ['--error', '--danger'],
] as const;

async function compareBox(current: Locator, reference: Locator, tolerance = 1) {
  const actual = (await current.first().boundingBox())!;
  const expected = (await reference.first().boundingBox())!;
  for (const dimension of ['x', 'y', 'width', 'height'] as const) {
    expect(Math.abs(actual[dimension] - expected[dimension]), `${current} · ${dimension}`).toBeLessThanOrEqual(tolerance);
  }
}

for (const screen of screens) {
  test(`${screen.name} conserva las fundaciones visuales de v6 en ambos temas`, async ({ page, context }, info) => {
    const reference = await context.newPage();
    await reference.route('**/__referencia-v6', (route) => route.fulfill({ contentType: 'text/html', body: v6 }));
    // La comparación usa los activos locales del proyecto también en la referencia.
    await context.route((url) => !['127.0.0.1', 'localhost'].includes(url.hostname), (route) => route.abort());
    await page.goto(screen.route);
    await reference.goto('/__referencia-v6');
    await reference.evaluate(screen.scenario);
    await expect(page.getByRole('heading', { name: screen.heading })).toBeVisible();
    await expect(reference.getByRole('heading', { name: screen.heading })).toBeVisible();

    for (const target of [page, reference]) {
      await target.evaluate(() => document.fonts.ready.then(() => undefined));
      expect(await target.evaluate(() =>
        [...document.fonts].some((font) => font.family === 'Inter' && font.status === 'loaded'),
      )).toBe(true);
    }

    const logo = page.getByRole('img', { name: 'GTog — Get Together' });
    await expect(page).toHaveTitle('GTog');
    await expect(logo).toHaveAttribute('src', '/brand/gtog-logo-oficial.png');
    expect(await logo.evaluate((element: HTMLImageElement) => [element.naturalWidth, element.naturalHeight]))
      .toEqual([1105, 350]);
    await expect(page.locator('body')).toHaveCSS('font-family', 'Inter, system-ui, sans-serif');

    for (const mode of ['claro', 'oscuro']) {
      if (mode === 'oscuro') {
        for (const target of [page, reference]) {
          await target.getByRole('button', { name: 'Tema oscuro' }).click();
          await target.mouse.move(0, 0);
        }
      }
      await expect(page.locator('html')).toHaveAttribute('data-theme', mode === 'claro' ? 'light' : 'dark');
      const currentColors = await page.locator('html').evaluate((root, names) => {
        const css = getComputedStyle(root);
        return names.map(([name]) => css.getPropertyValue(name).trim());
      }, palette);
      const referenceColors = await reference.locator('html').evaluate((root, names) => {
        const css = getComputedStyle(root);
        return names.map(([, name]) => css.getPropertyValue(name).trim());
      }, palette);
      expect(currentColors).toEqual(referenceColors);
      await compareBox(logo, reference.locator('.brand'));
      await compareBox(page.locator('.theme-switch'), reference.locator('.theme-switch'));
      for (const [current, original] of screen.pairs) {
        await compareBox(page.locator(current), reference.locator(original), 2);
      }
      if (screen.name === 'cuenta') {
        const gradient = await reference.locator('.authhero').evaluate((hero) => getComputedStyle(hero).backgroundImage);
        await expect(page.locator('.auth-intro')).toHaveCSS('background-image', gradient);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        page.viewportSize()!.width,
      );

      const captureSize = info.project.name.replace('chrome-', '');
      if (process.env['GTOG_CAPTURAS'] === '1' && ['escritorio', 'movil'].includes(captureSize)) {
        const name = `${screen.name}-${captureSize}-${mode}.png`;
        await page.screenshot({ path: `docs/evidencias/bloque-1/${name}`, animations: 'disabled' });
        await reference.screenshot({ path: info.outputPath(`v6-${name}`), animations: 'disabled' });
      }
    }
  });
}
