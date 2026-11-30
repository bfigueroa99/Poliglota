// El logo de cada lenguaje en la insignia de su pista. Los de lenguajes salen de simple-icons (CC0: los dibujos son
// de dominio público; las marcas siguen siendo de sus dueños y aquí solo nombran el lenguaje que se enseña). Las
// pistas que no son un lenguaje con logo (Mecanografía, IA y SQL, que no tiene uno oficial) usan un ícono propio.
// Si una pista nueva no está en ninguna lista, la insignia muestra su `glyph` de texto, como antes.

import { siC, siGnubash, siGo, siJavascript, siPython, siRust, siTypescript, siVim } from 'simple-icons';
import type { GlyphName } from './Icons';

const LOGOS: Record<string, string> = {
  vim: siVim.path,
  rust: siRust.path,
  python: siPython.path,
  javascript: siJavascript.path,
  typescript: siTypescript.path,
  go: siGo.path,
  c: siC.path,
  bash: siGnubash.path,
};

const OWN_GLYPHS: Record<string, GlyphName> = {
  mecanografia: 'keyboard',
  ia: 'sparkle',
  sql: 'database',
};

/** Qué dibuja la insignia de una pista: el logo del lenguaje, un ícono propio o, si no hay, su texto. */
export function trackMark(id: string | undefined): { kind: 'logo'; path: string } | { kind: 'glyph'; name: GlyphName } | null {
  if (!id) return null;
  if (LOGOS[id]) return { kind: 'logo', path: LOGOS[id] };
  if (OWN_GLYPHS[id]) return { kind: 'glyph', name: OWN_GLYPHS[id] };
  return null;
}
