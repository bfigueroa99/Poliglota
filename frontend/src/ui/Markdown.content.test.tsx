// @vitest-environment jsdom
// El mini-markdown de `Inline` lee un `*` como cursiva y un `**` como negrita. Un `*` de código escrito sin comillas
// invertidas (una regex como a*b*, una cuenta como 7*7, un puntero como *s) abre o cierra una cursiva sin que
// nadie la pidiera, y el jugador ve «ab» o «77». Esta prueba pasa por el mismo componente cada texto que la app dibuja
// con `Inline` o con `Markdown`:
// - las semillas de las pistas;
// - los 18 tipos de puzzle: cómo se juega, enunciados, pistas, lo que se explica al resolver, las tablas de órdenes,
//   los comentarios del banco, lo que contesta la terminal de las Ramas a cada comando de la solución y lo que explica
//   cada comando de las Tuberías;
// - los talleres y labs: la intro, los pasos y sus pruebas;
// - el código del día.
// Lo que se arma con lo que escribe el jugador (el recorrido de un autómata, el error de una kata) queda fuera, y
// también los `check`, que son código. Falla si una cursiva o una negrita queda pegada a una letra, un número o un
// paréntesis (en español el énfasis va entre espacios o puntuación, y lo pegado es casi siempre código que se perdió),
// si empieza o termina con un espacio o si se traga una comilla invertida (abrió fuera de un código y cerró dentro).

import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { Exercise, Track } from '../core/types';
import { optionsLook } from '../exercises/views';
import { PUZZLE_KINDS } from '../puzzles';
import { AUTOMATAS } from '../puzzles/automatas/puzzles';
import { JS_RULES, PY_RULES } from '../puzzles/banco/analyzer';
import { KATAS } from '../puzzles/banco/katas';
import { COMPUERTAS } from '../puzzles/compuertas/puzzles';
import { COMMANDS as FABRICA_COMMANDS } from '../puzzles/fabrica/commands';
import { FABRICA } from '../puzzles/fabrica/puzzles';
import { COMMANDS as INVERNADERO_COMMANDS } from '../puzzles/invernadero/commands';
import { INVERNADERO } from '../puzzles/invernadero/puzzles';
import { LABERINTOS } from '../puzzles/laberinto/data';
import { MAQUETAR } from '../puzzles/maquetar/puzzles';
import { CASES } from '../puzzles/misterio/cases';
import { evaluate, ruleText } from '../puzzles/permisos/perms';
import { PERMISOS, play as playPermisos } from '../puzzles/permisos/puzzles';
import { play, PUZZLES as RAMAS } from '../puzzles/ramas/puzzles';
import { ELSEWHERE, run } from '../puzzles/ramas/repo';
import { REGEX_PUZZLES } from '../puzzles/regex/puzzles';
import { POLICIES } from '../puzzles/planificador/model';
import { evaluate as evaluatePlan, goalText as planGoalText, MAX_QUANTUM, PLANIFICADOR, policiesOf } from '../puzzles/planificador/puzzles';
import { asmErrorText, assemble, describeStep, initialState, OPS, runErrorText, step as stepMachine, type AsmErrorCode, type RunErrorCode } from '../puzzles/registros/machine';
import { REGISTROS } from '../puzzles/registros/puzzles';
import { SELECTORES } from '../puzzles/selectores/puzzles';
import { evaluate as evaluateNet, goalText, SUBREDES } from '../puzzles/subredes/puzzles';
import { TRANSMISIONES } from '../puzzles/transmisiones/days';
import { explain, explainCat } from '../puzzles/tuberias/explain';
import { PUZZLES as TUBERIAS } from '../puzzles/tuberias/puzzles';
import { allCommands } from '../puzzles/tuberias/tools';
import type { PuzzleKindId } from '../puzzles/types';
import { DAILY_CODE } from '../workshops/daily';
import { WORKSHOPS } from '../workshops';
import { Inline, parseBlocks } from './Markdown';

const SEEDS = resolve(__dirname, '../../../backend/content/seeds');
const order: string[] = JSON.parse(readFileSync(join(SEEDS, 'order.json'), 'utf8'));

type Texts = { where: string; text: string }[];

