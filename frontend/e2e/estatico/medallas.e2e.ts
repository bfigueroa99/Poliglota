// Ganar una medalla de verdad, en un teléfono de 360 px: el jefe del primer mundo de Mecanografía, jugado entero, da el
// bronce. El aviso lo festeja (la medalla grande y la mascota), dice las monedas junto a la XP y, como ese es el quinto
// nivel de Mecanografía y cierra el primer mundo, abre a Tilde y Misión espacial, cada uno con su «Probarla» o
// «Probarlo», que llevan a la vitrina misma: arriba de la pantalla, debajo de la barra fija, con el foco en su título.
// jsdom no calcula diseño ni desplaza la página: esto solo se ve aquí.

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

test('el jefe que da la medalla la festeja, y «Probarla» lleva a la vitrina', async ({ page }) => {
  // Cuatro niveles de Mecanografía jugados (sin el jefe): el jefe es el quinto, el que abre a Tilde.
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
  await new Nivel(page).jugar(JEFE.nivel);

  const festejo = page.getByRole('region', { name: '¡Medalla de bronce en Mecanografía!' });
  await expect(festejo).toBeVisible();
  await expect(festejo.locator('svg.track-medal')).toBeVisible();
  await expect(festejo.locator('svg.mascot')).toBeVisible();
  // Las monedas, junto a la XP: las estrellas del nivel más las 10 del grado.
  await expect(page.locator('.xp-gain').getByText(/^\+\d+ monedas$/)).toBeVisible();
  const logro = page.locator('.achievement').filter({ hasText: 'Dedos con tilde' });
  await expect(logro).toContainText('Abre la mascota Tilde');
  await expect(page.locator('.achievement').filter({ hasText: 'Explorador' })).toContainText('Abre el tema Misión espacial');
  await sinScrollHorizontal(page, 'el aviso con la medalla nueva');
  expect((await revisarConAxe(page)).faltas, 'el aviso con la medalla nueva').toEqual([]);

  await logro.getByRole('link', { name: 'Probarla' }).click();
  const perfil = new Perfil(page);
  const titulo = perfil.vitrina.getByRole('heading', { level: 2, name: 'Tu estilo' });
  await expect(titulo).toBeFocused();
  // Arriba de la pantalla y no tapado por la barra fija: lo primero que se ve es la vitrina, no el comienzo del perfil.
  const barra = await page.locator('.topbar').boundingBox();
  const caja = await titulo.boundingBox();
  expect(caja!.y, 'el título queda debajo de la barra de arriba').toBeGreaterThanOrEqual(barra!.y + barra!.height - 1);
  expect(caja!.y, 'el título queda en la mitad de arriba de la pantalla').toBeLessThan(780 / 2);
  // Lo recién abierto lleva «Nuevo»: Tilde y, como el jefe cerró el primer mundo («Explorador»), Misión espacial.
  await expect(perfil.tarjeta('Tilde')).toHaveAccessibleDescription(/Nuevo/);
  await expect(perfil.tarjeta('Misión espacial')).toHaveAccessibleDescription(/Nuevo/);
  // La medalla nueva ya está en el estante.
  await expect(perfil.estante.getByText('Medalla de bronce de Mecanografía', { exact: true })).toBeAttached();
  await sinScrollHorizontal(page, 'el perfil abierto en la vitrina');
});
