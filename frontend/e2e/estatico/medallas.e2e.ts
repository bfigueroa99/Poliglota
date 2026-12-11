// Ganar una medalla de verdad, en un teléfono de 360 px: el jefe del primer mundo de Mecanografía, jugado entero, da el
// bronce. El aviso lo festeja (la medalla grande y la mascota), dice las monedas junto a la XP y, como ese es el quinto
// nivel de Mecanografía y cierra el primer mundo, gana «Dedos con tilde» y «Explorador», que ya no abren nada en la
// vitrina (el tema es uno solo, Atlas, y la mascota también, Peuco). La vitrina (`#perfil-estilo`) se abre arriba de la
// pantalla, debajo de la barra fija, con el foco en su título, y la medalla ya está en el estante. jsdom no calcula
// diseño ni desplaza la página: esto solo se ve aquí.

import { nivel } from '../fixtures/contenido';
import { expect, test } from '../fixtures/prueba';
import { App, CLAVE_PROGRESO } from '../paginas/App';
import { revisarConAxe, sinScrollHorizontal } from '../paginas/diseno';
import { Nivel } from '../paginas/Nivel';
import { Perfil } from '../paginas/Perfil';
import { emptyProgress } from '../../src/core/game';

const ANCHO = 360;
test.use({ viewport: { width: ANCHO, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

const JEFE = nivel('mecanografia', 'jefe-fila-base');
const FECHA = '2026-11-30T15:00:00.000Z';

test('el jefe que da la medalla la festeja, y la vitrina la muestra en el estante', async ({ page }) => {
  // Cuatro niveles de Mecanografía jugados (sin el jefe): el jefe es el quinto y cierra el primer mundo.
  const jugados = ['postura', 'fila-base', 'primeras-palabras', 'e-i-r-u'];
  const progreso = {
    ...emptyProgress(),
    onboarded: true,
    levels: Object.fromEntries(jugados.map((id) => [`mecanografia/${id}`, { stars: 2, completions: 1, firstAt: FECHA, lastAt: FECHA }])),
  };
  await page.addInitScript(
    ({ clave, progreso }) => {
      if (localStorage.getItem(clave) === null) localStorage.setItem(clave, JSON.stringify(progreso));
    },
    { clave: CLAVE_PROGRESO, progreso },
  );
  await new App(page).abrir(`#nivel-mecanografia--${JEFE.nivel.id}`);
  await page.getByRole('button', { name: 'Enfrentar al jefe' }).click();
  await new Nivel(page).jugar(JEFE);

  const festejo = page.getByRole('region', { name: '¡Medalla de bronce en Mecanografía!' });
  await expect(festejo).toBeVisible();
  await expect(festejo.locator('svg.track-medal')).toBeVisible();
  await expect(festejo.locator('svg.mascot')).toBeVisible();
  // Las monedas, junto a la XP: las estrellas del nivel más las 10 del grado.
  await expect(page.locator('.xp-gain').getByText(/^\+\d+ monedas$/)).toBeVisible();
  // Los dos logros salen, sin nada que abrir ni que probar.
  for (const titulo of ['Dedos con tilde', 'Explorador']) {
    const logro = page.locator('.achievement').filter({ hasText: titulo });
    await expect(logro).toBeVisible();
    await expect(logro.getByRole('link')).toHaveCount(0);
    await expect(logro).not.toContainText('Abre ');
  }
  await sinScrollHorizontal(page, 'el aviso con la medalla nueva');
  expect((await revisarConAxe(page)).faltas, 'el aviso con la medalla nueva').toEqual([]);

  await new App(page).abrir('#perfil-estilo');
  const perfil = new Perfil(page);
  const titulo = perfil.vitrina.getByRole('heading', { level: 2, name: 'Tu estilo' });
  await expect(titulo).toBeFocused();
  // Arriba de la pantalla y no tapado por la barra fija: lo primero que se ve es la vitrina, no el comienzo del perfil.
  const barra = await page.locator('.topbar').boundingBox();
  const caja = await titulo.boundingBox();
  expect(caja!.y, 'el título queda debajo de la barra de arriba').toBeGreaterThanOrEqual(barra!.y + barra!.height - 1);
  expect(caja!.y, 'el título queda en la mitad de arriba de la pantalla').toBeLessThan(780 / 2);
  // La medalla da monedas, pero nada de la vitrina: nada lleva «Nuevo».
  await expect(perfil.vitrina.getByText('Nuevo', { exact: true })).toHaveCount(0);
  // La medalla nueva ya está en el estante.
  await expect(perfil.estante.getByText('Medalla de bronce de Mecanografía', { exact: true })).toBeAttached();
  await sinScrollHorizontal(page, 'el perfil abierto en la vitrina');
});
