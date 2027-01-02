// Las reglas de los talleres y de la certificación: XP y racha de un paso, el examen (nota, días, repaso), el reclamo
// del certificado, la fusión entre dispositivos, la lectura de un progreso guardado y las constantes que el servidor
// tiene escritas aparte (progress/tests/fixtures/certificacion.json).

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { WORKSHOP_LIST, workshopsRequired } from '../workshops/list';
import { withoutDates } from '../test/since';
import { BUNDLED_TRACKS } from '../content';
import { certificationStatus, examByWorld, examItems, examWorlds, LEVEL_SINCE, levelsRequired, WORLD_SINCE, worldsRequired } from './certification';
import { cleanName, EXAM_MAX_TYPING, EXAM_PASS, EXAM_PASS_XP, EXAM_SIZE, mergeCertificates, mergeExams, NAME_MAX, NAME_MIN, passMark } from './exams';
import { applyCertificate, applyExam, applyWorkshopStep, emptyProgress, mergeProgress, PRACTICE_XP, type Progress } from './game';
import { parseProgress } from './storage';
import type { Exercise, Track, TrackLike } from './types';
import { currentStep, isWorkshopDone, mergeWorkshops, WORKSHOP_DONE_XP, WORKSHOP_STEP_XP, workshopStepXp } from './workshops';

const NOW = new Date('2026-12-01T15:00:00');
const TOMORROW = new Date('2026-12-02T09:00:00');
const ISO = '2026-12-01T10:00:00.000Z';

const choice = (n: number): Exercise => ({ kind: 'choice', prompt: `Pregunta ${n}`, options: ['a', 'b'], answer: 0, explain: 'Porque sí.' });
const typing = (n: number): Exercise => ({ kind: 'typing', prompt: `Texto ${n}`, text: `texto ${n}`, targetWpm: 30, explain: 'Escribir.' });

/** Una pista de prueba: `worlds` mundos de dos niveles con `perLevel` ejercicios cada uno. */
function track(id: string, worlds: number, perLevel: number, make: (n: number) => Exercise = choice): Track {
  let n = 0;
  return {
    id,
    name: id,
    glyph: id.slice(0, 2),
    color: '#336699',
    tagline: '',
    syntax: 'plain',
    worlds: Array.from({ length: worlds }, (_, w) => ({
      id: `m${w}`,
      title: `Mundo ${w}`,
      description: '',
      levels: Array.from({ length: 2 }, (_, l) => ({
        id: `m${w}-n${l}`,
        title: `Nivel ${l}`,
        lesson: '',
        exercises: Array.from({ length: perLevel }, () => make(n++)),
      })),
    })),
  };
}

const RUST = track('rust', 3, 5);
const TRACKS: TrackLike[] = [RUST];

function withLevels(t: TrackLike, p: Progress = emptyProgress()): Progress {
  const levels = { ...p.levels };
  for (const w of t.worlds) for (const l of w.levels) levels[`${t.id}/${l.id}`] = { stars: 3, completions: 1, firstAt: ISO, lastAt: ISO };
  return { ...p, levels };
}

const results = (right: number, total = EXAM_SIZE) => Array.from({ length: total }, (_, i) => ({ key: `rust/m0-n0/${String(i).padStart(8, '0')}`, correct: i < right }));

