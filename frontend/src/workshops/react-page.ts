// Lo que las pruebas de los talleres de React leen de lo que dibujó un componente, en la página: el HTML se lee con
// `DOMParser`, que no ejecuta nada, como en los de HTML (html.ts). Es liviano a propósito: el lector, que lleva el
// compilador, corre en el worker (jsx-reader.ts) y aquí llega solo su resultado.

import { previewDoc } from './html';
import type { ReactRender, StepRun } from './types';

const parsed = new WeakMap<ReactRender, Document>();

/** Lo que dibujó el componente número `i` del paso (`inspect.renders`), si se pudo dibujar. */
export function drawing(run: StepRun, i: number): Extract<ReactRender, { ok: true }> | null {
  const r = run.react?.renders[i];
  return r?.ok ? r : null;
}

/**
 * Lo que dibujó el componente número `i`, leído como página: cada elemento que recibió un manejador trae `data-on` con
 * sus eventos («click»). Sin dibujo (un error), null, y la prueba no se cumple.
 */
export function drawn(run: StepRun, i: number): Document | null {
  const r = drawing(run, i);
  if (!r) return null;
  let doc = parsed.get(r);
  if (!doc) {
    doc = new DOMParser().parseFromString(`<!doctype html><html><head></head><body>${r.marked}</body></html>`, 'text/html');
    parsed.set(r, doc);
  }
  return doc;
}

/** Los elementos del dibujo número `i` que calzan con un selector, en orden. */
export function parts(run: StepRun, i: number, selector: string): Element[] {
  const doc = drawn(run, i);
  return doc ? [...doc.body.querySelectorAll(selector)] : [];
}

/** El texto de un elemento como se lee: con los espacios juntados y sin los de las puntas. */
export const textOf = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

/** El texto entero del dibujo número `i`. */
export const drawnText = (run: StepRun, i: number) => textOf(drawn(run, i)?.body);

/** Si el elemento recibió un manejador de ese evento (`onClick` → «click»). */
export const handles = (el: Element | null | undefined, event: string) => (el?.getAttribute('data-on') ?? '').split(' ').includes(event);

/**
 * Lo que mandó a `dispatch` (o a un `set…`) el `onClick` de ese elemento del dibujo número `i`, al tocarlo una vez; null
 * si no tiene `onClick` o si lanzó un error.
 */
export function sentBy(run: StepRun, i: number, el: Element | null | undefined) {
  const at = Number(el?.getAttribute('data-click') ?? NaN);
  const c = Number.isInteger(at) ? drawing(run, i)?.clicks[at] : undefined;
  return c?.ok ? c.sent : null;
}

/** Si el dibujo número `i` no dejó ninguna lista sin `key` ni con una repetida. */
export const keysOk = (run: StepRun, i: number) => drawing(run, i)?.keys.length === 0;

/** Las `key` de la primera lista que armó el componente número `i`. */
export const listKeys = (run: StepRun, i: number) => drawing(run, i)?.lists[0] ?? null;

/** Si el componente número `i` usó ese hook; con `reducer`, un `useReducer` con ese reductor. */
export const usedHook = (run: StepRun, i: number, name: string, reducer?: string) =>
  drawing(run, i)?.hooks.some((h) => h.name === name && (reducer === undefined || h.reducer === reducer)) ?? false;

/** Si la llamada número `i` del paso devolvió sin cambiar lo que recibió. */
export const untouched = (run: StepRun, i: number) => {
  const c = run.calls[i];
  return !!c && c.ok && c.mutated === false;
};

/** El HTML del dibujo de la vista previa del paso, como página entera para el marco aislado; null si no hay dibujo. */
export function reactPreview(run: StepRun, renders: readonly { preview?: boolean }[]): string | null {
  const at = Math.max(0, renders.findIndex((r) => r.preview));
  const r = drawing(run, at);
  if (!r) return null;
  return previewDoc(`<!doctype html><html lang="es"><head><meta charset="utf-8" /><style>${LOOK}</style></head><body>${r.html}</body></html>`);
}

/** Lo justo para que el dibujo se lea en el marco: la letra del sistema y un margen. */
const LOOK = 'body { font-family: system-ui, sans-serif; margin: 1rem; line-height: 1.4; }';
