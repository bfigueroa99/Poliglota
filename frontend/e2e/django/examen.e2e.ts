// El examen de la certificación entre dos dispositivos con la misma cuenta (#119): uno lo rinde mientras el otro, que
// él no vio, lo reprueba hoy y lo sube. Antes de cerrarlo, el primero trae el progreso del servidor: su intento no
// cuenta aunque saque la nota, y el servidor no queda con un aprobado.

import { exerciseKey } from '../../src/core/review';
import { pista } from '../fixtures/contenido';
import { expect, test } from '../fixtures/prueba';
import { CLAVE, nombreUnico, progresoEnElServidor } from '../fixtures/servidor';
import { App } from '../paginas/App';
import { Nivel } from '../paginas/Nivel';
import { Perfil } from '../paginas/Perfil';

const C = pista('c');
/** Cada ejercicio de C por su clave, la misma que la app pone en la pregunta que muestra. */
const POR_CLAVE = new Map(C.worlds.flatMap((w) => w.levels.flatMap((l) => l.exercises.map((ex) => [exerciseKey(C.id, l.id, ex), ex] as const))));

test('reprobado hoy en el teléfono, el examen que rinde el computador no cuenta aunque saque la nota', async ({ page, nuevoDispositivo }) => {
  test.setTimeout(120_000);
  const usuario = nombreUnico('ada');
  const perfil = new Perfil(page);
  await perfil.abrir();
  await perfil.crearCuenta(usuario, CLAVE);
  await perfil.esperarGuardado();

  // Todos los niveles de C hechos ayer, como si se hubieran jugado aquí.
  await page.evaluate((levelIds) => {
    const key = 'poliglota:progreso:v1';
    const p = JSON.parse(localStorage.getItem(key) ?? '{}');
    const at = new Date(Date.now() - 86_400_000).toISOString();
    for (const id of levelIds) p.levels[`c/${id}`] = { stars: 3, completions: 1, firstAt: at, lastAt: at };
    localStorage.setItem(key, JSON.stringify(p));
  }, C.worlds.flatMap((w) => w.levels.map((l) => l.id)));
  await page.reload();
  await expect.poll(async () => Object.keys((await progresoEnElServidor(page))?.levels ?? {}).length).toBeGreaterThan(0);

  // El computador abre el examen.
  await new App(page).abrir('#examen-c');
  const avance = page.getByRole('progressbar', { name: 'Avance' });
  await expect(avance).toHaveAttribute('aria-valuetext', /^0 de \d+ preguntas$/);
  const total = Number(/de (\d+)/.exec((await avance.getAttribute('aria-valuetext')) ?? '')?.[1]);

  // Mientras, el teléfono entra a la cuenta, reprueba el examen hoy y lo sube.
  const telefono = await nuevoDispositivo();
  const otroPerfil = new Perfil(telefono);
  await otroPerfil.abrir();
  await otroPerfil.entrar(usuario, CLAVE);
  await expect.poll(async () => Object.keys((await new App(telefono).progreso())?.levels ?? {}).length).toBeGreaterThan(0);
  const hoy = await new App(telefono).hoy();
  await telefono.evaluate((dia) => {
    const key = 'poliglota:progreso:v1';
    const p = JSON.parse(localStorage.getItem(key) ?? '{}');
    p.exams = { c: { best: 10, total: 20, lastDay: dia } };
    localStorage.setItem(key, JSON.stringify(p));
  }, hoy);
  await telefono.reload();
  await expect.poll(async () => (await progresoEnElServidor(telefono))?.exams?.c?.lastDay).toBe(hoy);

  // El computador responde bien todo el examen. Cada pregunta dice qué ejercicio es con su clave (`data-ejercicio`,
  // la `exerciseKey` del repaso): se busca en el mapa de las semillas, sin adivinarla por el texto (#500).
  const jugador = new Nivel(page);
  const pregunta = page.getByRole('main').locator('[data-ejercicio]');
  let anterior = '';
  for (let i = 0; i < total; i++) {
    // Cada ejercicio sale una vez en el examen: la clave cambia con la pregunta, y así no se lee la que se va.
    await expect(pregunta).not.toHaveAttribute('data-ejercicio', anterior);
    const clave = (await pregunta.getAttribute('data-ejercicio')) ?? '';
    const ej = POR_CLAVE.get(clave);
    if (!ej) throw new Error(`La clave «${clave}» no es de ningún ejercicio de C`);
    await jugador.responder(ej);
    await jugador.continuar.click();
    anterior = clave;
  }

  await expect(page.getByRole('heading', { level: 1, name: 'Este intento no cuenta' })).toBeVisible();
  // Sacó la nota completa: aun así no cuenta.
  await expect(page.getByText(/de \d+ bien \(para aprobar/)).toContainText(`${total} de ${total} bien`);
  await expect(page.getByRole('link', { name: 'Reclamar el certificado' })).toHaveCount(0);
  expect((await new App(page).progreso())?.exams?.c).toEqual({ best: 10, total: 20, lastDay: hoy });
  // Un intento que no cuenta no cambia nada, así que no hay un cambio que esperar en el servidor: se deja pasar la
  // subida agrupada (800 ms en state.tsx) con margen antes de mirar que el aprobado no llegó.
  await page.waitForTimeout(2000);
  expect((await progresoEnElServidor(page))?.exams?.c).toEqual({ best: 10, total: 20, lastDay: hoy });
});