describe('los talleres', () => {
  const bitacora = { workshopId: 'bitacora-de-a-bordo', kind: 'taller' as const, steps: 3 };

  it('cada paso nuevo da su XP y el último, además, lo de terminar', () => {
    expect(workshopStepXp(undefined, { kind: 'taller', steps: 3 }, 0)).toBe(WORKSHOP_STEP_XP);
    expect(workshopStepXp({ steps: 2, at: ISO }, { kind: 'taller', steps: 3 }, 2)).toBe(WORKSHOP_STEP_XP + WORKSHOP_DONE_XP.taller);
    expect(workshopStepXp(undefined, { kind: 'lab', steps: 1 }, 0)).toBe(WORKSHOP_STEP_XP + WORKSHOP_DONE_XP.lab);
    // Un paso ya aprobado, o uno salteado, no da nada.
    expect(workshopStepXp({ steps: 2, at: ISO }, { kind: 'taller', steps: 3 }, 0)).toBe(0);
    expect(workshopStepXp({ steps: 1, at: ISO }, { kind: 'taller', steps: 3 }, 2)).toBe(0);
  });

  it('aprobar el paso que toca suma un paso, da XP y sostiene la racha; el último lo da por terminado', () => {
    let p = emptyProgress();
    const first = applyWorkshopStep(p, { ...bitacora, step: 0, seconds: 30 }, TRACKS, NOW);
    expect(first.xp).toBe(WORKSHOP_STEP_XP);
    expect(first.streakExtended).toBe(true);
    expect(first.progress.workshops?.['bitacora-de-a-bordo']).toEqual({ steps: 1, at: NOW.toISOString() });
    p = first.progress;
    p = applyWorkshopStep(p, { ...bitacora, step: 1 }, TRACKS, NOW).progress;
    const last = applyWorkshopStep(p, { ...bitacora, step: 2 }, TRACKS, NOW);
    expect(last.xp).toBe(WORKSHOP_STEP_XP + WORKSHOP_DONE_XP.taller);
    expect(last.progress.workshops?.['bitacora-de-a-bordo']).toMatchObject({ steps: 3, doneAt: NOW.toISOString() });
    expect(last.newAchievements.map((a) => a.id)).toContain('taller');
    expect(isWorkshopDone(last.progress.workshops, { id: 'bitacora-de-a-bordo', steps: 3 })).toBe(true);
  });

  it('volver a aprobar un paso hecho, o uno que no toca, no cambia nada', () => {
    const p = applyWorkshopStep(emptyProgress(), { ...bitacora, step: 0 }, TRACKS, NOW).progress;
    for (const step of [0, 2]) {
      const r = applyWorkshopStep(p, { ...bitacora, step }, TRACKS, NOW);
      expect(r.xp).toBe(0);
      expect(r.progress.workshops).toEqual(p.workshops);
      expect(r.streakExtended).toBe(false);
    }
  });

  it('el paso que toca es el primero sin aprobar, o el último si está terminado', () => {
    const w = { id: 'x', steps: 3 };
    expect(currentStep(undefined, w)).toBe(0);
    expect(currentStep({ x: { steps: 2, at: ISO } }, w)).toBe(2);
    expect(currentStep({ x: { steps: 3, at: ISO, doneAt: ISO } }, w)).toBe(2);
  });

  it('dos dispositivos se juntan con los más pasos y las fechas más tempranas', () => {
    const a = { x: { steps: 2, at: '2026-11-02T00:00:00.000Z' }, y: { steps: 1, at: ISO, doneAt: '2026-11-05T00:00:00.000Z' } };
    const b = { x: { steps: 5, at: '2026-11-03T00:00:00.000Z', doneAt: '2026-11-04T00:00:00.000Z' }, z: { steps: 1, at: ISO } };
    expect(mergeWorkshops(a, b)).toEqual({
      x: { steps: 5, at: '2026-11-02T00:00:00.000Z', doneAt: '2026-11-04T00:00:00.000Z' },
      y: a.y,
      z: b.z,
    });
  });
});

