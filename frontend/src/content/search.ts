// El buscador de lecciones: encuentra los niveles cuya lección nombra lo que se busca, en todas las pistas.
//
// El índice se arma al compilar (el plugin `virtual:poliglota-search` de vite.config.ts) con `buildSearchIndex`, y la
// app lo baja recién al abrir el buscador: con más de 500 lecciones, cargar todas las pistas para buscar sería bajar
// el contenido entero. Es un índice invertido: cada palabra, con los niveles en que está. Las palabras son de dos
// clases, que nunca chocan:
//
// - Las del título, de la pista, del mundo y de la lección, en minúsculas y sin tildes, partidas en todo lo que no es
//   letra ni dígito: «código» y «codigo» dan lo mismo.
// - Lo que la lección escribe como código (`ciw`, [[dd]], las líneas de un bloque ```), en minúsculas y sin tildes,
//   pero sin partirlo: así `:s`, `<C-r>` o `c++` se encuentran tal cual. Solo se guarda lo que lleva algún signo; lo
//   que es solo letras y dígitos ya está en la otra clase.

import type { Track } from '../core/types';

/** Un nivel del índice: su pista, su mundo (el número de la guía) y su id. */
export interface SearchLevel {
  trackId: string;
  worldIndex: number;
  levelId: string;
}

/**
 * El índice como lo arma el build: los niveles en orden de pistas (`[pista, mundo, nivel]`) y una línea por palabra,
 * `palabra:posiciones`, con las posiciones en la lista de niveles en base 36 y cada una como diferencia con la anterior.
 */
export interface SearchIndexData {
  levels: [string, number, string][];
  terms: string;
}

/** El índice listo para buscar. */
export interface SearchIndex {
  levels: SearchLevel[];
  terms: Map<string, number[]>;
}

