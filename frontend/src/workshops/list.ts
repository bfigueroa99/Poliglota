// Lo que el índice de los talleres, las reglas del juego y la certificación necesitan de cada taller (id, tipo,
// lenguaje, pista, título y cuántos pasos tiene), sin sus pasos ni sus pruebas: así el JavaScript inicial de la app no
// carga el contenido de los talleres, que llega con la sección. Una prueba (workshops/content.test.ts) exige que esta
// lista sea la de ./index.ts, en el mismo orden.

import type { WorkshopSummary } from './types';

export const WORKSHOP_LIST: readonly WorkshopSummary[] = [
  {
    id: 'bitacora-de-a-bordo',
    kind: 'taller',
    lang: 'javascript',
    trackId: 'javascript',
    title: 'Bitácora de a bordo',
    tagline: 'El programa que escribe en la consola el estado de la nave cada mañana.',
    topics: ['console.log', 'const y let', 'plantillas', 'reasignar', 'comparaciones'],
    steps: 8,
  },
  {
    id: 'ficha-de-tripulante',
    kind: 'lab',
    lang: 'javascript',
    trackId: 'javascript',
    title: 'Ficha de tripulante',
    tagline: 'La ficha que imprime la nave de cada persona a bordo. Sin guía: solo las historias y sus pruebas.',
    topics: ['console.log', 'const y let', 'plantillas', 'comparaciones'],
    steps: 1,
  },
  {
    id: 'inventario-de-la-bodega',
    kind: 'taller',
    lang: 'javascript',
    trackId: 'javascript',
    title: 'Inventario de la bodega',
    tagline: 'Listas, objetos y funciones para saber qué hay en la bodega y qué se está acabando.',
    topics: ['arrays', 'for…of', 'funciones', 'objetos', 'filter y map'],
    steps: 10,
  },
  {
    id: 'raciones-del-viaje',
    kind: 'lab',
    lang: 'javascript',
    trackId: 'javascript',
    title: 'Raciones del viaje',
    tagline: 'Cuatro funciones que dicen si alcanza la comida y qué hay que comprar. Sin guía.',
    topics: ['funciones', 'Math', 'objetos', 'filter y map'],
    steps: 1,
  },
  {
    id: 'manifiesto-de-carga',
    kind: 'taller',
    lang: 'typescript',
    trackId: 'typescript',
    title: 'Manifiesto de carga',
    tagline: 'La lista de lo que sube a la nave, con tipos que no dejan anotar mal una carga.',
    topics: ['anotaciones', 'interface', 'opcionales', 'uniones', 'narrowing'],
    steps: 10,
    since: '2026-12-29T00:00:00.000Z',
  },
  {
    id: 'control-de-acoplamiento',
    kind: 'lab',
    lang: 'typescript',
    trackId: 'typescript',
    title: 'Control de acoplamiento',
    tagline: 'Qué nave entra por qué muelle, con tipos que no dejan pasar una orden mal hecha. Sin guía.',
    topics: ['interface', 'opcionales', 'uniones', 'narrowing', 'Record'],
    steps: 1,
    since: '2026-12-29T00:00:00.000Z',
  },
  {
    id: 'calculadora-de-combustible',
    kind: 'taller',
    lang: 'python',
    trackId: 'python',
    title: 'Calculadora de combustible',
    tagline: 'Cuánto combustible pide cada ruta y a qué destinos se llega con el estanque lleno.',
    topics: ['print', 'variables', 'f-strings', 'funciones', 'diccionarios', 'comprensiones'],
    steps: 9,
  },
  {
    id: 'turnos-de-guardia',
    kind: 'lab',
    lang: 'python',
    trackId: 'python',
    title: 'Turnos de guardia',
    tagline: 'Cuántas horas hace cada quien de guardia, quién hace más y el horario ordenado. Sin guía.',
    topics: ['funciones', 'listas', 'diccionarios', 'sorted', 'f-strings'],
    steps: 1,
  },
  {
    id: 'lecturas-de-sensores',
    kind: 'taller',
    lang: 'python',
    trackId: 'python',
    title: 'Lecturas de sensores',
    tagline: 'Leer lo que mandan los sensores de la nave, sin caerse con una línea rota, y avisar cuando algo pasa del límite.',
    topics: ['diccionarios', 'funciones', 'split', 'try y except', 'raise'],
    steps: 9,
    since: '2026-12-29T00:00:00.000Z',
  },
  {
    id: 'registro-de-averias',
    kind: 'lab',
    lang: 'python',
    trackId: 'python',
    title: 'Registro de averías',
    tagline: 'Leer los reportes de averías, dejar fuera los que llegan rotos y decir qué hay que arreglar primero. Sin guía.',
    topics: ['funciones', 'diccionarios', 'try y except', 'raise', 'sorted'],
    steps: 1,
    since: '2026-12-29T00:00:00.000Z',
  },
  {
    id: 'la-bodega-en-tablas',
    kind: 'taller',
    lang: 'sql',
    trackId: 'sql',
    title: 'La bodega en tablas',
    tagline: 'Una base de datos para la bodega: crear las tablas, llenarlas y preguntar qué queda.',
    topics: ['CREATE TABLE', 'INSERT', 'WHERE', 'UPDATE', 'JOIN', 'GROUP BY'],
    steps: 10,
    since: '2026-12-29T00:00:00.000Z',
  },
  {
    id: 'horas-de-vuelo',
    kind: 'lab',
    lang: 'sql',
    trackId: 'sql',
    title: 'Horas de vuelo',
    tagline: 'Dos tablas y una consulta que dice cuánto ha volado cada piloto, también quien no ha volado. Sin guía.',
    topics: ['CREATE TABLE', 'INSERT', 'LEFT JOIN', 'GROUP BY', 'COALESCE'],
    steps: 1,
    since: '2026-12-29T00:00:00.000Z',
  },
  {
    id: 'ficha-de-la-nave',
    kind: 'taller',
    lang: 'html',
    trackId: 'html-css',
    title: 'Ficha de la nave',
    tagline: 'La página de la Aurora: quién viaja, por dónde va y un formulario para reservar un asiento.',
    topics: ['encabezados', 'listas', 'imágenes y alt', 'enlaces', 'formularios y label'],
    steps: 8,
    since: null,
  },
  {
    id: 'tablero-de-la-bahia',
    kind: 'lab',
    lang: 'html',
    trackId: 'html-css',
    title: 'Tablero de la bahía',
    tagline: 'La página que dice qué pasa en la bahía: un menú en fila y tres tarjetas que se acomodan al teléfono. Sin guía.',
    topics: ['nav y main', 'box-sizing', 'flexbox', 'grid', '@media', 'rem'],
    steps: 1,
    since: null,
  },
  {
    id: 'panel-de-la-tripulacion',
    kind: 'taller',
    lang: 'react',
    trackId: 'react',
    title: 'El panel de la tripulación',
    tagline: 'El panel que dice quién viaja, quién está de guardia, y que deja quitar a alguien de la lista.',
    topics: ['componentes', 'props', 'listas y key', 'condiciones', 'reductores', 'useReducer'],
    steps: 8,
    since: null,
  },
  {
    id: 'botiquin-de-a-bordo',
    kind: 'lab',
    lang: 'react',
    trackId: 'react',
    title: 'Botiquín de a bordo',
    tagline: 'Lo que queda en el botiquín, lo que se acabó y un botón para usar cada cosa, con un reductor. Sin guía.',
    topics: ['componentes', 'props', 'listas y key', 'condiciones', 'reductores', 'useReducer'],
    steps: 1,
    since: null,
  },
];

