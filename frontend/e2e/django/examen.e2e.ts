// El examen de la certificación entre dos dispositivos con la misma cuenta (#119): uno lo rinde mientras el otro, que
// él no vio, lo reprueba hoy y lo sube. Antes de cerrarlo, el primero trae el progreso del servidor: su intento no
// cuenta aunque saque la nota, y el servidor no queda con un aprobado.

import { pista, trozoDeConsigna } from '../fixtures/contenido';
import { expect, test } from '../fixtures/prueba';
import { CLAVE, nombreUnico, progresoEnElServidor } from '../fixtures/servidor';
import { App } from '../paginas/App';
import { Nivel } from '../paginas/Nivel';
import { Perfil } from '../paginas/Perfil';
import { visible } from '../paginas/texto';
import { lineName } from '../../src/exercises/lineName';

const C = pista('c');
const EJERCICIOS = C.worlds.flatMap((w) => w.levels.flatMap((l) => l.exercises));

/**
 * Un texto con los espacios juntos y sin los de los bordes, de los dos lados de la comparación. Una opción puede terminar
 * en espacio («uno », lo que imprime `printf("uno ")` en enum-y-switch). El textContent del botón también lo trae, pero
 * la prueba lo recortaba con `trim()` y comparaba contra la opción cruda: nunca encontraba ese ejercicio, y fallaba cada
 * vez que el examen lo sacaba (5 de los 45 del último mundo, cerca de 1 vez de cada 9).
 * Sirve aquí porque ninguna opción de C se distingue solo por sus espacios; en bash.json, «hola mundo» y «hola    mundo»
 * quedarían iguales.
 */
const plano = (texto: string) => texto.replace(/\s+/g, ' ').trim();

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

  // El computador responde bien todo el examen.
  const jugador = new Nivel(page);
  for (let i = 0; i < total; i++) {
    const consigna = (await jugador.consigna.textContent()) ?? '';
    // Dos ejercicios pueden compartir el trozo de consigna: vale el de la forma que se ve (una caja, líneas por
    // ubicar, opciones), y de esos el del trozo más largo.
    const forma = (await page.getByRole('textbox', { name: 'Tu respuesta' }).count())
      ? ['input']
      : (await page.getByRole('group', { name: 'Líneas por ubicar' }).count())
        ? ['order']
        : ['choice', 'trap', 'bug', 'fix'];
    // Y lo que se ve tiene que ser lo suyo: sus opciones, sus líneas por ubicar o sus líneas de código.
    const grupo = page.getByRole('main').getByRole('group');
    const botones = await grupo.getByRole('button').allTextContents();
    const nombres = await grupo.getByRole('button').evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label') ?? b.textContent ?? ''));
    // Varias preguntas dicen lo mismo («¿Qué imprime?») y solo cambia su código: también tiene que verse ese código.
    const pantalla = ((await page.getByRole('main').textContent()) ?? '').replace(/\s+/g, '');
    const codigo = (e: (typeof EJERCICIOS)[number]) => {
      const c = 'code' in e ? e.code : undefined;
      // En «Encuentra el error» cada línea es un botón con su número delante: se busca línea por línea.
      const tramos = Array.isArray(c) ? c : [c ?? ''];
      return tramos.every((t) => pantalla.includes(t.replace(/\s+/g, '')));
    };
    const mismas = (e: (typeof EJERCICIOS)[number]) => {
      if (!codigo(e)) return false;
      if (e.kind === 'choice' || e.kind === 'trap') return e.options.every((o) => botones.some((b) => plano(b).endsWith(plano(visible(o)))));
      if (e.kind === 'order') return e.lines.every((l) => nombres.includes(lineName(l)));
      if (e.kind === 'bug' || e.kind === 'fix') return e.code.length === botones.length;
      return true;
    };
    const ej = EJERCICIOS.filter((e) => forma.includes(e.kind) && consigna.includes(trozoDeConsigna(e)) && mismas(e)).sort(
      (a, b) => trozoDeConsigna(b).length - trozoDeConsigna(a).length,
    )[0];
    if (!ej) throw new Error(`No encuentro el ejercicio de la consigna «${consigna}»`);
    await jugador.responder(ej);
    await jugador.continuar.click();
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
