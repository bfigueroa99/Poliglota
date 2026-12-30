// El logo de cada lenguaje (o biblioteca, como React, o herramienta, como Docker) en la insignia de su pista. Los logos
// salen de simple-icons (CC0: los dibujos son de dominio público; las marcas siguen siendo de sus dueños y aquí solo
// nombran lo que se enseña). Las pistas que no son un lenguaje con logo (Mecanografía, las de IA, SQL, que no tiene uno
// oficial, AWS y Matplotlib, que simple-icons no trae, y las de ciencias de la computación) usan un ícono propio.
// Cada pista del contenido tiene que estar en una de las dos listas (TrackLogo.test.tsx; ver «Sumar una pista» en
// docs/CONTENIDO.md). El `glyph` de texto queda para una pista que esta versión de la app no conoce.

import {
  siC, siCplusplus, siDjango, siDocker, siGit, siGnubash, siGo, siHtml5, siJavascript, siKotlin, siKubernetes, siLinux, siNextdotjs, siNodedotjs, siNumpy,
  siOpenjdk, siPandas, siPostgresql, siPython, siPytorch, siReact, siRust, siScikitlearn, siTypescript, siVim,
} from 'simple-icons';
import type { GlyphName } from './Icons';

const LOGOS: Record<string, string> = {
  vim: siVim.path,
  rust: siRust.path,
  python: siPython.path,
  javascript: siJavascript.path,
  typescript: siTypescript.path,
  react: siReact.path,
  go: siGo.path,
  c: siC.path,
  cpp: siCplusplus.path,
  java: siOpenjdk.path,
  kotlin: siKotlin.path,
  bash: siGnubash.path,
  git: siGit.path,
  docker: siDocker.path,
  kubernetes: siKubernetes.path,
  linux: siLinux.path,
  'html-css': siHtml5.path,
  nodejs: siNodedotjs.path,
  postgresql: siPostgresql.path,
  nextjs: siNextdotjs.path,
  django: siDjango.path,
  numpy: siNumpy.path,
  pandas: siPandas.path,
  'scikit-learn': siScikitlearn.path,
  pytorch: siPytorch.path,
};

const OWN_GLYPHS: Record<string, GlyphName> = {
  mecanografia: 'keyboard',
  ia: 'sparkle',
  'asistentes-ia': 'chat',
  'ingenieria-de-agentes': 'loop',
  aws: 'globe',
  matplotlib: 'compass',
  sql: 'database',
  rattle: 'rattle',
  // Las áreas de las ciencias de la computación, cada una con su ícono.
  matematicas: 'sigma',
  algoritmos: 'bars',
  'teoria-de-la-computacion': 'automaton',
  arquitectura: 'chip',
  'sistemas-operativos': 'layers',
  redes: 'wifi',
  'bases-de-datos': 'table',
  compiladores: 'braces',
  'ingenieria-de-software': 'branch',
  seguridad: 'shield',
  'sistemas-distribuidos': 'servers',
  'desarrollo-web': 'browser',
  'nube-y-devops': 'cloud',
  'sistemas-embebidos': 'pulse',
  'computacion-grafica': 'cube',
  'aprendizaje-automatico': 'neural',
  ihc: 'cursor',
  'etica-y-profesion': 'scales',
};

/** Qué dibuja la insignia de una pista: el logo del lenguaje, un ícono propio o, si no hay, su texto. */
export function trackMark(id: string | undefined): { kind: 'logo'; path: string } | { kind: 'glyph'; name: GlyphName } | null {
  if (!id) return null;
  if (LOGOS[id]) return { kind: 'logo', path: LOGOS[id] };
  if (OWN_GLYPHS[id]) return { kind: 'glyph', name: OWN_GLYPHS[id] };
  return null;
}
