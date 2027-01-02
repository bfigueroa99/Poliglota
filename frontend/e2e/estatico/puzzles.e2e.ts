// La sección Puzzles en el build de producción, sin servidor y con el teclado de verdad: el primer puzzle de cada
// tipo resuelto desde el índice (con su XP, sus estrellas guardadas y los logros), y el diseño en 360 y 390 px, con
// los cinco destinos de la barra de abajo.

import { puzzleValue } from '../../src/core/game';
import { QUEST_XP } from '../../src/core/quests';
import { AUTOMATAS } from '../../src/puzzles/automatas/puzzles';
import { KATAS } from '../../src/puzzles/banco/katas';
import { COMPUERTAS } from '../../src/puzzles/compuertas/puzzles';
import { FABRICA } from '../../src/puzzles/fabrica/puzzles';
import { GHOST_PUZZLES } from '../../src/puzzles/fantasma/puzzles';
import { INVERNADERO } from '../../src/puzzles/invernadero/puzzles';
import { LABERINTOS } from '../../src/puzzles/laberinto/data';
import { MAQUETAR } from '../../src/puzzles/maquetar/puzzles';
import { CASES } from '../../src/puzzles/misterio/cases';
import { PERMISOS } from '../../src/puzzles/permisos/puzzles';
import { PUZZLES as RAMAS } from '../../src/puzzles/ramas/puzzles';
import { REGEX_PUZZLES } from '../../src/puzzles/regex/puzzles';
import { SELECTORES } from '../../src/puzzles/selectores/puzzles';
import { PLANIFICADOR } from '../../src/puzzles/planificador/puzzles';
import { REGISTROS } from '../../src/puzzles/registros/puzzles';
import { SUBREDES } from '../../src/puzzles/subredes/puzzles';
import { TRANSMISIONES } from '../../src/puzzles/transmisiones/days';
import { PUZZLES as TUBERIAS } from '../../src/puzzles/tuberias/puzzles';
import { expect, test } from '../fixtures/prueba';
import { App } from '../paginas/App';
import { sinScrollHorizontal } from '../paginas/diseno';
import { Puzzles } from '../paginas/Puzzles';

// Con los niveles del camino que abren los puzzles y los talleres ya pasados.
test.use({ caminoAndado: true });

/** Los primeros puzzles de cada tipo, con cómo se resuelven. */
const PRIMEROS = [
  { tipo: 'Laberinto Vim', clave: `laberinto/${LABERINTOS[0].id}`, titulo: LABERINTOS[0].title, xp: puzzleValue(LABERINTOS[0].difficulty, 3), resolver: (s: Puzzles) => s.laberinto(LABERINTOS[0]) },
  { tipo: 'Crucigrama de regex', clave: `regex/${REGEX_PUZZLES[0].id}`, titulo: REGEX_PUZZLES[0].title, xp: puzzleValue(REGEX_PUZZLES[0].difficulty, 3), resolver: (s: Puzzles) => s.crucigrama(REGEX_PUZZLES[0]) },
  { tipo: 'Tuberías de Bash', clave: `tuberias/${TUBERIAS[0].id}`, titulo: TUBERIAS[0].title, xp: puzzleValue(TUBERIAS[0].difficulty, 3), resolver: (s: Puzzles) => s.tuberia(TUBERIAS[0]) },
  { tipo: 'Ramas de Git', clave: `ramas/${RAMAS[0].id}`, titulo: RAMAS[0].title, xp: puzzleValue(RAMAS[0].difficulty, 3), resolver: (s: Puzzles) => s.ramas(RAMAS[0].solution) },
  { tipo: 'Invernadero', clave: `invernadero/${INVERNADERO[0].id}`, titulo: INVERNADERO[0].title, xp: puzzleValue(INVERNADERO[0].difficulty, 3), resolver: (s: Puzzles) => s.invernadero(INVERNADERO[0]) },
  { tipo: 'Fábrica', clave: `fabrica/${FABRICA[0].id}`, titulo: FABRICA[0].title, xp: puzzleValue(FABRICA[0].difficulty, 3), resolver: (s: Puzzles) => s.fabrica(FABRICA[0]) },
  { tipo: 'Banco de pruebas', clave: `banco/${KATAS[0].id}`, titulo: KATAS[0].title, xp: puzzleValue(KATAS[0].difficulty, 3), resolver: (s: Puzzles) => s.banco(KATAS[0].solutions[0].javascript) },
  {
    // La del 1 de diciembre: desde ese día está abierta.
    tipo: 'Transmisiones',
    clave: `transmisiones/${TRANSMISIONES[0].id}`,
    titulo: TRANSMISIONES[0].title,
    xp: puzzleValue(TRANSMISIONES[0].difficulty, 3),
    resolver: async (s: Puzzles) => {
      const entrada = await s.entrada();
      await s.transmision([String(TRANSMISIONES[0].solve1(entrada)), String(TRANSMISIONES[0].solve2(entrada))]);
    },
  },
  { tipo: 'Misterio SQL', clave: `misterio/${CASES[0].id}`, titulo: CASES[0].title, xp: puzzleValue(CASES[0].difficulty, 3), resolver: (s: Puzzles) => s.misterio(CASES[0]) },
  { tipo: 'Autómatas', clave: `automatas/${AUTOMATAS[0].id}`, titulo: AUTOMATAS[0].title, xp: puzzleValue(AUTOMATAS[0].difficulty, 3), resolver: (s: Puzzles) => s.automata(AUTOMATAS[0].solution) },
  { tipo: 'Compuertas', clave: `compuertas/${COMPUERTAS[0].id}`, titulo: COMPUERTAS[0].title, xp: puzzleValue(COMPUERTAS[0].difficulty, 3), resolver: (s: Puzzles) => s.circuito(COMPUERTAS[0], COMPUERTAS[0].solution) },
  { tipo: 'Maquetar', clave: `maquetar/${MAQUETAR[0].id}`, titulo: MAQUETAR[0].title, xp: puzzleValue(MAQUETAR[0].difficulty, 3), resolver: (s: Puzzles) => s.maquetar(MAQUETAR[0].solution) },
  { tipo: 'Permisos', clave: `permisos/${PERMISOS[0].id}`, titulo: PERMISOS[0].title, xp: puzzleValue(PERMISOS[0].difficulty, 3), resolver: (s: Puzzles) => s.permisos(PERMISOS[0].solution) },
  { tipo: 'Selectores', clave: `selectores/${SELECTORES[0].id}`, titulo: SELECTORES[0].title, xp: puzzleValue(SELECTORES[0].difficulty, 3), resolver: (s: Puzzles) => s.selector(SELECTORES[0].solution) },
  { tipo: 'Subredes', clave: `subredes/${SUBREDES[0].id}`, titulo: SUBREDES[0].title, xp: puzzleValue(SUBREDES[0].difficulty, 3), resolver: (s: Puzzles) => s.subredes(SUBREDES[0], SUBREDES[0].solution) },
  { tipo: 'Planificador', clave: `planificador/${PLANIFICADOR[0].id}`, titulo: PLANIFICADOR[0].title, xp: puzzleValue(PLANIFICADOR[0].difficulty, 3), resolver: (s: Puzzles) => s.planificador(PLANIFICADOR[0], PLANIFICADOR[0].solution) },
  { tipo: 'Registros', clave: `registros/${REGISTROS[0].id}`, titulo: REGISTROS[0].title, xp: puzzleValue(REGISTROS[0].difficulty, 3), resolver: (s: Puzzles) => s.registros(REGISTROS[0].solution) },
  { tipo: 'Carrera contra el fantasma', clave: `fantasma/${GHOST_PUZZLES[0].id}`, titulo: GHOST_PUZZLES[0].title, xp: puzzleValue(GHOST_PUZZLES[0].difficulty, 3), resolver: (s: Puzzles) => s.carrera(GHOST_PUZZLES[0]) },
];

