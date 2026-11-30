// El ranking con jugadores de verdad. Es la única prueba que abre el ranking: el servidor guarda cada lista 30 s en
// caché, así que en una corrida normal la primera vez que se pide ya trae a quienes jugaron aquí. Si alguien la pidió
// antes (con --repeat-each, por ejemplo), `Ranking.esperar` recarga hasta que la caché venza.

import type { Page } from '@playwright/test';
import { nivel } from '../fixtures/contenido';
import { expect, test } from '../fixtures/prueba';
import { CLAVE, nombreUnico, progresoEnElServidor } from '../fixtures/servidor';
import { App } from '../paginas/App';
import { Nivel } from '../paginas/Nivel';
import { Perfil } from '../paginas/Perfil';
import { Ranking } from '../paginas/Ranking';

const vim = nivel('vim');

/** Crea la cuenta, juega el primer nivel de Vim (con esos errores) y espera a que el servidor lo tenga. */
async function jugarConCuenta(page: Page, usuario: string, errores: number[]): Promise<number> {
  const perfil = new Perfil(page);
  await perfil.abrir();
  await perfil.crearCuenta(usuario, CLAVE);
  await new App(page).abrir(`#nivel-vim--${vim.nivel.id}`);
  const jugador = new Nivel(page);
  await jugador.empezar(vim.nivel.title);
  await jugador.jugar(vim.nivel, { errores });
  const xp = await jugador.xpGanada();
  await expect.poll(async () => (await progresoEnElServidor(page))?.xp).toBe(xp);
  return xp;
}

test('ordena por XP a quienes juegan con cuenta, marca la fila propia y se ve sin cuenta', async ({ page, nuevoDispositivo }) => {
  // Dos niveles y, en el peor caso, esperar a que venza la caché del ranking.
  test.setTimeout(90_000);
  const primera = nombreUnico('primera');
  const segunda = nombreUnico('segunda');
  const xpPrimera = await jugarConCuenta(page, primera, []);
  // La segunda se equivoca una vez: menos estrellas, menos XP.
  const otra = await nuevoDispositivo();
  const xpSegunda = await jugarConCuenta(otra, segunda, [vim.nivel.exercises.findIndex((e) => e.kind === 'choice')]);
  expect(xpPrimera).toBeGreaterThan(xpSegunda);

  const ranking = new Ranking(page);
  await ranking.abrir();
  for (const periodo of ['Esta semana', 'Total'] as const) {
    await ranking.esperar(periodo, primera, segunda);
    await expect(ranking.fila(primera)).toContainText(`${primera}tú`);
    // La XP va al final de la fila.
    await expect(ranking.fila(primera)).toHaveText(new RegExp(`\\s${xpPrimera}$`));
    await expect(ranking.fila(segunda)).toHaveText(new RegExp(`\\s${xpSegunda}$`));
    await expect(ranking.fila(segunda)).not.toContainText('tú');
    const [p1, p2] = await ranking.posiciones(primera, segunda);
    expect(p1, `${periodo}: la de más XP va primero`).toBeLessThan(p2);
  }

  // La segunda ve su propia fila marcada.
  const rankingSegunda = new Ranking(otra);
  await rankingSegunda.abrir();
  await rankingSegunda.esperar('Esta semana', segunda);
  await expect(rankingSegunda.fila(segunda)).toContainText(`${segunda}tú`);

  // Sin cuenta también se ve, con la invitación a crear una.
  const visita = await nuevoDispositivo();
  const rankingVisita = new Ranking(visita);
  await rankingVisita.abrir();
  await rankingVisita.esperar('Esta semana', primera, segunda);
  await expect(rankingVisita.filas.filter({ hasText: /tú/ })).toHaveCount(0);
  await expect(visita.getByRole('link', { name: /crea una cuenta/ })).toBeVisible();
});
