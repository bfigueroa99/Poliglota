// Las páginas estáticas por pista (issue #168) en el build servido con las cabeceras de nginx, como las ve un buscador o
// quien tiene JavaScript apagado: una por pista de order.json, legibles sin correr nada, y con el enlace que lleva a su
// pista en la app. src/prerender/pages.test.ts prueba el contenido de cada una y el sitemap con dominio.

import { ordenDePistas, pista } from '../fixtures/contenido';
import { expect, test } from '../fixtures/prueba';
import { revisarConAxe, sinScrollHorizontal } from '../paginas/diseno';

test.describe('con JavaScript desactivado', () => {
  test.use({ javaScriptEnabled: false });

  test('la portada lleva a la lista, y la lista, a la página de cada pista', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'todas las pistas y lo que enseña cada una' }).click();
    await expect(page).toHaveURL(/\/pistas\.html$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Todas las pistas');
    for (const id of ordenDePistas()) await expect(page.getByRole('link', { name: pista(id).name, exact: true }), id).toHaveAttribute('href', `pistas/${id}.html`);
    await page.getByRole('link', { name: 'Rust', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Aprende Rust jugando');
  });

  test('cada pista de order.json tiene su página, con sus mundos y niveles a la vista', async ({ page }) => {
    for (const id of ordenDePistas()) {
      const { name, tagline, worlds } = pista(id);
      // El servidor devuelve la app para lo que no existe: el título dice que esta es la página de la pista.
      const respuesta = await page.goto(`/pistas/${id}.html`);
      expect(respuesta?.headers()['content-type'], id).toContain('text/html');
      await expect(page, id).toHaveTitle(`Aprende ${name} jugando y gratis · Políglota`);
      await expect(page.getByText(tagline, { exact: true })).toBeVisible();
      for (const [i, w] of worlds.entries()) await expect(page.getByRole('heading', { level: 2, name: `Mundo ${i + 1}: ${w.title}`, exact: true })).toBeVisible();
      await expect(page.getByRole('main').locator('ol > li')).toHaveCount(worlds.flatMap((w) => w.levels).length);
    }
  });
});

test('«Empezar» abre la pista en la app, sin cambiar su dirección de siempre', async ({ page }) => {
  await page.goto('/pistas/rust.html');
  await page.getByRole('link', { name: 'Empezar Rust' }).click();
  await expect(page).toHaveURL(/\/#pista-rust$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Rust' })).toBeVisible();
});

test('robots.txt llega como texto y, sin dominio definido, no anuncia un sitemap', async ({ request }) => {
  const robots = await request.get('/robots.txt');
  expect(robots.headers()['content-type']).toContain('text/plain');
  expect(await robots.text()).toBe('User-agent: *\nDisallow: /api/\nDisallow: /admin/\n');
  // vite preview, como nginx, devuelve la app para lo que no existe: no hay un sitemap con direcciones inventadas.
  expect(await (await request.get('/sitemap.xml')).text()).not.toContain('<urlset');
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`se lee en el celular, en ${colorScheme === 'light' ? 'claro' : 'oscuro'}: letras de Atlas, contraste y nada se desborda`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.setViewportSize({ width: 360, height: 740 });
    for (const ruta of ['/pistas.html', '/pistas/rust.html', '/pistas/ihc.html']) {
      await page.goto(ruta);
      await sinScrollHorizontal(page, ruta);
      expect(await page.evaluate(async () => (await document.fonts.ready, [...document.fonts].map((f) => f.status))), ruta).toEqual(['loaded', 'loaded']);
      const { faltas, contrasteSinDecidir } = await revisarConAxe(page);
      expect(faltas, ruta).toEqual([]);
      expect(contrasteSinDecidir, ruta).toEqual([]);
    }
  });
}
