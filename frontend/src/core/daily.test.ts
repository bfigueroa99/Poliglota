import { describe, expect, it } from 'vitest';
import {
  DAILY_CODE_LINE,
  dailyChallenge,
  CODE_ARCHIVE_DAYS,
  codeArchiveDays,
  dailyCodeIndex,
  isCodeDaySolved,
  dailyShareText,
  dailyTrackId,
  dailyTrackIds,
  gradeDaily,
  isDailyCodeDone,
  isDailyDone,
  withCodeLine,
  type DailyChallenge,
} from './daily';
import { addDays, applyLegendary, applyOutcome, applyPlacement, emptyProgress, type Progress } from './game';
import { DAILY_CODE } from '../workshops/daily';
import type { Exercise, Track, TypingExercise, VimExercise } from './types';

// Pistas de juguete: tres mundos de dos niveles. El id de cada nivel dice su mundo (`vim-m2-n1`, mundo 2).
const vimEx = (id: string, par = 5): VimExercise => ({ kind: 'vim', prompt: id, explain: '.', start: `texto ${id}`, target: 'x', par, solution: 'x' });
const typingEx = (id: string): TypingExercise => ({ kind: 'typing', prompt: id, explain: '.', text: `texto ${id}`, targetWpm: 20 });
const choice = (id: string): Exercise => ({ kind: 'choice', prompt: id, explain: '.', options: ['a', 'b'], answer: 0 });
const input = (id: string): Exercise => ({ kind: 'input', prompt: id, explain: '.', answers: ['a'] });

const NAMES: Record<string, string> = { vim: 'Vim', mecanografia: 'Mecanografía', rust: 'Rust', python: 'Python', go: 'Go' };

function trackOf(id: string, make: (where: string) => Exercise[]): Track {
  return {
    id,
    name: NAMES[id],
    glyph: 'X',
    color: '#000000',
    tagline: '',
    syntax: id === 'rust' ? 'rust' : 'plain',
    worlds: [1, 2, 3].map((w) => ({
      id: `${id}-m${w}`,
      title: `M${w}`,
      description: '',
      levels: [1, 2].map((n) => ({ id: `${id}-m${w}-n${n}`, title: '', lesson: '', exercises: make(`${id} ${w}.${n}`) })),
    })),
  };
}

const vim = trackOf('vim', (at) => [vimEx(`${at}.1`), vimEx(`${at}.2`), vimEx(`${at}.3`), choice(`${at}.4`)]);
const typing = trackOf('mecanografia', (at) => [typingEx(`${at}.1`), typingEx(`${at}.2`), choice(`${at}.3`)]);
const rust = trackOf('rust', (at) => [choice(`${at}.1`), input(`${at}.2`)]);
const python = trackOf('python', (at) => [choice(`${at}.1`), input(`${at}.2`)]);
// Go trae retos de Vim y de mecanografía para comprobar que la parte de la pista nunca los elige.
const go = trackOf('go', (at) => [choice(`${at}.1`), vimEx(`${at}.2`), typingEx(`${at}.3`)]);
const TRACKS = [vim, typing, rust, python, go];
const IDS = TRACKS.map((t) => t.id);

const worldOf = (levelId: string) => Number(/-m(\d)-/.exec(levelId)![1]);
const days = (from: string, n: number) => Array.from({ length: n }, (_, i) => addDays(from, i));
const at = (d: string) => new Date(`${d}T12:00:00`);

/** Termina, el día `day`, todos los niveles de los primeros `worlds` mundos de la pista: abre el siguiente. */
function finishWorlds(p: Progress, track: Track, worlds: number, day: string): Progress {
  for (const w of track.worlds.slice(0, worlds)) {
    for (const l of w.levels) {
      p = applyOutcome(p, { trackId: track.id, levelId: l.id, boss: false, exercises: 3, mistakes: 0, overPar: 0, underPar: 0, maxCombo: 3 }, TRACKS, at(day)).progress;
    }
  }
  return p;
}