describe('la certificación de una pista', () => {
  it('pide todos los niveles (los saltados cuentan) y, si la pista tiene talleres, sus talleres', () => {
    const empty = certificationStatus(emptyProgress(), RUST, '2026-12-01');
    expect(empty).toMatchObject({ ready: false, canTakeExam: false, levels: { done: 0, total: 6 }, workshops: { total: 0 } });
    const done = withLevels(RUST);
    done.levels['rust/m0-n0'] = { ...done.levels['rust/m0-n0'], skipped: true };
    expect(certificationStatus(done, RUST, '2026-12-01')).toMatchObject({ ready: true, canTakeExam: true });

    const js = { ...track('javascript', 1, 3), id: 'javascript' };
    const jsDone = withLevels(js);
    const status = certificationStatus(jsDone, js, '2026-12-01');
    expect(status.ready).toBe(false);
    expect(status.workshops.pending.map((w) => w.id)).toEqual(WORKSHOP_LIST.filter((w) => w.trackId === 'javascript').map((w) => w.id));
    const workshops = Object.fromEntries(WORKSHOP_LIST.filter((w) => w.trackId === 'javascript').map((w) => [w.id, { steps: w.steps, at: ISO, doneAt: ISO }]));
    expect(certificationStatus({ ...jsDone, workshops }, js, '2026-12-01').canTakeExam).toBe(true);
  });

  it('reprobado, el examen se vuelve a rendir otro día; aprobado, se reclama el certificado', () => {
    const p = withLevels(RUST);
    const failed = applyExam(p, 'rust', results(EXAM_PASS - 1), TRACKS, NOW);
    expect(failed.passed).toBe(false);
    expect(certificationStatus(failed.progress, RUST, '2026-12-01')).toMatchObject({ retryTomorrow: true, canTakeExam: false });
    expect(certificationStatus(failed.progress, RUST, '2026-12-02')).toMatchObject({ retryTomorrow: false, canTakeExam: true });
    const passed = applyExam(failed.progress, 'rust', results(EXAM_PASS), TRACKS, TOMORROW);
    expect(certificationStatus(passed.progress, RUST, '2026-12-02')).toMatchObject({ passed: true, canTakeExam: false, canClaim: true });
  });

  it('reprobado hoy, un intento que termina después (abierto antes en otra pestaña) no cuenta hasta mañana', () => {
    const failed = applyExam(withLevels(RUST), 'rust', results(EXAM_PASS - 1), TRACKS, NOW);
    const later = new Date('2026-12-01T18:00:00');
    const again = applyExam(failed.progress, 'rust', results(EXAM_SIZE), TRACKS, later);
    expect(again).toMatchObject({ counted: false, passed: false, xp: 0, streakExtended: false });
    expect(again.progress).toEqual(failed.progress);
    expect(certificationStatus(again.progress, RUST, '2026-12-01')).toMatchObject({ passed: false, retryTomorrow: true, canClaim: false });
    expect(applyExam(failed.progress, 'rust', results(EXAM_SIZE), TRACKS, TOMORROW)).toMatchObject({ counted: true, passed: true });
  });
});

const DATED = '2026-12-10T00:00:00.000Z';
const BEFORE = '2026-12-09T23:59:59.000Z';
const at = (passedAt: string) => ({ best: 19, total: 20, lastDay: passedAt.slice(0, 10), passedAt });

describe('un proyecto que llegó después de la certificación (`since`)', () => {
  const py = { ...track('python', 1, 3), id: 'python' };
  const old = WORKSHOP_LIST.filter((w) => w.trackId === 'python' && w.since === undefined);
  const added = WORKSHOP_LIST.filter((w) => w.trackId === 'python' && w.since !== undefined);
  // Como quedan al promover, con `loop.py fechar`.
  const dated = WORKSHOP_LIST.map((w) => (w.since !== undefined ? { ...w, since: DATED } : w));
  const oldDone = Object.fromEntries(old.map((w) => [w.id, { steps: w.steps, at: ISO, doneAt: ISO }]));
  const passedAt = (when: string): Progress => ({ ...withLevels(py), workshops: oldDone, exams: { python: at(when) } });

  it('Python tiene proyectos nuevos con `since`: los que esta prueba mira', () => {
    expect(added.map((w) => w.id)).toEqual(['lecturas-de-sensores', 'registro-de-averias']);
  });

  it('con fecha: a quien aprobó el examen antes no se le piden; a quien aprueba después, sí', () => {
    expect(workshopsRequired('python', BEFORE, dated).map((w) => w.id)).toEqual(old.map((w) => w.id));
    expect(workshopsRequired('python', DATED, dated).map((w) => w.id)).toEqual([...old, ...added].map((w) => w.id));
    expect(workshopsRequired('python', undefined, dated)).toHaveLength(old.length + added.length);
  });

  it('sin fecha todavía (`null`, solo en dev): no se le piden a nadie, apruebe cuando apruebe', () => {
    withoutDates(() => {
      for (const when of [BEFORE, '2027-06-01T00:00:00.000Z']) {
        expect(certificationStatus(passedAt(when), py, '2027-06-02')).toMatchObject({ canClaim: true, workshops: { total: old.length, pending: [] } });
      }
      expect(certificationStatus({ ...withLevels(py), workshops: oldDone }, py, '2026-12-25')).toMatchObject({ ready: true, workshops: { total: old.length } });
    });
  });
});

