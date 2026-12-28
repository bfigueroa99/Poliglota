// «Reportar un error»: un enlace que abre un issue nuevo en el GitHub de Políglota con el título y el cuerpo ya
// escritos (pista, nivel, ejercicio y la respuesta elegida). Sin backend ni datos personales: solo la dirección
// `issues/new?title=…&body=…`, y quien juega ve el issue antes de enviarlo. Con miles de ejercicios, quien juega es
// quien mejor encuentra una respuesta mal marcada o una explicación que no cuadra.

import type { Exercise } from '../core/types';
import type { AnswerValue } from '../exercises/views';

export const ISSUES_NEW_URL = 'https://github.com/bfigueroa99/Poliglota/issues/new';

/** Un texto largo (una consigna, un bloque de código) se corta: GitHub no abre direcciones de más de unos 8 KB. */
const MAX_TEXT = 400;

/** Se corta por puntos de código, no por unidades UTF-16: partir un emoji deja un surrogate suelto, y con él
 * `encodeURIComponent` lanza URIError en pleno render. */
function clip(text: string): string {
  const chars = Array.from(text);
  return chars.length > MAX_TEXT ? `${chars.slice(0, MAX_TEXT).join('')}…` : text;
}

/** Qué se reporta: la pista y el nivel siempre; el ejercicio y la respuesta, si es un ejercicio. */
export interface ReportTarget {
  trackId: string;
  trackName?: string;
  levelId: string;
  levelTitle?: string;
  exercise?: { key: string; prompt: string; code?: string; answer?: string };
}

/** El código que el jugador ve junto a la consigna, si lo hay: el de la pregunta, el de la trampa o las líneas del error. */
export function exerciseCode(ex: Exercise): string | undefined {
  if (ex.kind === 'bug' || ex.kind === 'fix') return ex.code.join('\n');
  if (ex.kind === 'choice' || ex.kind === 'input' || ex.kind === 'trap') return ex.code;
  return undefined;
}

/** La respuesta que eligió quien juega, en palabras; nada si todavía no eligió. Un reto de Vim o de mecanografía no
 * se elige: se teclea, y el issue lo dice en vez de «ninguna todavía». */
export function chosenAnswerText(ex: Exercise, v: AnswerValue | null): string | undefined {
  if (ex.kind === 'vim' || ex.kind === 'typing') return '(no aplica: reto de teclado)';
  if (!v) return undefined;
  if ((ex.kind === 'choice' || ex.kind === 'trap') && v.kind === 'choice' && v.index !== null) return ex.options[v.index];
  if (ex.kind === 'input' && v.kind === 'input' && v.text.trim() !== '') return v.text;
  if (ex.kind === 'order' && v.kind === 'order' && v.picked.length > 0) return v.picked.map((i) => ex.lines[i]).join('\n');
  if (ex.kind === 'bug' && v.kind === 'bug' && v.line !== null) return `Línea ${v.line + 1}: ${ex.code[v.line].trim()}`;
  if (ex.kind === 'fix' && v.kind === 'fix' && v.line !== null) return `Línea ${v.line + 1}: ${v.text.trim()}`;
  if (ex.kind === 'match' && v.kind === 'match') {
    const made = v.links.flatMap((r, i) => (r === null ? [] : [`${ex.pairs[i][0]} → ${ex.pairs[r][1]}`]));
    return made.length > 0 ? made.join('\n') : undefined;
  }
  return undefined;
}

/** Un bloque de código que no se rompe aunque el texto traiga comillas invertidas. */
function fenced(text: string): string {
  const longest = Math.max(0, ...(text.match(/`+/g) ?? []).map((run) => run.length));
  const fence = '`'.repeat(Math.max(3, longest + 1));
  return `${fence}\n${text}\n${fence}`;
}

/** La dirección del issue nuevo, con el título y el cuerpo prellenados. */
export function reportUrl(t: ReportTarget): string {
  const where = `«${t.levelTitle ?? t.levelId}» (${t.trackName ?? t.trackId})`;
  const title = t.exercise ? `Error en un ejercicio de ${where}` : `Error en la lección de ${where}`;
  const lines = [
    `**Pista:** ${t.trackName ?? t.trackId} (\`${t.trackId}\`)`,
    `**Nivel:** ${t.levelTitle ?? t.levelId} (\`${t.levelId}\`)`,
  ];
  if (t.exercise) {
    const { key, prompt, code, answer } = t.exercise;
    lines.push(`**Ejercicio:** \`${key}\``, '', '**Consigna:**', fenced(clip(prompt)), '');
    if (code) lines.push('**Código:**', fenced(clip(code)), '');
    const keyboard = answer?.startsWith('(no aplica');
    lines.push('**Respuesta elegida:**', !answer ? '(ninguna todavía)' : keyboard ? answer : fenced(clip(answer)));
  }
  lines.push('', '**Qué está mal:**', '<!-- Cuéntalo con tus palabras: una respuesta mal marcada, una explicación que dice otra cosa, una errata… -->', '');
  // `encodeURIComponent` y no URLSearchParams: este deja los espacios como `+`, y no todo lector de la dirección los
  // vuelve espacios.
  return `${ISSUES_NEW_URL}?title=${encodeURIComponent(title)}&body=${encodeURIComponent(lines.join('\n'))}`;
}

/** El enlace, discreto: se abre en otra pestaña para no perder la partida. */
export function ReportLink({ target, label }: { target: ReportTarget; label: string }) {
  return (
    <a className="report-link" href={reportUrl(target)} target="_blank" rel="noopener noreferrer">
      {label}
      <span aria-hidden="true"> ↗</span>
      <span className="sr-only"> (abre GitHub en otra pestaña)</span>
    </a>
  );
}