/** Minúsculas y sin tildes ni diéresis (la ñ queda como n, en el índice y en lo que se busca). */
export function normalize(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

const WORD_SPLIT = /[^\p{L}\p{N}]+/u;
const ALNUM_ONLY = /^[\p{L}\p{N}]+$/u;

function wordsOf(text: string): string[] {
  return normalize(text).split(WORD_SPLIT).filter(Boolean);
}

/** Una tecla de una lección (`[[d]]`, `[[C-r]]`, `[[Esc]]`) como se busca: sin los `<` `>` que la rodean al teclearla. */
const keyText = (key: string) => key.replace(/^<(.+)>$/, '$1');

/** Las teclas seguidas, sin nada entre ellas (`[[d]][[i]][[w]]`): un comando, que se busca entero (`diw`). */
const KEY_RUN = /(?:\[\[.+?\]\])+/g;

// Lo que en el texto corriente lleva signos y es un nombre: C++, C#, F#, .NET. Partido en lo que no es letra quedaría
// en «c» o «net».
const SYMBOL_NAME = /^(?:\.[\p{L}][\p{L}\p{N}]*|[\p{L}][\p{L}\p{N}]*[+#]+)$/u;

/**
 * Los trozos de código de una lección: lo de entre comillas invertidas, las líneas de un bloque, cada tecla [[…]] y
 * cada racha de teclas seguidas, junta (`[[y]][[y]]` es `yy`). Devuelve aparte las rachas que son solo letras y
 * dígitos (`yy`, `diw`): van con las palabras, donde se busca lo que no lleva signos.
 */
function codeOf(lesson: string): { code: string[]; words: string[] } {
  const chunks: string[] = [];
  const words: string[] = [];
  const withoutBlocks = lesson.replace(/```[^\n]*\n([\s\S]*?)```/g, (_, body: string) => {
    chunks.push(...body.split(/\s+/));
    return ' ';
  });
  const withoutCode = withoutBlocks.replace(/`([^`\n]+)`/g, (_, code: string) => {
    chunks.push(code, ...code.split(/\s+/));
    return ' ';
  });
  for (const [run] of withoutCode.matchAll(KEY_RUN)) {
    const keys = [...run.matchAll(/\[\[(.+?)\]\]/g)].map((m) => keyText(m[1]));
    chunks.push(...keys);
    if (keys.length > 1) {
      const joined = normalize(keys.join(''));
      if (ALNUM_ONLY.test(joined)) words.push(joined);
      else chunks.push(joined);
    }
  }
  for (const token of withoutCode.replace(KEY_RUN, ' ').split(/\s+/)) {
    const name = token.replace(/^[«(¿¡"']+|[»),.;:!?"']+$/g, '');
    if (SYMBOL_NAME.test(name)) chunks.push(name);
  }
  return { code: chunks.map((c) => normalize(c.trim())).filter((c) => c && !ALNUM_ONLY.test(c)), words };
}

// Lo que no sirve para buscar: «qué era un closure» busca «closure». Tampoco se guarda en el índice.
const STOP_WORDS = new Set('a al como con de del el en era es esa ese eso la las lo los o para por que se un una y'.split(' '));

/** El índice de todas las pistas, en su orden. */
export function buildSearchIndex(tracks: Track[]): SearchIndexData {
  const levels: SearchIndexData['levels'] = [];
  const postings = new Map<string, number[]>();
  for (const track of tracks) {
    const trackCode = track.name.split(/\s+/).map(normalize).filter((c) => !ALNUM_ONLY.test(c));
    track.worlds.forEach((world, w) => {
      for (const level of world.levels) {
        const at = levels.push([track.id, w, level.id]) - 1;
        const words = wordsOf([level.title, track.name, world.title, level.lesson].join(' ')).filter((t) => !STOP_WORDS.has(t));
        const code = codeOf(level.lesson);
        for (const term of new Set([...words, ...code.words, ...trackCode, ...code.code])) {
          const list = postings.get(term) ?? [];
          list.push(at);
          postings.set(term, list);
        }
      }
    });
  }
  const terms = [...postings]
    .map(([term, list]) => `${term}:${list.map((p, i) => (i ? p - list[i - 1] : p).toString(36)).join(',')}`)
    .join('\n');
  return { levels, terms };
}

/** El índice que mandó el build, listo para buscar. */
export function loadSearchIndex(data: SearchIndexData): SearchIndex {
  const terms = new Map<string, number[]>();
  for (const line of data.terms.split('\n')) {
    // La palabra puede llevar «:» (`:s`): las posiciones van después del último.
    const sep = line.lastIndexOf(':');
    let at = 0;
    terms.set(
      line.slice(0, sep),
      line.slice(sep + 1).split(',').map((d) => (at += parseInt(d, 36))),
    );
  }
  return { levels: data.levels.map(([trackId, worldIndex, levelId]) => ({ trackId, worldIndex, levelId })), terms };
}

/** Lo que se busca, partido en términos: sin tildes, sin mayúsculas y sin las palabras que no dicen nada. */
export function queryTerms(query: string): string[] {
  // Las teclas como se escriben al hablar de Vim (`<C-r>`, `<Esc>`) se buscan como las nombra la lección (`[[C-r]]`).
  const terms = normalize(query)
    .split(/\s+/)
    .map((t) => t.replace(/<([^<>\s]+)>/g, '$1'))
    .filter(Boolean);
  const useful = terms.filter((t) => !STOP_WORDS.has(t));
  return useful.length > 0 ? useful : terms;
}

/**
 * Los niveles que tienen un término: los de cada palabra que empieza con él, o solo los de la palabra entera si es de
 * una letra («g» no trae todo lo que empieza con g). Uno de letras busca entre las palabras; uno con signos (`:s`,
 * `<c-r>`), entre los trozos de código.
 */
function levelsWith(index: SearchIndex, term: string): Set<number> {
  const alnum = ALNUM_ONLY.test(term);
  if (alnum && term.length === 1) return new Set(index.terms.get(term) ?? []);
  const found = new Set<number>();
  for (const [key, list] of index.terms) {
    if (key.startsWith(term) && ALNUM_ONLY.test(key) === alnum) for (const at of list) found.add(at);
  }
  return found;
}

/** Lo que ordena los resultados: el título del nivel y el nombre de su pista. */
export interface SearchLabel {
  title: string;
  track: string;
}

/**
 * Los niveles que tienen todos los términos. Primero los que los nombran en el título, después los de la pista que se
 * llama así («rust» trae primero Rust); con lo mismo, en el orden de las pistas. `labelOf` saca el título y la pista
 * del índice de las pistas que tiene la app.
 */
export function searchLessons(index: SearchIndex, query: string, labelOf: (level: SearchLevel) => SearchLabel): SearchLevel[] {
  const terms = queryTerms(query);
  if (terms.length === 0) return [];
  let hits = levelsWith(index, terms[0]);
  for (const term of terms.slice(1)) {
    if (hits.size === 0) break;
    const these = levelsWith(index, term);
    hits = new Set([...hits].filter((at) => these.has(at)));
  }
  const named = (text: string) => {
    const spaced = ` ${wordsOf(text).join(' ')}`;
    return terms.filter((t) => spaced.includes(` ${t}`)).length;
  };
  const score = (level: SearchLevel) => {
    const { title, track } = labelOf(level);
    return 2 * named(title) + named(track);
  };
  return [...hits]
    .sort((a, b) => a - b)
    .map((at) => index.levels[at])
    .map((level, i) => ({ level, i, score: score(level) }))
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .map(({ level }) => level);
}
