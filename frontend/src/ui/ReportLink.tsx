// «Reportar un error»: un enlace que abre un issue nuevo en el GitHub de Políglota con el título y el cuerpo ya
// escritos (pista, nivel, ejercicio y la respuesta elegida). Sin backend ni datos personales: solo la dirección
// `issues/new?title=…&body=…`, y quien juega ve el issue antes de enviarlo. Con miles de ejercicios, quien juega es
// quien mejor encuentra una respuesta mal marcada o una explicación que no cuadra.

import type { Exercise } from '../core/types';
import type { AnswerValue } from '../exercises/views';

export const ISSUES_NEW_URL = 'https://github.com/bfigueroa99/Poliglota/issues/new';

/** Un texto largo (una consigna, un bloque de código) se corta: GitHub no abre direcciones de más de unos 8 KB. */
const MAX_TEXT = 400;

const clip = (text: string) => (text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT)}…` : text);

/** Qué se reporta: la pista y el nivel siempre; el ejercicio y la respuesta, si es un ejercicio. */
export interface ReportTarget {
  trackId: string;
  trackName?: string;
  levelId: string;
  levelTitle?: string;
  exercise?: { key: string; prompt: string; answer?: string };
}

/** La respuesta que eligió quien juega, en palabras; nada si todavía no eligió (o si el ejercicio no se elige). */
export function chosenAnswerText(ex: Exercise, v: AnswerValue | null): string | undefined {
  if (!v) return undefined;
  if ((ex.kind === 'choice' || ex.kind === 'trap') && v.kind === 'choice' && v.index !== null) return ex.options[v.index];
  if (ex.kind === 'input' && v.kind === 'input' && v.text.trim() !== '') return v.text;
  if (ex.kind === 'order' && v.kind === 'order' && v.picked.length > 0) return v.picked.map((i) => ex.lines[i]).join('\n');
  if (ex.kind === 'bug' && v.kind === 'bug' && v.line !== null) return `Línea ${v.line + 1}: ${ex.code[v.line].trim()}`;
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
    lines.push(`**Ejercicio:** \`${t.exercise.key}\``, '', '**Consigna:**', fenced(clip(t.exercise.prompt)), '');
    lines.push('**Respuesta elegida:**', t.exercise.answer ? fenced(clip(t.exercise.answer)) : '(ninguna todavía)');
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
      <span className="sr-only"> (abre GitHub en otra pestaña)</span>
    </a>
  );
}