describe('reto del día: qué toca', () => {
  it('la pista del día se turna entre las que no son Vim ni mecanografía: nunca dos días seguidos', () => {
    const three = days('2026-11-28', 3).map((d) => dailyTrackId(d, IDS));
    expect(new Set(three)).toEqual(new Set(['rust', 'python', 'go']));
    for (const d of days('2026-12-20', 30)) expect(dailyTrackId(d, IDS)).not.toBe(dailyTrackId(addDays(d, 1), IDS));
    expect(dailyTrackId('2026-11-30', ['vim', 'mecanografia'])).toBeNull();
    expect(dailyTrackIds('2026-11-30', IDS)).toEqual(['vim', 'mecanografia', dailyTrackId('2026-11-30', IDS)]);
  });

  it('a quien empieza le toca el primer mundo de cada parte', () => {
    for (const d of days('2026-11-01', 30)) {
      const c = dailyChallenge(emptyProgress(), d, IDS, TRACKS);
      expect(c.day).toBe(d);
      expect(c.vim).toMatchObject({ trackId: 'vim', trackName: 'Vim', exercise: { kind: 'vim' } });
      expect(c.typing).toMatchObject({ trackId: 'mecanografia', exercise: { kind: 'typing' } });
      expect(c.track).toMatchObject({ trackId: dailyTrackId(d, IDS), trackName: NAMES[dailyTrackId(d, IDS)!] });
      expect([c.vim!.levelId, c.typing!.levelId, c.track!.levelId].map(worldOf)).toEqual([1, 1, 1]);
    }
  });

  it('cada parte trae su clave del repaso, su nivel y el resaltado de su pista', () => {
    const rustDay = days('2026-11-28', 3).find((d) => dailyTrackId(d, IDS) === 'rust')!;
    const c = dailyChallenge(emptyProgress(), rustDay, IDS, TRACKS);
    expect(c.track!.trackId).toBe('rust');
    expect(c.track!.syntax).toBe('rust');
    expect(c.track!.key).toMatch(new RegExp(`^rust/${c.track!.levelId}/[0-9a-f]{8}$`));
  });

  it('sale de los dos mundos más avanzados que se abrieron antes de hoy', () => {
    const p = finishWorlds(emptyProgress(), vim, 2, '2026-11-20'); // abre el mundo 3
    const worlds = days('2026-11-21', 60).map((d) => worldOf(dailyChallenge(p, d, IDS, TRACKS).vim!.levelId));
    expect(new Set(worlds)).toEqual(new Set([2, 3]));
    // Las demás partes van por su cuenta: en mecanografía sigue en el primer mundo.
    expect(worldOf(dailyChallenge(p, '2026-11-21', IDS, TRACKS).typing!.levelId)).toBe(1);
  });

  it('lo jugado hoy no cambia el reto de hoy; mañana, sí', () => {
    const before = finishWorlds(emptyProgress(), vim, 1, '2026-11-29');
    const after = finishWorlds(before, vim, 2, '2026-11-30');
    expect(dailyChallenge(after, '2026-11-30', IDS, TRACKS)).toEqual(dailyChallenge(before, '2026-11-30', IDS, TRACKS));
    const tomorrow = days('2026-12-01', 40).map((d) => worldOf(dailyChallenge(after, d, IDS, TRACKS).vim!.levelId));
    expect(new Set(tomorrow)).toEqual(new Set([2, 3]));
  });

  it('jugar hoy un nivel saltado ayer con la prueba no cambia el reto de hoy', () => {
    const vimBoss = vim.worlds[1].levels[1];
    for (const day of days('2026-11-30', 20)) {
      const yesterday = addDays(day, -1);
      // Ayer pasó la prueba de los dos primeros mundos: abrió el tercero.
      const before = applyPlacement(emptyProgress(), vim, 1, 0, [], TRACKS, at(yesterday)).progress;
      // Hoy juega de verdad el último nivel saltado, el que abre el tercer mundo.
      const after = applyOutcome(before, { trackId: 'vim', levelId: vimBoss.id, boss: false, exercises: 3, mistakes: 0, overPar: 0, underPar: 0, maxCombo: 3 }, TRACKS, at(day)).progress;
      expect(after.levels[`vim/${vimBoss.id}`].skipped).toBeUndefined();
      expect(dailyChallenge(after, day, IDS, TRACKS), day).toEqual(dailyChallenge(before, day, IDS, TRACKS));
    }
  });

  it('la ronda de hoy que abre el mundo siguiente no cambia el reto de hoy; mañana, sí', () => {
    const [n1, n2] = vim.worlds[0].levels;
    const round = (levelId: string, mistakes: number, missed: string[] = []) => ({ trackId: 'vim', levelId, boss: false, exercises: 3, mistakes, overPar: 0, underPar: 0, maxCombo: 3, missed });
    let changedTomorrow = false;
    for (const day of days('2026-11-30', 20)) {
      const yesterday = addDays(day, -1);
      // Ayer: el primer nivel limpio (dominio 2) y el último del mundo 1 sin errores pero pidiendo ayuda (3 estrellas,
      // dominio 1): el mundo 2 sigue cerrado.
      let before = applyOutcome(emptyProgress(), round(n1.id, 0), TRACKS, at(yesterday)).progress;
      before = applyOutcome(before, round(n2.id, 0, [`vim/${n2.id}/ayuda`]), TRACKS, at(yesterday)).progress;
      expect(before.levels[`vim/${n2.id}`]).toMatchObject({ stars: 3, mastery: 1 });
      // Hoy, otra ronda del último nivel le sube el dominio a 2 y abre el mundo 2.
      const after = applyOutcome(before, round(n2.id, 1), TRACKS, at(day)).progress;
      expect(after.levels[`vim/${n2.id}`].mastery).toBe(2);
      expect(dailyChallenge(after, day, IDS, TRACKS), day).toEqual(dailyChallenge(before, day, IDS, TRACKS));
      // Lo mismo con el modo legendario, que lleva el dominio al máximo de una vez.
      const legend = applyLegendary(before, round(n2.id, 0), TRACKS, at(day));
      expect(legend.passed).toBe(true);
      expect(dailyChallenge(legend.progress, day, IDS, TRACKS), day).toEqual(dailyChallenge(before, day, IDS, TRACKS));
      const tomorrow = addDays(day, 1);
      if (worldOf(dailyChallenge(after, tomorrow, IDS, TRACKS).vim!.levelId) === 2) changedTomorrow = true;
    }
    expect(changedTomorrow).toBe(true);
  });

  it('jugar hoy niveles saltados ayer no mueve el reto que ya estaba abierto', () => {
    const before = applyPlacement(emptyProgress(), vim, 1, 0, [], TRACKS, at('2026-11-29')).progress;
    const after = finishWorlds(before, vim, 2, '2026-11-30');
    expect(dailyChallenge(after, '2026-11-30', IDS, TRACKS)).toEqual(dailyChallenge(before, '2026-11-30', IDS, TRACKS));
    expect(after.levels['vim/vim-m2-n2'].skipped).toBeUndefined();
  });

  it('es el mismo para quienes van en el mismo punto, y cambia con los días', () => {
    const other = { ...emptyProgress(), xp: 999, dailyGoal: 120, lastTrack: 'go' };
    expect(dailyChallenge(other, '2026-11-30', IDS, TRACKS)).toEqual(dailyChallenge(emptyProgress(), '2026-11-30', IDS, TRACKS));
    const keys = new Set(days('2026-11-01', 30).map((d) => dailyChallenge(emptyProgress(), d, IDS, TRACKS).vim!.key));
    expect(keys.size).toBeGreaterThan(3);
  });

  it('el ejercicio de la pista nunca es un reto de Vim ni un texto de mecanografía', () => {
    const goDays = days('2026-11-01', 60).filter((d) => dailyTrackId(d, IDS) === 'go');
    expect(goDays.length).toBeGreaterThan(10);
    for (const d of goDays) expect(dailyChallenge(emptyProgress(), d, IDS, TRACKS).track!.exercise.kind).toBe('choice');
  });

  it('si una pista no está cargada, su parte queda vacía', () => {
    const c = dailyChallenge(emptyProgress(), '2026-11-30', IDS, [vim]);
    expect(c.vim).not.toBeNull();
    expect(c.typing).toBeNull();
    expect(c.track).toBeNull();
  });

  it('sabe si hoy ya se hizo', () => {
    expect(isDailyDone(emptyProgress(), '2026-11-30')).toBe(false);
    expect(isDailyDone({ ...emptyProgress(), challengeDay: '2026-11-29' }, '2026-11-30')).toBe(false);
    expect(isDailyDone({ ...emptyProgress(), challengeDay: '2026-11-30' }, '2026-11-30')).toBe(true);
  });
});

