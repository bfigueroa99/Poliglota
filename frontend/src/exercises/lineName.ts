// El nombre que oye un lector de pantalla para una línea de «Ordena las líneas». El nombre accesible junta los
// espacios, así que `}` y `    }` sonaban igual: la sangría, que distingue las dos, se dice con palabras.
// Va aparte (sin React) para que las pruebas e2e lo usen al buscar cada línea por su nombre.

import { plural } from '../ui/plural';

export function lineName(line: string): string {
  const text = line.trim();
  if (text === '') return 'línea vacía';
  const lead = /^[ \t]*/.exec(line)?.[0] ?? '';
  const spaces = lead.replace(/\t/g, '').length;
  const tabs = lead.length - spaces;
  const indent = [spaces > 0 ? plural(spaces, 'espacio') : '', tabs > 0 ? plural(tabs, 'tabulación', 'tabulaciones') : ''].filter(Boolean);
  return indent.length > 0 ? `${text} (con ${indent.join(' y ')} de sangría)` : text;
}
