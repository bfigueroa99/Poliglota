// Todos los talleres con su contenido, en el orden de la sección: por lenguaje, y en cada uno, cada taller seguido de
// su lab. Lo cargan las pantallas de la sección (que llega aparte del JavaScript inicial) y las pruebas.

import { HTML_WORKSHOPS } from './content/html';
import { JAVASCRIPT_WORKSHOPS } from './content/javascript';
import { PYTHON_WORKSHOPS } from './content/python';
import { REACT_WORKSHOPS } from './content/react';
import { SQL_WORKSHOPS } from './content/sql';
import { TYPESCRIPT_WORKSHOPS } from './content/typescript';
import type { WorkshopDef } from './types';

export const WORKSHOPS: readonly WorkshopDef[] = [...JAVASCRIPT_WORKSHOPS, ...TYPESCRIPT_WORKSHOPS, ...PYTHON_WORKSHOPS, ...SQL_WORKSHOPS, ...HTML_WORKSHOPS, ...REACT_WORKSHOPS];

export function findWorkshop(id: string): WorkshopDef | undefined {
  return WORKSHOPS.find((w) => w.id === id);
}

/** El código con que empieza un paso: el del taller para el primero y la solución del anterior para los demás. */
export function stepStart(w: WorkshopDef, index: number): string {
  return index === 0 ? w.start : w.steps[index - 1].solution;
}