describe('reto del día: calificar y compartir', () => {
  const challenge: DailyChallenge = {
    day: '2026-11-30',
    vim: { key: 'vim/v/00000001', trackId: 'vim', trackName: 'Vim', levelId: 'v', syntax: 'vim', exercise: vimEx('v', 9) },
    typing: {
      key: 'mecanografia/m/00000002',
      trackId: 'mecanografia',
      trackName: 'Mecanografía',
      levelId: 'm',
      syntax: 'plain',
      exercise: { ...typingEx('m'), targetWpm: 30, minAccuracy: 0.95 },
    },
    track: { key: 'rust/r/00000003', trackId: 'rust', trackName: 'Rust', levelId: 'r', syntax: 'rust', exercise: choice('r') },
  };

  it('bien es: Vim dentro del par, mecanografía en la meta y la pista al primer intento', () => {
    expect(gradeDaily(challenge, { vimKeys: 7, typing: { wpm: 41, accuracy: 0.98 }, trackCorrect: true })).toEqual([
      { key: 'vim/v/00000001', trackId: 'vim', ok: true, underPar: true },
      { key: 'mecanografia/m/00000002', trackId: 'mecanografia', ok: true, underPar: true },
      { key: 'rust/r/00000003', trackId: 'rust', ok: true, underPar: false },
    ]);
    expect(gradeDaily(challenge, { vimKeys: 9, typing: { wpm: 31, accuracy: 0.96 }, trackCorrect: false }).map((r) => [r.ok, r.underPar])).toEqual([
      [true, false],
      [true, false],
      [false, false],
    ]);
    // Sobre el par, sin resolver o bajo la meta: sale mal.
    expect(gradeDaily(challenge, { vimKeys: 10, typing: { wpm: 29, accuracy: 1 } }).map((r) => r.ok)).toEqual([false, false]);
    expect(gradeDaily(challenge, { vimKeys: null }).map((r) => r.ok)).toEqual([false]);
  });

  it('pedir ayuda en Vim o en mecanografía es no salir bien: vuelve al repaso, como en un nivel y como la pista', () => {
    // El botón de ayuda dice «este ejercicio volverá en el repaso»; la parte de la pista ya llegaba aquí sin «a la primera».
    expect(gradeDaily(challenge, { vimKeys: 7, vimHelp: true, typing: { wpm: 41, accuracy: 0.98 }, typingHelp: true })).toEqual([
      { key: 'vim/v/00000001', trackId: 'vim', ok: false, underPar: true },
      { key: 'mecanografia/m/00000002', trackId: 'mecanografia', ok: false, underPar: true },
    ]);
    // Sin ayuda en una parte, la otra no la arrastra.
    expect(gradeDaily(challenge, { vimKeys: 9, vimHelp: false, typing: { wpm: 31, accuracy: 0.96 }, typingHelp: true }).map((r) => r.ok)).toEqual([true, false]);
  });

  it('el texto para compartir dice qué parte fue con ayuda', () => {
    expect(dailyShareText(challenge, { vimKeys: 7, vimHelp: true, typing: { wpm: 41.4, accuracy: 0.981 }, typingHelp: true, trackCorrect: true })).toBe(
      'Reto del día 30/11 · Vim: 7 teclas (par 9) con ayuda · Mecanografía: 41 PPM, 98 % con ayuda · Rust ✓',
    );
  });

  it('una parte sin resultado no cuenta', () => {
    expect(gradeDaily(challenge, { trackCorrect: true }).map((r) => r.trackId)).toEqual(['rust']);
    expect(gradeDaily({ ...challenge, vim: null }, { vimKeys: 3, trackCorrect: true }).map((r) => r.trackId)).toEqual(['rust']);
  });

  it('arma el texto para compartir', () => {
    expect(dailyShareText(challenge, { vimKeys: 7, typing: { wpm: 41.4, accuracy: 0.981 }, trackCorrect: true })).toBe(
      'Reto del día 30/11 · Vim: 7 teclas (par 9) · Mecanografía: 41 PPM, 98 % · Rust ✓',
    );
    expect(dailyShareText(challenge, { vimKeys: null, typing: { wpm: 12.6, accuracy: 0.9 }, trackCorrect: false })).toBe(
      'Reto del día 30/11 · Vim ✗ (par 9) · Mecanografía: 13 PPM, 90 % · Rust ✗',
    );
    expect(dailyShareText({ ...challenge, vim: { ...challenge.vim!, exercise: vimEx('v', 3) } }, { vimKeys: 1 })).toBe(
      'Reto del día 30/11 · Vim: 1 tecla (par 3)',
    );
  });
});

