// La portada de la primera vez en escritorio (issue #106, PG-2 del estudio de UX): el héroe no se come la pantalla.
// El estudio midió que el héroe ocupaba ≈70 % de la primera pantalla y que las tarjetas de las pistas, la tarea
// principal, quedaban bajo el pliegue. Aquí, en ventanas de escritorio comunes (también la de una pantalla de 1366×768,
// que con la barra del navegador deja ≈657 px, y las bajas de 1024×600, 1024×720 y 1366×600), el héroe termina antes
// del 55 % del alto visible y «Seguir el camino recomendado» y la primera tarjeta de pista se ven sin desplazar la
// página. El héroe mide lo mismo a cualquier alto (redesign.css solo lo aprieta en pantallas bajas, con un @media de
// alto), así que los casos bajos son los que cuentan.
// La frase de Peuco cambia con el día (useMascotLine con dayOf) y la más larga ocupa una línea más del globo: sin fijar
// el reloj, la prueba pasaba o fallaba según la fecha (issue #219). Se mide con cada frase del banco: el reloj avanza día
// por día hasta que la portada mostró todas. No se fijan días a mano: con una frase más en el banco, el hash repartiría
// esos días de otra forma y una frase podría quedar sin medir.
// jsdom no calcula diseño: esto solo se ve en un navegador.

import { expect, test } from '../fixtures/prueba';
import { PEUCO } from '../../src/ui/mascots/peuco';
import { emptyProgress, type Progress } from '../../src/core/game';
import { CLAVE_PROGRESO } from '../paginas/App';
import { Inicio } from '../paginas/Inicio';
import { pista } from '../fixtures/contenido';

const VIM = pista('vim');

const FRASES = new Set(PEUCO.lines.bienvenida);
// Desde un mediodía en Santiago (lejos del cambio de día). Con un reparto parejo, 60 días sobran para ver cada frase.
const PRIMER_DIA = new Date('2026-12-01T12:00:00-03:00');
const DIAS_COMO_MUCHO = 60;

for (const [ancho, alto] of [
  [1280, 720],
  [1280, 800],
  [1440, 900],
  [1366, 657],
  [1024, 600],
  [1024, 720],
  [1366, 600],
] as const) {
  test.describe(`a ${ancho}×${alto}`, () => {
    test.use({ viewport: { width: ancho, height: alto } });

    test('el héroe termina antes del 55 % del alto y las pistas asoman sin desplazar', async ({ page }) => {
      const inicio = new Inicio(page);
      const frases = new Set<string>();
      for (let dia = 0; dia < DIAS_COMO_MUCHO && frases.size < FRASES.size; dia++) {
        await page.clock.setFixedTime(new Date(PRIMER_DIA.getTime() + dia * 86_400_000));
        await inicio.abrir();
        const camino = inicio.bienvenida.getByRole('button', { name: 'Seguir el camino recomendado' });
        await expect(camino).toBeVisible();
        const frase = (await page.locator('.hero-welcome .mascot-bubble').textContent()) ?? '';
        expect(FRASES.has(frase), `«${frase}» es del banco de bienvenida`).toBe(true);
        if (frases.has(frase)) continue;
        frases.add(frase);
        const heroe = (await page.locator('.hero-welcome').boundingBox())!;
        expect(heroe.y + heroe.height, `el borde de abajo del héroe, con «${frase}»`).toBeLessThanOrEqual(alto * 0.55);
        const boton = (await camino.boundingBox())!;
        expect(boton.y + boton.height, '«Seguir el camino recomendado»').toBeLessThanOrEqual(alto);
        const tarjeta = (await inicio.bienvenida.locator('.track-card').first().boundingBox())!;
        expect(tarjeta.y + 24, 'la primera tarjeta de pista').toBeLessThanOrEqual(alto);
      }
      expect([...frases].sort(), 'una medida por frase del banco de bienvenida').toEqual([...FRASES].sort());
    });
  });
}

// Con el texto grande o muy grande de Ajustes (#237) la bienvenida también cabe: redesign.css la aprieta en las pantallas
// bajas (el titular no crece y el globo de Peuco se esconde), así que la frase del día no cuenta aquí. Sin eso, a
// 1024×600 con letra muy grande ocupaba el 77 % y «Seguir el camino recomendado» quedaba bajo el pliegue.
for (const size of ['large', 'xlarge'] as const) {
  test.describe(`a 1024×600, con letra ${size === 'large' ? 'grande' : 'muy grande'}`, () => {
    test.use({ viewport: { width: 1024, height: 600 } });

    test('el héroe termina antes del 55 % y el camino recomendado se ve sin desplazar', async ({ page }) => {
      await page.clock.setFixedTime(PRIMER_DIA);
      // Quien no jugó nada todavía, solo con el ajuste puesto.
      const progreso: Progress = { ...emptyProgress(), reading: { size, motion: 'auto', at: '2026-12-01T12:00:00.000Z' } };
      await page.addInitScript(({ clave, progreso }) => localStorage.setItem(clave, JSON.stringify(progreso)), { clave: CLAVE_PROGRESO, progreso });
      const inicio = new Inicio(page);
      await inicio.abrir();
      const camino = inicio.bienvenida.getByRole('button', { name: 'Seguir el camino recomendado' });
      await expect(camino).toBeVisible();
      const heroe = (await page.locator('.hero-welcome').boundingBox())!;
      expect(heroe.y + heroe.height, 'el borde de abajo del héroe').toBeLessThanOrEqual(600 * 0.55);
      const boton = (await camino.boundingBox())!;
      expect(boton.y + boton.height, '«Seguir el camino recomendado»').toBeLessThanOrEqual(600);
    });
  });
}

// Quien todavía no pasa la bienvenida pero entró a un nivel por su enlace y lo dejó a medias (#240): la tarjeta de la
// partida no va en el héroe de la bienvenida (su estilo es el del héroe de quien vuelve, y lo alargaba hasta empujar
// «Seguir el camino recomendado» bajo el pliegue). El nivel la retoma igual, por su enlace.
test.describe('a 1024×600, con una partida a medias', () => {
  test.use({ viewport: { width: 1024, height: 600 } });

  test('el héroe de la bienvenida sigue bajo el 55 % y sin la tarjeta de la partida', async ({ page }) => {
    await page.goto(`/#nivel-vim--${VIM.worlds[0].levels[0].id}`);
    await page.getByRole('button', { name: 'Ir a los ejercicios' }).click();
    const inicio = new Inicio(page);
    await inicio.abrir();
    const camino = inicio.bienvenida.getByRole('button', { name: 'Seguir el camino recomendado' });
    await expect(camino).toBeVisible();
    await expect(page.getByRole('link', { name: /Seguir la partida/ })).toHaveCount(0);
    const heroe = (await page.locator('.hero-welcome').boundingBox())!;
    expect(heroe.y + heroe.height, 'el borde de abajo del héroe').toBeLessThanOrEqual(600 * 0.55);
    const boton = (await camino.boundingBox())!;
    expect(boton.y + boton.height, '«Seguir el camino recomendado»').toBeLessThanOrEqual(600);
    // Y la partida sigue guardada: el nivel la retoma por su enlace.
    await page.goto(`/#nivel-vim--${VIM.worlds[0].levels[0].id}`);
    await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Ir a los ejercicios' })).toHaveCount(0);
  });
});
