// La portada de la primera vez en escritorio (issue #106, PG-2 del estudio de UX): el héroe no se come la pantalla.
// El estudio midió que el héroe ocupaba ≈70 % de la primera pantalla y que las tarjetas de las pistas, la tarea
// principal, quedaban bajo el pliegue. Aquí, en los tamaños de escritorio más comunes, el héroe no pasa de la mitad
// del alto visible y «Seguir el camino recomendado» y la primera tarjeta de pista se ven sin desplazar la página.
// jsdom no calcula diseño: esto solo se ve en un navegador.

import { expect, test } from '../fixtures/prueba';
import { Inicio } from '../paginas/Inicio';

for (const [ancho, alto] of [
  [1280, 720],
  [1280, 800],
  [1440, 900],
  [1920, 1080],
] as const) {
  test.describe(`a ${ancho}×${alto}`, () => {
    test.use({ viewport: { width: ancho, height: alto } });

    test('el héroe ocupa a lo más la mitad y las pistas asoman sin desplazar', async ({ page }) => {
      const inicio = new Inicio(page);
      await inicio.abrir();
      const camino = inicio.bienvenida.getByRole('button', { name: 'Seguir el camino recomendado' });
      await expect(camino).toBeVisible();
      const heroe = (await page.locator('.hero-welcome').boundingBox())!;
      expect(heroe.y + heroe.height, 'el borde de abajo del héroe').toBeLessThanOrEqual(alto * 0.55);
      const boton = (await camino.boundingBox())!;
      expect(boton.y + boton.height, '«Seguir el camino recomendado»').toBeLessThanOrEqual(alto);
      const tarjeta = (await inicio.bienvenida.locator('.track-card').first().boundingBox())!;
      expect(tarjeta.y + 24, 'la primera tarjeta de pista').toBeLessThanOrEqual(alto);
    });
  });
}