describe('reto del día y misiones', () => {
  it('cuenta para las misiones del día: aciertos, tiempo y la mejor seguidilla', async () => {
    const { applyDaily } = await import('./game');
    const now = new Date(2026, 10, 30, 12);
    const parts = [
      { key: 'vim/modos/aaaaaaaa', trackId: 'vim', ok: true, underPar: false },
      { key: 'mecanografia/fila-base/bbbbbbbb', trackId: 'mecanografia', ok: true, underPar: false },
      { key: 'sql/consultas/cccccccc', trackId: 'sql', ok: false, underPar: false },
    ];
    const r = applyDaily(emptyProgress(), parts, [], now, { combo: 2, seconds: 95 });
    const counts = r.progress.quests?.counts ?? {};
    expect(counts.right).toBe(2);
    expect(counts.time).toBe(95);
    expect(counts.combo).toBe(2);
    expect(counts.xp).toBe(20);
  });
});

describe('reto del día: el reto de código', () => {
  it('sale de la fecha, no del progreso: es el mismo para todos y en dos dispositivos', () => {
    // Nada del progreso entra en la elección: solo el día y el tamaño del banco.
    expect(dailyCodeIndex('2026-12-23', 31)).toBe(dailyCodeIndex('2026-12-23', 31));
    expect(dailyCodeIndex('1970-01-01', 31)).toBe(0);
    expect(dailyCodeIndex('1970-01-02', 31)).toBe(1);
    expect(dailyCodeIndex('1969-12-31', 31)).toBe(30);
    expect(dailyCodeIndex('2026-12-23', 0)).toBe(-1);
  });

  it('recorre el banco entero antes de repetir uno, y nunca repite dos días seguidos', () => {
    let day = '2026-12-23';
    const seen: number[] = [];
    for (let i = 0; i < 31; i++) {
      seen.push(dailyCodeIndex(day, 31));
      day = addDays(day, 1);
    }
    expect(new Set(seen).size).toBe(31);
    expect(dailyCodeIndex(day, 31)).toBe(seen[0]);
  });

  it('sabe si hoy ya se resolvió', () => {
    expect(isDailyCodeDone(emptyProgress(), '2026-11-30')).toBe(false);
    expect(isDailyCodeDone({ ...emptyProgress(), codeDay: '2026-11-29' }, '2026-11-30')).toBe(false);
    expect(isDailyCodeDone({ ...emptyProgress(), codeDay: '2026-11-30' }, '2026-11-30')).toBe(true);
  });

  // Fija qué tocó. Si falla porque el banco creció, no basta con cambiar los ids: el reto de cada día pasado sería
  // otro, y quien ya resolvió uno lo vería marcado. Hay que decidir qué hacer con eso.
  it('«Días anteriores» son los 30 días antes de hoy, con el reto que tocó cada uno', () => {
    const days = codeArchiveDays('2026-12-23');
    expect(days).toHaveLength(CODE_ARCHIVE_DAYS);
    expect([days[0], days[29]]).toEqual(['2026-12-22', '2026-11-23']);
    const id = (day: string) => DAILY_CODE[dailyCodeIndex(day, DAILY_CODE.length)].id;
    expect(['2026-12-22', '2026-12-01', '2026-11-23'].map(id)).toEqual(['reloj', 'factorial', 'promedio-entero']);
    expect(new Set(days.map(id)).size).toBe(30);
  });

  it('un día está resuelto si se hizo entonces o después', () => {
    const p = { ...emptyProgress(), codeDay: '2026-12-22', codeDays: ['2026-12-10'] };
    expect(['2026-12-22', '2026-12-10', '2026-12-11'].map((d) => isCodeDaySolved(p, d))).toEqual([true, true, false]);
  });

  it('suma «Código ✓» al texto para compartir, una sola vez', () => {
    const c: DailyChallenge = { day: '2026-11-30', vim: null, typing: null, track: null };
    expect(DAILY_CODE_LINE).toBe('Código ✓');
    expect(dailyShareText(c, { code: true })).toBe('Reto del día 30/11 · Código ✓');
    expect(withCodeLine('Reto del día 30/11 · Rust ✓')).toBe('Reto del día 30/11 · Rust ✓ · Código ✓');
    expect(withCodeLine(withCodeLine('Reto del día 30/11 · Rust ✓'))).toBe('Reto del día 30/11 · Rust ✓ · Código ✓');
  });
});