describe('los proyectos de HTML y CSS (#497), que llegan a una pista que ya certificaba sin ellos', () => {
  const html = { ...track('html-css', 1, 3), id: 'html-css' };
  const projects = WORKSHOP_LIST.filter((w) => w.trackId === 'html-css');
  const dated = WORKSHOP_LIST.map((w) => (w.trackId === 'html-css' ? { ...w, since: DATED } : w));
  const passedAt = (when: string): Progress => ({ ...withLevels(html), exams: { 'html-css': at(when) } });

  it('son un taller y un lab, sin fecha mientras están solo en dev: no se le piden a nadie', () => {
    expect(projects.map((w) => [w.id, w.kind, w.since])).toEqual([
      ['ficha-de-la-nave', 'taller', null],
      ['tablero-de-la-bahia', 'lab', null],
    ]);
    for (const when of [BEFORE, '2027-06-01T00:00:00.000Z']) expect(workshopsRequired('html-css', when)).toEqual([]);
    expect(workshopsRequired('html-css')).toEqual([]);
    expect(certificationStatus(passedAt(BEFORE), html, '2027-06-02')).toMatchObject({ canClaim: true, workshops: { total: 0, pending: [] } });
  });

  it('con fecha (como quedan al promover): a quien aprobó antes no se le piden; a quien aprueba después, sí', () => {
    expect(workshopsRequired('html-css', BEFORE, dated)).toEqual([]);
    expect(workshopsRequired('html-css', DATED, dated).map((w) => w.id)).toEqual(['ficha-de-la-nave', 'tablero-de-la-bahia']);
    expect(workshopsRequired('html-css', undefined, dated)).toHaveLength(2);
  });
});

describe('los proyectos de React (#525), que llegan a una pista que ya certificaba sin ellos', () => {
  const react = { ...track('react', 1, 3), id: 'react' };
  const projects = WORKSHOP_LIST.filter((w) => w.trackId === 'react');
  const dated = WORKSHOP_LIST.map((w) => (w.trackId === 'react' ? { ...w, since: DATED } : w));
  const passedAt = (when: string): Progress => ({ ...withLevels(react), exams: { react: at(when) } });

  it('son un taller y un lab, sin fecha mientras están solo en dev: no se le piden a nadie', () => {
    expect(projects.map((w) => [w.id, w.kind, w.since])).toEqual([
      ['panel-de-la-tripulacion', 'taller', null],
      ['botiquin-de-a-bordo', 'lab', null],
    ]);
    expect(workshopsRequired('react', BEFORE)).toEqual([]);
    expect(certificationStatus(passedAt(BEFORE), react, '2027-06-02')).toMatchObject({ canClaim: true, workshops: { total: 0, pending: [] } });
  });

  it('con fecha: a quien aprobó antes no se le piden; a quien aprueba después, sí', () => {
    expect(workshopsRequired('react', BEFORE, dated)).toEqual([]);
    expect(workshopsRequired('react', DATED, dated).map((w) => w.id)).toEqual(['panel-de-la-tripulacion', 'botiquin-de-a-bordo']);
  });
});