/** Los talleres y labs de una pista: los proyectos que pide su certificación (core/certificates.ts). */
export function workshopsOf(trackId: string): readonly WorkshopSummary[] {
  return WORKSHOP_LIST.filter((w) => w.trackId === trackId);
}

/**
 * Si la certificación no le pide algo que llegó a una pista que ya certificaba, según su `since`: `null` (está en `dev`,
 * todavía sin publicar) no se le pide a nadie; una fecha, a nadie que haya aprobado el examen antes (`passed`, en ms;
 * `NaN` si todavía no aprueba). Sin `since` es de antes y se pide siempre. Al promover, `loop.py fechar` cambia los
 * `null` por la fecha de la promoción (#254): así el error, si lo hay, es no pedir, nunca un 409 del servidor.
 */
export function notRequired(since: string | null | undefined, passed: number): boolean {
  return since === null || (since !== undefined && passed < Date.parse(since));
}

/**
 * Los proyectos que la certificación le pide a quien aprobó el examen en `passedAt`: sin los que llegaron después
 * (`since`, ver `notRequired`). Sin `passedAt` (todavía no aprueba), todos los publicados. Igual que `workshops_of` en el
 * servidor: si no, quien aprobó antes y aún no tenía su código recibía un 409 al pedirlo.
 */
export function workshopsRequired(trackId: string, passedAt?: string, list: readonly WorkshopSummary[] = WORKSHOP_LIST): readonly WorkshopSummary[] {
  const passed = passedAt ? Date.parse(passedAt) : NaN;
  return list.filter((w) => w.trackId === trackId && !notRequired(w.since, passed));
}
