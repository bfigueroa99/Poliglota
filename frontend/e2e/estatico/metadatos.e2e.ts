// Los metadatos para compartir y buscar (issue #167) en el index.html construido, como lo recibe un rastreador: la
// página servida trae Open Graph, Twitter y el JSON-LD, y la imagen que nombran llega como PNG (no la página de la
// app, que nginx devuelve para cualquier ruta que no existe). Abrir la página con el bloque JSON-LD no deja nada en la
// consola: la CSP no lo toma por un programa. src/share-meta.test.ts mira lo mismo en el index.html del repo.

import { expect, test } from '../fixtures/prueba';
import { readShareMeta } from '../../src/test/shareMeta';

test('el index.html servido trae los metadatos y su imagen es un PNG de 1200 × 630', async ({ page, request }) => {
  const respuesta = await request.get('/');
  expect(respuesta.ok()).toBe(true);
  const meta = readShareMeta(await respuesta.text());
  expect(meta.og('og:title')).toBe('Políglota');
  expect(meta.og('og:locale')).toBe('es_CL');
  expect(meta.named('twitter:card')).toBe('summary_large_image');
  expect(meta.jsonLd).toMatchObject({ '@type': 'WebApplication', isAccessibleForFree: true, inLanguage: 'es' });

  // Construido sin POLIGLOTA_PUBLIC_ORIGIN, ya sin el marcador: una ruta, que Vite deja relativa por `base: './'`.
  expect(meta.og('og:image')).toBe('./og-peuco.png');
  expect(meta.named('twitter:image')).toBe('./og-peuco.png');
  const imagen = await request.get(meta.og('og:image')!);
  expect(imagen.ok()).toBe(true);
  expect(imagen.headers()['content-type']).toBe('image/png');
  const bytes = await imagen.body();
  expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([1200, 630]);

  // La app abre igual, con el bloque de datos en la página y la CSP de nginx (la vigilancia revisa la consola).
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});