describe('un mundo o un nivel que llegó después de la certificación (`since`, #254)', () => {
  const bash = BUNDLED_TRACKS.find((t) => t.id === 'bash')!;
  const added = bash.worlds.find((w) => w.id === 'texto-y-procesos')!;
  const before = bash.worlds.filter((w) => w !== added).flatMap((w) => w.levels);
  const all = bash.worlds.flatMap((w) => w.levels);
  const dated = { worlds: { ...WORLD_SINCE, 'bash/texto-y-procesos': DATED }, levels: LEVEL_SINCE };
  const progress = (when: string | null, levels = before): Progress => ({
    ...emptyProgress(),
    levels: Object.fromEntries(levels.map((l) => [`bash/${l.id}`, { stars: 3, completions: 1, firstAt: ISO, lastAt: ISO }])),
    exams: when ? { bash: at(when) } : {},
  });

  it('los mundos de los Loops 132 a 135, el de C del 195, el de IA del 287, el de C++ del 300, el de Git del 302, el de Java del 303, los de Kotlin del 340 y el 345, el de HTML y CSS del 348, el de Linux del 349, el de pandas del 350, el de PostgreSQL del 361 y el de Node.js del 363 llevan su `since`, sin fecha o con la medianoche UTC que les pone `fechar`, y cada uno existe', () => {
    expect(Object.keys(WORLD_SINCE)).toEqual([
      'bash/texto-y-procesos',
      'c/bits-enums-y-archivos',
      'cpp/plantillas-y-la-stl',
      'git/investigar-la-historia',
      'html-css/accesible-y-adaptable',
      'ia/buscar-en-tus-documentos',
      'java/lambdas-streams-y-optional',
      'javascript/colecciones-y-sintaxis-moderna',
      'kotlin/interfaces-sealed-y-object',
      'kotlin/mapas-conjuntos-y-alcance',
      'linux/discos-y-tareas',
      'nodejs/eventos-streams-y-senales',
      'pandas/remodelar',
      'postgresql/transacciones-y-concurrencia',
      'sql/consultas-de-verdad',
      'typescript/tipos-que-calculan',
    ]);
    for (const [key, since] of Object.entries(WORLD_SINCE)) if (since !== null) expect(since, key).toMatch(/^\d{4}-\d{2}-\d{2}T00:00:00\.000Z$/);
    for (const key of Object.keys(WORLD_SINCE)) {
      const [trackId, worldId] = key.split('/');
      expect(BUNDLED_TRACKS.find((t) => t.id === trackId)?.worlds.some((w) => w.id === worldId), key).toBe(true);
    }
    for (const key of Object.keys(LEVEL_SINCE)) {
      const [trackId, levelId] = key.split('/');
      expect(BUNDLED_TRACKS.find((t) => t.id === trackId)?.worlds.some((w) => w.levels.some((l) => l.id === levelId)), key).toBe(true);
    }
  });

  it('con fecha: a quien aprobó antes no se le piden sus niveles; a quien aprueba después, sí', () => {
    expect(levelsRequired(bash, BEFORE, dated)).toEqual(before);
    expect(levelsRequired(bash, DATED, dated)).toEqual(all);
    expect(levelsRequired(bash, undefined, dated)).toEqual(all);
    expect(worldsRequired(bash, BEFORE, dated).map((w) => w.id)).not.toContain('texto-y-procesos');
  });

  it('sin fecha todavía (`null`): no se piden a nadie; quien aprobó reclama con los de antes', () => {
    withoutDates(() => {
      for (const when of [BEFORE, '2027-06-01T00:00:00.000Z']) {
        expect(certificationStatus(progress(when), bash, '2027-06-02')).toMatchObject({ canClaim: true, levels: { done: before.length, total: before.length } });
      }
      expect(certificationStatus(progress(null), bash, '2026-12-25')).toMatchObject({ ready: true, levels: { total: before.length } });
    });
  });

  it('con un nivel pedido sin terminar no reclama: ve lo que falta en vez de un 409 del servidor', () => {
    const missing = withLevels(RUST, { ...emptyProgress(), exams: { rust: at(BEFORE) } });
    delete missing.levels['rust/m2-n1'];
    expect(certificationStatus(missing, RUST, '2026-12-25')).toMatchObject({ passed: true, canClaim: false, levels: { done: 5, total: 6 } });
    expect(certificationStatus(withLevels(RUST, missing), RUST, '2026-12-25').canClaim).toBe(true);
  });

  it('un nivel suelto con su fecha, igual que un mundo', () => {
    const since = { worlds: {}, levels: { 'rust/m1-n1': DATED } };
    const ids = (passedAt?: string) => levelsRequired(RUST, passedAt, since).map((l) => l.id);
    expect(ids(BEFORE)).not.toContain('m1-n1');
    expect(ids(BEFORE)).toHaveLength(5);
    expect(ids(DATED)).toContain('m1-n1');
    expect(ids()).toHaveLength(6);
    expect(levelsRequired(RUST, DATED, { worlds: {}, levels: { 'rust/m1-n1': null } })).toHaveLength(5);
  });

  it('lo que ya está publicado (publicado.json, master) se pide siempre: un mundo, un nivel o un taller nuevo trae su `since`', () => {
    const published = JSON.parse(readFileSync(join(process.cwd(), '..', 'backend', 'progress', 'tests', 'fixtures', 'publicado.json'), 'utf8')) as {
      tracks: Record<string, Record<string, string[]>>;
      workshops: string[];
    };
    const unmarked: string[] = [];
    for (const t of BUNDLED_TRACKS) {
      const was = published.tracks[t.id];
      if (!was) continue; // Una pista nueva: nadie aprobó todavía su examen.
      for (const w of t.worlds) {
        if (`${t.id}/${w.id}` in WORLD_SINCE) continue;
        for (const l of w.levels) if (!(was[w.id] ?? []).includes(l.id) && !(`${t.id}/${l.id}` in LEVEL_SINCE)) unmarked.push(`${t.id}/${w.id}/${l.id}`);
      }
    }
    for (const w of WORKSHOP_LIST) if (published.tracks[w.trackId] && !published.workshops.includes(w.id) && w.since === undefined) unmarked.push(`taller ${w.id}`);
    expect(unmarked, 'sin `since` (docs/CONTENIDO.md, «La forma de una pista»)').toEqual([]);
    // Y lo que sigue sin fecha no estaba publicado: si no, se dejaría de pedir algo que ya se pedía.
    for (const [key, since] of Object.entries(WORLD_SINCE)) {
      const [trackId, worldId] = key.split('/');
      if (since === null) expect(published.tracks[trackId]?.[worldId], key).toBeUndefined();
    }
    for (const [key, since] of Object.entries(LEVEL_SINCE)) {
      const [trackId, levelId] = key.split('/');
      if (since === null) expect(Object.values(published.tracks[trackId] ?? {}).flat(), key).not.toContain(levelId);
    }
    for (const w of WORKSHOP_LIST) if (w.since === null) expect(published.workshops, w.id).not.toContain(w.id);
  });
});