/** Junta los textos que pasan por `Inline`: el de `Markdown` se parte en bloques, y los de código no pasan. */
function collector(): { out: Texts; add: (where: string, text: string | undefined) => void } {
  const out: Texts = [];
  const add = (where: string, text: string | undefined) => {
    if (typeof text !== 'string') return;
    for (const b of parseBlocks(text)) {
      if (b.kind === 'code') continue;
      for (const t of b.kind === 'ul' ? b.items : [b.text]) out.push({ where, text: t });
    }
  };
  return { out, add };
}

/** Los textos de una pista que pasan por `Inline` (o por `Markdown`, que lo usa en cada bloque que no es código). */
function inlineTexts(track: Track): Texts {
  const { out, add } = collector();
  for (const w of track.worlds) {
    add(`${w.id}/description`, w.description);
    for (const l of w.levels) {
      add(`${l.id}/lesson`, l.lesson);
      l.demo?.steps.forEach((s, i) => add(`${l.id}/demo/${i}`, s.say));
      l.exercises.forEach((ex, i) => {
        const at = `${l.id}/${i}`;
        add(`${at}/prompt`, ex.prompt);
        add(`${at}/explain`, ex.explain);
        add(`${at}/hint`, ex.hint);
        if ('feedback' in ex && ex.feedback) for (const [k, v] of Object.entries(ex.feedback)) add(`${at}/feedback/${k}`, v);
        if ('lineFeedback' in ex && ex.lineFeedback) for (const [k, v] of Object.entries(ex.lineFeedback)) add(`${at}/lineFeedback/${k}`, v);
        if ('options' in ex) ex.options.forEach((o, j) => optionThroughInline(ex, j) && add(`${at}/options/${j}`, o));
        if ('pairs' in ex) ex.pairs.forEach(([a, b], j) => (add(`${at}/pairs/${j}`, a), add(`${at}/pairs/${j}`, b)));
      });
    }
  }
  return out;
}

/**
 * Si la opción j pasa por `Inline`, con la regla de `OptionText` (views.tsx): en prosa, o en código si trae comillas
 * invertidas sin estar entera entre ellas; las demás van resaltadas, sin mini-markdown. La correcta de un `choice`
 * pasa siempre, porque Player la repite con `Inline` al revelar la respuesta.
 */
function optionThroughInline(ex: Exercise, j: number): boolean {
  if (ex.kind !== 'choice' && ex.kind !== 'trap') return true;
  if (ex.kind === 'choice' && j === ex.answer) return true;
  const look = ex.kind === 'trap' ? 'code' : optionsLook(ex);
  const text = ex.options[j];
  return look === 'prose' || (!/^`([^`]+)`$/.test(text) && text.includes('`'));
}

