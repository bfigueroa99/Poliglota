// El contenido que juegan las pruebas, leído de las mismas semillas que empaqueta la app y carga Django
// (backend/content/seeds). Así una prueba sabe qué responde cada ejercicio sin copiar respuestas: si el contenido
// cambia, la prueba juega el nuevo.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Exercise, Level, Track } from '../../src/core/types';

const SEMILLAS = new URL('../../../backend/content/seeds/', import.meta.url);

/** Los ids de las pistas, en el orden de la app (order.json). */
export function ordenDePistas(): string[] {
  return JSON.parse(readFileSync(fileURLToPath(new URL('order.json', SEMILLAS)), 'utf8')) as string[];
}

export function pista(id: string): Track {
  return JSON.parse(readFileSync(fileURLToPath(new URL(`${id}.json`, SEMILLAS)), 'utf8')) as Track;
}

/** Un nivel de una pista (por omisión, el primero), con el que le sigue. */
export function nivel(pistaId: string, nivelId?: string): { pista: Track; nivel: Level; siguiente?: Level } {
  const t = pista(pistaId);
  const niveles = t.worlds.flatMap((w) => w.levels);
  const i = nivelId === undefined ? 0 : niveles.findIndex((l) => l.id === nivelId);
  if (i < 0) throw new Error(`No existe el nivel ${pistaId}/${nivelId}`);
  return { pista: t, nivel: niveles[i], siguiente: niveles[i + 1] };
}

/**
 * Un pedazo de la consigna que se ve tal cual en la pantalla: el tramo más largo fuera del mini-markdown
 * (`código`, **negrita**, *cursiva*, [[teclas]]). Sirve para comprobar que el ejercicio en pantalla es el esperado.
 */
export function trozoDeConsigna(ej: Exercise): string {
  const tramos = ej.prompt.split(/`[^`]+`|\*\*.+?\*\*|\*[^*\s][^*]*?\*|\[\[.+?\]\]/);
  return tramos.map((t) => t.trim()).sort((a, b) => b.length - a.length)[0] ?? '';
}