describe('el examen', () => {
  it('tiene 20 preguntas de todos los mundos, por turnos, y se aprueba con 18', () => {
    const items = examItems(RUST, () => 0.42);
    expect(items).toHaveLength(EXAM_SIZE);
    expect(new Set(items.map((i) => i.key)).size).toBe(EXAM_SIZE);
    const perWorld = [0, 1, 2].map((w) => items.filter((i) => i.levelId.startsWith(`m${w}-`)).length);
    expect(Math.max(...perWorld) - Math.min(...perWorld)).toBeLessThanOrEqual(1);
    expect(passMark(EXAM_SIZE)).toBe(EXAM_PASS);
    expect(passMark(10)).toBe(9);
  });

  it('una pista chica entra entera, y los textos de mecanografía no pasan de 5', () => {
    expect(examItems(track('chica', 1, 3))).toHaveLength(6);
    const mixed = track('mecanografia', 2, 10, (n) => (n % 2 === 0 ? typing(n) : choice(n)));
    const items = examItems(mixed);
    expect(items).toHaveLength(EXAM_SIZE);
    expect(items.filter((i) => i.exercise.kind === 'typing').length).toBeLessThanOrEqual(EXAM_MAX_TYPING);
  });

  it('al terminar, cada mundo con sus aciertos, del más flojo al mejor (#413)', () => {
    const worlds = examWorlds(RUST);
    expect(worlds).toEqual([0, 1, 2].map((w) => ({ title: `Mundo ${w}`, levelIds: [`m${w}-n0`, `m${w}-n1`] })));
    // Mundo 0: 2 de 3; mundo 1: 1 de 1; mundo 2: 0 de 2. Un mundo sin preguntas no sale (aquí no hay uno así).
    const items = ['m0-n0', 'm2-n1', 'm0-n1', 'm1-n0', 'm2-n0', 'm0-n0'].map((levelId) => ({ levelId }));
    const scores = examByWorld(worlds, items, new Set([0, 2, 3]));
    expect(scores).toEqual([
      { worldIndex: 2, title: 'Mundo 2', right: 0, total: 2 },
      { worldIndex: 0, title: 'Mundo 0', right: 2, total: 3 },
      { worldIndex: 1, title: 'Mundo 1', right: 1, total: 1 },
    ]);
    // El desglose suma el total del examen.
    expect(scores.reduce((n, s) => n + s.total, 0)).toBe(items.length);
    expect(scores.reduce((n, s) => n + s.right, 0)).toBe(3);
  });

  it('en el desglose, a igual proporción va primero el que más falló, y después el orden de la pista', () => {
    const worlds = examWorlds(track('cuatro', 4, 2));
    // Mundo 0: 1 de 2; mundo 1: 2 de 4 (misma proporción, más errores); mundo 2: sin preguntas; mundo 3: 1 de 2.
    const levels = ['m0-n0', 'm0-n1', 'm1-n0', 'm1-n0', 'm1-n1', 'm1-n1', 'm3-n0', 'm3-n1'];
    const scores = examByWorld(worlds, levels.map((levelId) => ({ levelId })), new Set([0, 2, 3, 6]));
    expect(scores.map((s) => [s.worldIndex, s.right, s.total])).toEqual([
      [1, 2, 4],
      [0, 1, 2],
      [3, 1, 2],
    ]);
  });

  it('aprobar da la XP de cada acierto y un premio la primera vez; lo que salió mal va al repaso', () => {
    const p = withLevels(RUST);
    const r = applyExam(p, 'rust', results(19), TRACKS, NOW);
    expect(r).toMatchObject({ passed: true, correct: 19, total: 20 });
    expect(r.xp).toBe(19 * PRACTICE_XP + EXAM_PASS_XP);
    expect(r.streakExtended).toBe(true);
    expect(r.progress.exams?.rust).toEqual({ best: 19, total: 20, lastDay: '2026-12-01', passedAt: NOW.toISOString() });
    expect(Object.keys(r.progress.review ?? {})).toEqual([results(19)[19].key]);
    // Rendirlo de nuevo no vuelve a dar el premio ni cambia cuándo se aprobó, y la mejor nota se queda.
    const again = applyExam(r.progress, 'rust', results(18), TRACKS, TOMORROW);
    expect(again.xp).toBe(18 * PRACTICE_XP);
    expect(again.progress.exams?.rust).toEqual({ best: 19, total: 20, lastDay: '2026-12-02', passedAt: NOW.toISOString() });
  });
});