const GLUED_BEFORE = /[\p{L}\p{N})\]]$/u;
const GLUED_AFTER = /^[\p{L}\p{N}([]/u;

/**
 * Las cursivas y negritas rotas que dibujó `Inline`, con su vecino: pegadas a una letra, un número o un paréntesis,
 * con un espacio en un borde o con una comilla invertida adentro.
 */
function brokenEmphasis(text: string): string[] {
  const root = document.createElement('div');
  root.innerHTML = renderToStaticMarkup(<Inline text={text} />);
  const found: string[] = [];
  for (const el of root.querySelectorAll('em, strong')) {
    const before = el.previousSibling?.textContent ?? '';
    const after = el.nextSibling?.textContent ?? '';
    const inner = el.textContent ?? '';
    const broken = GLUED_BEFORE.test(before) || GLUED_AFTER.test(after) || /^\s|\s$|`/.test(inner);
    if (broken) found.push(`${before.slice(-8)}[${el.textContent}]${after.slice(0, 8)}`);
  }
  return found;
}

/** La lista de errores de unos textos, con dónde está cada uno. */
const brokenIn = (texts: Texts) => texts.flatMap(({ where, text }) => brokenEmphasis(text).map((g) => `${where}: ${g}`));

describe('el mini-markdown no se come el código del contenido', () => {
  it('la regla ve los casos que se dibujaban mal y deja pasar el énfasis de verdad', () => {
    expect(brokenEmphasis('a*b*')).toHaveLength(1);
    expect(brokenEmphasis('regular (a*b*, par)')).toHaveLength(1);
    expect(brokenEmphasis('7*7 es 49 y 8*8 es 64')).toHaveLength(1);
    expect(brokenEmphasis('(E0596, *cannot borrow `*s` as mutable*)')).toHaveLength(1);
    expect(brokenEmphasis('`2 ** (3 ** 2)` = 2 ** 9 = 512 y `(2 ** 3) ** 2` = 64')).toHaveLength(1);
    expect(brokenEmphasis('p *= 2; q *= 3')).toHaveLength(1);
    expect(brokenEmphasis('x *y * z')).toHaveLength(1);
    expect(brokenEmphasis('f(*args, **kw)')).toHaveLength(1);
    expect(brokenEmphasis('¿Cuál **no** es regular? Un *autómata* (*pila*).')).toEqual([]);
    expect(brokenEmphasis('`a*b*` y `*p`')).toEqual([]);
  });

  for (const id of order) {
    it(id, () => {
      const track: Track = JSON.parse(readFileSync(join(SEEDS, `${id}.json`), 'utf8'));
      expect(brokenIn(inlineTexts(track))).toEqual([]);
    });
  }
});

/**
 * Los textos de cada tipo de puzzle que la app dibuja con `Inline` o `Markdown`, con el contenido entero (las Ramas, el
 * Banco, las Transmisiones y el Misterio SQL traen en el catálogo solo su lista). El cómo se juega va aparte.
 */
function puzzleTexts(kind: PuzzleKindId): Texts {
  const { out, add } = collector();
  switch (kind) {
    case 'laberinto':
      for (const p of LABERINTOS) add(`${p.id}/tip`, p.tip);
      break;
    case 'regex':
      for (const p of REGEX_PUZZLES) {
        add(`${p.id}/focus`, p.focus);
        [...p.rows, ...p.cols].flat().forEach((c) => add(`${p.id}/${c.pattern}`, c.explain));
      }
      break;
    case 'tuberias':
      add('cat', explainCat());
      {
        // Cada explicación una vez, con el primer puzzle que la trae: la misma variante se repite en muchos.
        const seen = new Set<string>();
        for (const p of TUBERIAS) {
          add(`${p.id}/story`, p.story);
          for (const c of [...p.tools.flatMap(allCommands), ...p.solution]) {
            const text = explain(c);
            if (!seen.has(text)) (seen.add(text), add(`${p.id}/${c.name}`, text));
          }
        }
      }
      break;
    case 'ramas':
      // Lo que contesta la terminal a un comando que no se puede: los fijos de `run`, uno por cada camino.
      for (const line of ['', 'commit', 'merge', 'git', 'git foo', 'git commit -m "sin cerrar', ...Object.keys(ELSEWHERE).map((c) => `git ${c}`)])
        add(`terminal/${line}`, run(play([]), line).text);
      for (const p of RAMAS) {
        add(`${p.id}/story`, p.story);
        add(`${p.id}/hint`, p.hint);
        add(`${p.id}/lesson`, p.lesson);
        // Lo que la terminal contesta a cada comando de la solución.
        let repo = play(p.setup);
        for (const line of p.solution) {
          const r = run(repo, line);
          add(`${p.id}/${line}`, r.text);
          if (r.ok) repo = r.repo;
        }
      }
      break;
    case 'fantasma':
      // El texto que se escribe se dibuja tal cual, letra por letra: solo pasa el cómo se juega.
      break;
    case 'invernadero':
      for (const p of INVERNADERO) add(`${p.id}/tip`, p.tip);
      for (const c of INVERNADERO_COMMANDS) add(`órdenes/${c.name}`, c.does);
      break;
    case 'fabrica':
      for (const p of FABRICA) add(`${p.id}/tip`, p.tip);
      for (const c of FABRICA_COMMANDS) add(`órdenes/${c.name}`, c.does);
      break;
    case 'banco':
      for (const k of KATAS) {
        add(`${k.id}/story`, k.story);
        k.constraints.forEach((c, i) => add(`${k.id}/constraints/${i}`, c));
        add(`${k.id}/hint`, k.hint);
        for (const s of k.solutions) add(`${k.id}/${s.label}`, s.idea);
      }
      for (const r of [...JS_RULES, ...PY_RULES]) add(`comentarios/${r.id}`, r.text);
      break;
    case 'transmisiones':
      for (const p of TRANSMISIONES) {
        add(`${p.id}/part1`, p.part1);
        add(`${p.id}/part2`, p.part2);
      }
      break;
    case 'misterio':
      for (const p of CASES) {
        add(`${p.id}/story`, p.story);
        for (const t of p.tables) add(`${p.id}/${t.name}`, t.about);
        add(`${p.id}/epilogue`, p.epilogue);
      }
      break;
    case 'automatas':
      for (const p of AUTOMATAS) {
        add(`${p.id}/statement`, p.statement);
        add(`${p.id}/explain`, p.explain);
      }
      break;
    case 'compuertas':
      for (const p of COMPUERTAS) {
        add(`${p.id}/statement`, p.statement);
        add(`${p.id}/explain`, p.explain);
      }
      break;
    case 'maquetar':
      for (const p of MAQUETAR) {
        add(`${p.id}/statement`, p.statement);
        add(`${p.id}/explain`, p.explain);
      }
      break;
    case 'permisos':
      for (const p of PERMISOS) {
        add(`${p.id}/story`, p.story);
        add(`${p.id}/hint`, p.hint);
        add(`${p.id}/lesson`, p.lesson);
        // Las reglas y su porqué, al comienzo y con la solución puesta.
        for (const w of [p.world, playPermisos(p.solution, p.world)]) {
          for (const r of evaluate(w, p.rules)) {
            add(`${p.id}/regla`, ruleText(r.rule, w));
            add(`${p.id}/porqué`, r.why);
          }
        }
      }
      break;
    case 'selectores':
      for (const p of SELECTORES) {
        add(`${p.id}/statement`, p.statement);
        // Como lo dibuja la pantalla: con «No debe tomar» delante.
        add(`${p.id}/avoid`, `**No debe tomar:** ${p.avoid}`);
        add(`${p.id}/explain`, p.explain);
      }
      break;
    case 'subredes':
      for (const p of SUBREDES) {
        add(`${p.id}/story`, p.story);
        add(`${p.id}/hint`, p.hint);
        add(`${p.id}/explain`, p.explain);
        for (const [k, g] of p.goals.entries()) add(`${p.id}/goal${k}`, goalText(g));
        // Lo que dice Probar con la solución, sin nada y con cada campo de la solución vacío: metas y problemas.
        const keys = Object.keys(p.solution);
        const tries = [p.solution, {}, ...keys.map((key) => ({ ...p.solution, [key]: '' }))];
        for (const [t, values] of tries.entries()) {
          const e = evaluateNet(p, values);
          for (const [k, r] of e.results.entries()) add(`${p.id}/try${t}/why${k}`, r.why);
          for (const [k, pr] of e.problems.entries()) add(`${p.id}/try${t}/problem${k}`, pr.text);
        }
      }
      break;
    case 'planificador':
      for (const p of PLANIFICADOR) {
        add(`${p.id}/story`, p.story);
        add(`${p.id}/hint`, p.hint);
        add(`${p.id}/explain`, p.explain);
        for (const [k, g] of p.goals.entries()) add(`${p.id}/goal${k}`, planGoalText(g));
        // Lo que dice Probar con la solución y con cada política y quantum (o con la solución al revés): el porqué de cada meta.
        const tries: Record<string, string>[] =
          p.mode === 'policy'
            ? policiesOf(p).flatMap((policy): Record<string, string>[] => (policy === 'rr' ? Array.from({ length: MAX_QUANTUM }, (_, q) => ({ policy, quantum: String(q + 1) })) : [{ policy }]))
            : [p.solution, Object.fromEntries(Object.entries(p.solution).map(([k, v]) => [k, v.split(' ').reverse().join(' ')]))];
        for (const [t, values] of tries.entries()) for (const [k, r] of (evaluatePlan(p, values).results ?? []).entries()) add(`${p.id}/try${t}/why${k}`, r.why);
      }
      expect(POLICIES).toHaveLength(6);
      break;
    case 'registros': {
      for (const p of REGISTROS) {
        add(`${p.id}/story`, p.story);
        add(`${p.id}/hint`, p.hint);
        add(`${p.id}/explain`, p.explain);
        // Lo que dice «Un paso» en cada instrucción de la referencia, con la entrada de ejemplo.
        const a = assemble(p.solution);
        if ('error' in a) throw new Error(p.id);
        let s = initialState();
        for (let k = 0; !s.done && k < 500; k++) {
          add(`${p.id}/paso${k}`, describeStep(a.program, p.example, s));
          const r = stepMachine(a.program, p.example, s);
          if ('error' in r) throw new Error(p.id);
          s = r.state;
        }
      }
      // Cada problema al leer y al correr, con lo escrito hecho de asteriscos y guiones bajos, que el mini-markdown podría leer como énfasis.
      const asmCodes: AsmErrorCode[] = ['largo-texto', 'lineas', 'vacio', 'instruccion', 'operandos', 'registro', 'numero', 'rango', 'memoria', 'etiqueta', 'etiqueta-repetida', 'etiqueta-desconocida'];
      for (const code of asmCodes) add(`asm/${code}`, asmErrorText({ code, line: 3, token: code === 'operandos' ? OPS[0] : '*_a_*' }));
      add('asm/comilla', asmErrorText({ code: 'registro', line: 1, token: '`*x*`' }));
      for (const op of OPS) add(`asm/operandos/${op}`, asmErrorText({ code: 'operandos', line: 1, token: op }));
      const runCodes: RunErrorCode[] = ['pasos', 'salida', 'direccion', 'alineada'];
      for (const code of runCodes) add(`run/${code}`, runErrorText({ code, line: 2, address: 6 }));
      break;
    }
  }
  return out;
}

describe('el mini-markdown no se come el código de los puzzles, los talleres ni el código del día', () => {
  it('recorre los 18 tipos de puzzle y no deja ninguno vacío (salvo el fantasma, que solo trae cómo se juega)', () => {
    expect(PUZZLE_KINDS).toHaveLength(18);
    for (const kind of PUZZLE_KINDS) if (kind.id !== 'fantasma') expect(puzzleTexts(kind.id).length, kind.id).toBeGreaterThan(0);
  });

  for (const kind of PUZZLE_KINDS) {
    it(`puzzles: ${kind.id}`, () => {
      const { out, add } = collector();
      add('howTo', kind.howTo);
      expect(brokenIn([...out, ...puzzleTexts(kind.id)])).toEqual([]);
    });
  }

  for (const w of WORKSHOPS) {
    it(`${w.kind}: ${w.id}`, () => {
      const { out, add } = collector();
      add('intro', w.intro);
      w.steps.forEach((s, i) => {
        add(`paso ${i + 1}/instructions`, s.instructions);
        s.tests.forEach((t, j) => (add(`paso ${i + 1}/tests/${j}/text`, t.text), add(`paso ${i + 1}/tests/${j}/hint`, t.hint)));
      });
      expect(brokenIn(out)).toEqual([]);
    });
  }

  it('el código del día', () => {
    const { out, add } = collector();
    for (const c of DAILY_CODE) add(`${c.id}/prompt`, c.prompt);
    expect(out.length).toBeGreaterThan(0);
    expect(brokenIn(out)).toEqual([]);
  });
});


/**
 * El nombre que oye un lector de pantalla: el texto dibujado, con los espacios juntados en uno (así arma el nombre
 * accesible de un botón el navegador). «hola mundo» y «hola    mundo» se ven distintas y suenan igual.
 */
function spokenName(text: string): string {
  const root = document.createElement('div');
  root.innerHTML = renderToStaticMarkup(<Inline text={text} />);
  return (root.textContent ?? '').replace(/\s+/g, ' ').trim();
}

describe('dos opciones de un ejercicio no suenan igual', () => {
  it('la regla junta los espacios como el lector', () => {
    expect(spokenName('hola    mundo')).toBe(spokenName('hola mundo'));
    expect(spokenName('hola    mundo, con los cuatro espacios')).not.toBe(spokenName('hola mundo'));
  });

  for (const id of order) {
    it(id, () => {
      const track: Track = JSON.parse(readFileSync(join(SEEDS, `${id}.json`), 'utf8'));
      const same: string[] = [];
      for (const w of track.worlds)
        for (const l of w.levels)
          l.exercises.forEach((ex, i) => {
            if (!('options' in ex)) return;
            const names = ex.options.map(spokenName);
            if (new Set(names).size < names.length) same.push(`${l.id}/${i}: ${ex.options.map((o) => JSON.stringify(o)).join(' · ')}`);
          });
      expect(same).toEqual([]);
    });
  }
});