test('el primer puzzle de cada tipo se resuelve con el teclado de verdad y guarda su XP, sus estrellas y los logros', async ({ page }) => {
  const app = new App(page);
  const seccion = new Puzzles(page);
  await app.abrir();
  await app.ir('Puzzles');
  await expect(app.titulo).toHaveText('Puzzles');

  for (const [i, p] of PRIMEROS.entries()) {
    await seccion.jugarRecomendado(p.tipo, p.titulo);
    await p.resolver(seccion);
    await expect(seccion.aviso).toBeVisible();
    await expect(seccion.aviso).toHaveAccessibleName('¡Puzzle resuelto!');
    await expect(seccion.aviso.getByRole('img', { name: '3 de 3 estrellas' })).toBeVisible();
    // La XP del puzzle, más la de una misión del día si esta partida cumplió alguna.
    expect((await seccion.xpGanada()) % QUEST_XP).toBe(0);
    expect(await seccion.xpGanada()).toBeGreaterThanOrEqual(p.xp);
    if (i === 0) await expect(seccion.aviso.getByText('Primer puzzle', { exact: true })).toBeVisible();
    if (i === PRIMEROS.length - 1) await expect(seccion.aviso.getByText('Todo terreno', { exact: true })).toBeVisible();
    await seccion.volver();
    await expect(seccion.seccion(p.tipo).getByRole('link', { name: new RegExp(`${p.titulo}.*3 de 3 estrellas`) })).toBeVisible();
  }

  const progreso = await app.progreso();
  for (const p of PRIMEROS) expect(progreso?.puzzles?.[p.clave]?.stars, p.clave).toBe(3);
  const misiones = progreso?.quests?.done.length ?? 0;
  expect(progreso?.xp).toBe(PRIMEROS.reduce((n, p) => n + p.xp, 0) + misiones * QUEST_XP);
  expect(Object.keys(progreso?.achievements ?? {})).toEqual(expect.arrayContaining(['primer-puzzle', 'todo-terreno']));
  await expect(page.getByText(/de 160 puzzles resueltos/)).toContainText('18 de 160 puzzles resueltos');
});

for (const ancho of [360, 390]) {
  test.describe(`en un teléfono de ${ancho} px`, () => {
    test.use({ viewport: { width: ancho, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

    test('el índice y un puzzle de cada tipo no se desbordan', async ({ page }) => {
      const seccion = new Puzzles(page);
      await seccion.abrir();
      await sinScrollHorizontal(page, 'índice de Puzzles');
      await seccion.seccion('Laberinto Vim').getByText('Cómo se juega').click();
      await sinScrollHorizontal(page, 'índice con el cómo se juega abierto');

      for (const p of PRIMEROS) {
        await seccion.abrir();
        await seccion.jugarRecomendado(p.tipo, p.titulo);
        await sinScrollHorizontal(page, p.tipo);
        await p.resolver(seccion);
        await expect(seccion.aviso).toBeVisible();
        await sinScrollHorizontal(page, `${p.tipo} resuelto`);
      }
    });
  });
}