describe('el certificado', () => {
  it('se reclama con el examen aprobado, una sola vez, y da el logro', () => {
    const noExam = applyCertificate(emptyProgress(), 'rust', 'Ada', TRACKS, NOW);
    expect(noExam.progress.certificates).toBeUndefined();
    const passed = applyExam(withLevels(RUST), 'rust', results(20), TRACKS, NOW).progress;
    const r = applyCertificate(passed, 'rust', 'Ada Lovelace', TRACKS, NOW);
    expect(r.progress.certificates?.rust).toEqual({ at: NOW.toISOString(), name: 'Ada Lovelace' });
    expect(r.newAchievements.map((a) => a.id)).toContain('certificado');
    expect(r.xp).toBe(0);
    const twice = applyCertificate(r.progress, 'rust', 'Otra', TRACKS, TOMORROW);
    expect(twice.progress.certificates?.rust.name).toBe('Ada Lovelace');
  });

  it('el nombre se limpia: sin control ni espacios de sobra, de 2 a 60 caracteres', () => {
    expect(cleanName('  Ada   Lovelace ')).toBe('Ada Lovelace');
    expect(cleanName('Ada\u0000\u0007')).toBe('Ada');
    expect(cleanName('A')).toBeNull();
    expect(cleanName('x'.repeat(61))).toBeNull();
    expect(cleanName('x'.repeat(60))).toHaveLength(60);
  });

  it('el largo se cuenta en caracteres, como el servidor (len de Python), no en unidades de UTF-16', () => {
    // «𠮷» (U+20BB7) o un emoji son un carácter y dos unidades: con `length`, uno solo pasaba como nombre de 2, el
    // servidor lo rechazaba y cada guardado del progreso fallaba desde entonces.
    expect(cleanName('𠮷')).toBeNull();
    expect(cleanName('🙂')).toBeNull();
    expect(cleanName('𠮷田')).toBe('𠮷田');
    expect(cleanName('🙂'.repeat(60))).toBe('🙂'.repeat(60));
    expect(cleanName('🙂'.repeat(61))).toBeNull();
  });

  it('sin sustitutos sueltos de UTF-16, que el servidor no puede guardar', () => {
    expect(cleanName('Ada\ud800 Lovelace')).toBe('Ada Lovelace');
    expect(cleanName('Ada\udfff')).toBe('Ada');
    expect(cleanName('\ud800\ud800')).toBeNull();
    // Un par completo sí es un carácter, y se queda.
    expect(cleanName('Ada 🙂')).toBe('Ada 🙂');
  });
});

