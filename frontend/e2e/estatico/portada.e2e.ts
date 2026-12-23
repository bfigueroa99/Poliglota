// La portada de la primera vez en escritorio (issue #106, PG-2 del estudio de UX): el héroe no se come la pantalla.
// El estudio midió que el héroe ocupaba ≈70 % de la primera pantalla y que las tarjetas de las pistas, la tarea
// principal, quedaban bajo el pliegue. Aquí, en ventanas de escritorio comunes (también la de una pantalla de 1366×768,
// que con la barra del navegador deja ≈657 px), el héroe termina antes del 55 % del alto visible y «Seguir el camino
// recomendado» y la primera tarjeta de pista se ven sin desplazar la página. El diseño no usa unidades de alto: el
// héroe mide lo mismo a cualquier alto, así que los casos bajos son los que cuentan.
// La frase de Peuco cambia con el día (useMascotLine con dayOf) y la más larga ocupa una línea más del globo: sin fijar
// el reloj, la prueba pasaba o fallaba según la fecha (issue #219). Se mide con cada frase, fijando un día que la elige.
// jsdom no calcula diseño: esto solo se ve en un navegador.

import { expect, test } from '../fixtures/prueba';
import { Inicio } from '../paginas/Inicio';

// Un día por frase del banco de bienvenida de Peuco (pickLine: el hash del día módulo 3), a mediodía en Santiago. La
// prueba comprueba que dan tres frases distintas: si el banco o el hash cambian, avisa en vez de medir menos.
const DIAS_POR_FRASE = ['2026-12-23T12:00:00-03:00', '2026-12-21T12:00:00-03:00', '2026-12-20T12:00:00-03:00'];

for (const [ancho, alto] of [
  [1280, 720],
  [1280, 800],
  [1440, 900],
  [1366, 657],
] as const) {
  test.describe(`a ${ancho}×${alto}`, () => {
    test.use({ viewport: { width: ancho, height: alto } });

    test('el héroe termina antes del 55 % del alto y las pistas asoman sin desplazar', async ({ page }) => {
      const inicio = new Inicio(page);
      const frases = new Set<string>();
      for (const dia of DIAS_POR_FRASE) {
        await page.clock.setFixedTime(new Date(dia));
        await inicio.abrir();
        const camino = inicio.bienvenida.getByRole('button', { name: 'Seguir el camino recomendado' });
        await expect(camino).toBeVisible();
        const frase = (await page.locator('.hero-welcome .mascot-bubble').textContent()) ?? '';
        frases.add(frase);
        const heroe = (await page.locator('.hero-welcome').boundingBox())!;
        expect(heroe.y + heroe.height, `el borde de abajo del héroe, con «${frase}»`).toBeLessThanOrEqual(alto * 0.55);
        const boton = (await camino.boundingBox())!;
        expect(boton.y + boton.height, '«Seguir el camino recomendado»').toBeLessThanOrEqual(alto);
        const tarjeta = (await inicio.bienvenida.locator('.track-card').first().boundingBox())!;
        expect(tarjeta.y + 24, 'la primera tarjeta de pista').toBeLessThanOrEqual(alto);
      }
      expect(frases.size, 'una medida por frase de bienvenida').toBe(DIAS_POR_FRASE.length);
    });
  });
}