describe('entre dispositivos y al leer un progreso guardado', () => {
  it('aprobado en la mañana en un dispositivo y reprobado en la tarde en otro sin conexión: al juntarlos sigue aprobado (#119)', () => {
    const start = withLevels(RUST);
    const phone = applyExam(start, 'rust', results(EXAM_PASS), TRACKS, new Date('2026-12-01T09:00:00')).progress;
    const computer = applyExam(start, 'rust', results(EXAM_PASS - 5), TRACKS, new Date('2026-12-01T18:00:00')).progress;
    for (const merged of [mergeProgress(phone, computer), mergeProgress(computer, phone)]) {
      expect(merged.exams?.rust?.passedAt).toBe(phone.exams?.rust?.passedAt);
      expect(merged.exams?.rust?.best).toBe(EXAM_PASS);
    }
  });

  it('los exámenes y certificados se juntan sin perder lo ganado en ninguno', () => {
    expect(
      mergeExams(
        { rust: { best: 15, total: 20, lastDay: '2026-12-03' }, go: { best: 9, total: 10, lastDay: '2026-11-01', passedAt: ISO } },
        { rust: { best: 18, total: 20, lastDay: '2026-12-01', passedAt: '2026-12-01T09:00:00.000Z' } },
      ),
    ).toEqual({
      rust: { best: 18, total: 20, lastDay: '2026-12-03', passedAt: '2026-12-01T09:00:00.000Z' },
      go: { best: 9, total: 10, lastDay: '2026-11-01', passedAt: ISO },
    });
    expect(mergeCertificates({ rust: { at: '2026-12-02T00:00:00.000Z', name: 'B' } }, { rust: { at: ISO, name: 'A' } })).toEqual({ rust: { at: ISO, name: 'A' } });
    const a = { ...emptyProgress(), workshops: { x: { steps: 1, at: ISO } } };
    const b = { ...emptyProgress(), certificates: { rust: { at: ISO, name: 'Ada' } }, exams: { rust: { best: 20, total: 20, lastDay: '2026-12-01', passedAt: ISO } } };
    const merged = mergeProgress(a, b);
    expect(merged.workshops).toEqual(a.workshops);
    expect(merged.certificates).toEqual(b.certificates);
    expect(merged.exams).toEqual(b.exams);
  });

  it('al leer un progreso, lo que no tiene la forma que pide el servidor se descarta entrada por entrada', () => {
    const raw = JSON.stringify({
      ...emptyProgress(),
      workshops: { bien: { steps: 2, at: ISO }, Mal: { steps: 1, at: ISO }, cero: { steps: 0, at: ISO }, fecha: { steps: 1, at: 'ayer' } },
      exams: { rust: { best: 18, total: 20, lastDay: '2026-12-01', passedAt: ISO }, go: { best: 30, total: 20, lastDay: '2026-12-01' } },
      certificates: { rust: { at: ISO, name: 'Ada' }, go: { at: ISO, name: ' Ada ' }, c: 'nada' },
    });
    const p = parseProgress(raw)!;
    expect(p.workshops).toEqual({ bien: { steps: 2, at: ISO } });
    expect(p.exams).toEqual({ rust: { best: 18, total: 20, lastDay: '2026-12-01', passedAt: ISO } });
    expect(p.certificates).toEqual({ rust: { at: ISO, name: 'Ada' } });
    expect(parseProgress(JSON.stringify({ ...emptyProgress(), workshops: [] }))!.workshops).toBeUndefined();
  });
});

describe('lo mismo que el servidor (progress/tests/fixtures/certificacion.json)', () => {
  const fixture = JSON.parse(readFileSync(join(process.cwd(), '..', 'backend', 'progress', 'tests', 'fixtures', 'certificacion.json'), 'utf8')) as {
    exam: { size: number; pass: number };
    name: { min: number; max: number };
    workshops: { id: string; track: string; steps: number; since?: string | null }[];
    worlds: Record<string, string | null>;
    levels: Record<string, string | null>;
  };

  it('el examen, el nombre y los talleres que pide cada pista', () => {
    expect(fixture.exam).toEqual({ size: EXAM_SIZE, pass: EXAM_PASS });
    expect(fixture.name).toEqual({ min: NAME_MIN, max: NAME_MAX });
    expect(fixture.workshops).toEqual(WORKSHOP_LIST.map((w) => ({ id: w.id, track: w.trackId, steps: w.steps, ...(w.since !== undefined ? { since: w.since } : {}) })));
  });

  it('desde cuándo pide la certificación cada mundo o nivel que llegó después', () => {
    expect(fixture.worlds).toEqual(WORLD_SINCE);
    expect(fixture.levels).toEqual(LEVEL_SINCE);
  });
});
