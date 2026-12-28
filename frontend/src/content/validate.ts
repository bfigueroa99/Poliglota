// Revisa que el contenido de una pista sea jugable: ids únicos, respuestas que existen y retos de Vim
// que su propia solución de referencia resuelve dentro del par. Lo usan los tests: un error aquí es un nivel roto.

import { checkFix } from '../core/answers';
import { SYNTAXES, TRAP_SCENES, type Exercise, type InputExercise, type SyntaxId, type Track } from '../core/types';
import { Vim } from '../vim/engine';
import { keyAllowed, vimGoalReached } from '../vim/goal';
import { keyCount, parseKeys } from '../vim/keys';
import { AREA_IDS } from './areas';
import { validateDemo } from './demo';

export function validateTrack(track: Track): string[] {
  const errors: string[] = [];
  const err = (where: string, msg: string) => errors.push(`${track.id}/${where}: ${msg}`);

  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(track.id)) err('', 'el id de la pista tiene que ser kebab-case, sin `--`');
  if (!/^#[0-9a-fA-F]{6}$/.test(track.color)) err('', 'el color tiene que ser #rrggbb');
  if (track.worlds.length === 0) err('', 'la pista no tiene mundos');
  if (track.area !== undefined && !AREA_IDS.has(track.area)) err('', `el área «${track.area}» no existe (valen: ${[...AREA_IDS].join(', ')})`);
  if (!(SYNTAXES as readonly string[]).includes(track.syntax)) err('', `el resaltado «${track.syntax}» no existe (valen: ${SYNTAXES.join(', ')})`);

  const worldIds = new Set<string>();
  const levelIds = new Set<string>();
  for (const world of track.worlds) {
    if (worldIds.has(world.id)) err(world.id, 'id de mundo repetido');
    worldIds.add(world.id);
    if (world.levels.length === 0) err(world.id, 'el mundo no tiene niveles');
    for (const level of world.levels) {
      const where = level.id;
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(level.id)) err(where, 'el id del nivel tiene que ser kebab-case, sin `--`');
      if (levelIds.has(level.id)) err(where, 'id de nivel repetido en la pista');
      levelIds.add(level.id);
      if (level.lesson.trim().length < 40) err(where, 'la lección es demasiado corta');
      if (level.exercises.length < 3) err(where, 'un nivel necesita al menos 3 ejercicios');
      for (const m of validateDemo(level.demo)) err(`${where}/animación`, m);
      level.exercises.forEach((ex, i) => {
        for (const m of validateExercise(ex, track.syntax)) err(`${where}#${i + 1}`, m);
        if (track.syntax === 'plain' && isVimKeysQuestion(ex) && !ex.caseSensitive)
          err(`${where}#${i + 1}`, 'una pregunta de Vim con teclas por respuesta lleva caseSensitive: en Vim, DD y dd. son otra cosa');
      });
      // La trampa cierra el nivel: una sola, al final, cuando ya se practicó la idea que pone a prueba.
      const traps = level.exercises.flatMap((ex, i) => (ex.kind === 'trap' ? [i] : []));
      if (traps.length > 1) err(where, 'un nivel lleva a lo más una trampa');
      if (traps.length > 0 && traps[traps.length - 1] !== level.exercises.length - 1) err(where, 'la trampa va al final del nivel');
    }
  }
  return errors;
}

export function validateExercise(ex: Exercise, syntax?: SyntaxId): string[] {
  const errors: string[] = [];
  if (!ex.prompt.trim()) errors.push('falta la consigna');
  if (!ex.explain.trim()) errors.push('falta la explicación');
  switch (ex.kind) {
    case 'choice':
      if (ex.options.length < 2) errors.push('una pregunta necesita al menos 2 opciones');
      if (new Set(ex.options).size !== ex.options.length) errors.push('opciones repetidas');
      if (!Number.isInteger(ex.answer) || ex.answer < 0 || ex.answer >= ex.options.length)
        errors.push(`la respuesta ${ex.answer} no es una opción`);
      errors.push(...checkFeedback(ex.feedback, ex.options.length, ex.answer, 'feedback'));
      break;
    case 'input':
      if (ex.answers.length === 0 || ex.answers.some((a) => !a.trim())) errors.push('faltan respuestas aceptadas');
      break;
    case 'order':
      if (ex.lines.length < 3) errors.push('ordenar necesita al menos 3 líneas');
      if (new Set(ex.lines).size !== ex.lines.length) errors.push('líneas repetidas: el orden sería ambiguo');
      break;
    case 'bug':
    case 'fix':
      if (ex.code.length < 2) errors.push('el código necesita al menos 2 líneas');
      if (!Number.isInteger(ex.answer) || ex.answer < 0 || ex.answer >= ex.code.length)
        errors.push(`la línea ${ex.answer} no existe`);
      errors.push(...checkFeedback(ex.lineFeedback, ex.code.length, ex.answer, 'lineFeedback'));
      if (ex.kind === 'fix') {
        if (ex.answers.length === 0 || ex.answers.some((a) => !a.trim())) errors.push('faltan correcciones aceptadas');
        if (ex.answers.some((a) => a.includes('\n'))) errors.push('cada corrección es una sola línea');
        const line = ex.code[ex.answer];
        if (line !== undefined && !line.trim()) errors.push('la línea con el error no puede estar en blanco');
        if (line?.trim() && checkFix(ex, line, syntax)) errors.push('la línea con el error ya vale como corregida: solo cambian los espacios');
      }
      break;
    case 'match': {
      // Lo que manda el servidor no lo revisó TypeScript: sin lista, no hay nada más que mirar.
      if (!Array.isArray(ex.pairs)) {
        errors.push('«pairs» tiene que ser una lista de pares');
        break;
      }
      if (ex.pairs.length < 3 || ex.pairs.length > 5) errors.push('emparejar lleva de 3 a 5 pares');
      if (ex.pairs.some((p) => !Array.isArray(p) || p.length !== 2 || p.some((t) => typeof t !== 'string' || !t.trim()))) {
        errors.push('cada par lleva dos textos, ninguno vacío');
        break;
      }
      if (ex.pairs.some((p) => p.some((t) => t.includes('\n')))) errors.push('cada texto de un par va en una sola línea');
      // Dos textos iguales en una columna (contando los espacios de los lados) harían intercambiables sus parejas.
      for (const [side, name] of [[0, 'izquierda'], [1, 'derecha']] as const) {
        const seen = new Set<string>();
        for (const pair of ex.pairs) {
          const text = pair[side].trim();
          if (seen.has(text)) errors.push(`«${text}» se repite en la columna ${name}: dos pares serían intercambiables`);
          seen.add(text);
        }
      }
      break;
    }
    case 'trap': {
      if (!(TRAP_SCENES as readonly string[]).includes(ex.scene)) errors.push(`la escena «${ex.scene}» no existe (valen: ${TRAP_SCENES.join(', ')})`);
      const slots = ex.code.match(/_{3,}/g)?.length ?? 0;
      if (slots !== 1) errors.push(`el código de una trampa lleva exactamente un hueco ___ (tiene ${slots})`);
      if (ex.options.length < 2) errors.push('una trampa necesita al menos 2 opciones');
      if (new Set(ex.options).size !== ex.options.length) errors.push('opciones repetidas');
      if (ex.options.some((o) => !o.trim() || o.includes('\n'))) errors.push('cada opción es un fragmento de una línea, no vacío');
      if (!Number.isInteger(ex.answer) || ex.answer < 0 || ex.answer >= ex.options.length)
        errors.push(`la respuesta ${ex.answer} no es una opción`);
      if (ex.outputs.length !== ex.options.length) errors.push(`hay ${ex.outputs.length} salidas para ${ex.options.length} opciones: va una por opción`);
      if (ex.outputs.some((o) => !o.trim())) errors.push('una salida de la consola está vacía');
      errors.push(...checkFeedback(ex.feedback, ex.options.length, ex.answer, 'feedback'));
      break;
    }
    case 'typing': {
      const t = ex.text;
      if (t.length === 0 || t.length > 400) errors.push('el texto a escribir tiene que tener entre 1 y 400 caracteres');
      if (!/^[\p{L}\p{N}\p{P}\p{S} \n]+$/u.test(t)) errors.push('el texto solo puede tener caracteres imprimibles, espacios y saltos de línea (sin tabulaciones)');
      if (/ \n| $|^\n|\n$/.test(t)) errors.push('sin espacios al final de una línea ni saltos de línea al principio o al final: no se ven y hay que escribirlos');
      if (!Number.isInteger(ex.targetWpm) || ex.targetWpm < 5 || ex.targetWpm > 150) errors.push('targetWpm va de 5 a 150');
      if (ex.minAccuracy !== undefined && !(ex.minAccuracy > 0 && ex.minAccuracy <= 1)) errors.push('minAccuracy va de 0 a 1');
      break;
    }
    case 'vim': {
      if (ex.target === undefined && ex.targetCursor === undefined) errors.push('un reto de Vim necesita una meta');
      const solutionKeys = keyCount(ex.solution);
      if (solutionKeys > ex.par) errors.push(`la solución usa ${solutionKeys} teclas y el par es ${ex.par}`);
      const start = new Vim(ex.start, ex.cursor ?? [0, 0]);
      if (vimGoalReached(start, ex)) errors.push('el reto ya está resuelto al empezar');
      const v = new Vim(ex.start, ex.cursor ?? [0, 0]);
      for (const k of parseKeys(ex.solution)) {
        if (!keyAllowed(v, ex, k)) {
          errors.push(`la solución usa la tecla ${JSON.stringify(k)}, que el reto no permite`);
          break;
        }
        v.feed(k);
      }
      if (!vimGoalReached(v, ex)) {
        errors.push(
          `la solución no llega a la meta: queda ${JSON.stringify(v.text)} con el cursor en [${v.cursor}] y modo ${v.mode}`,
        );
      }
      break;
    }
  }
  return errors;
}

/**
 * Una pregunta escrita sobre Vim cuyas respuestas son teclas (`dd`, `:wq`, `ZZ`): la consigna nombra Vim y ninguna
 * respuesta lleva espacios. Una respuesta en palabras («modo normal») no es una tecla, y ahí las mayúsculas no importan.
 */
function isVimKeysQuestion(ex: Exercise): ex is InputExercise {
  return ex.kind === 'input' && /\bvim\b/i.test(ex.prompt) && ex.answers.every((a) => !/\s/.test(a.trim()));
}

/** La retroalimentación por opción o por línea: claves que existen, que no son la respuesta, y textos no vacíos. */
function checkFeedback(fb: Record<string, string> | undefined, size: number, answer: number, field: string): string[] {
  if (fb === undefined) return [];
  const errors: string[] = [];
  for (const [key, text] of Object.entries(fb)) {
    const i = Number(key);
    if (!/^\d+$/.test(key) || String(i) !== key || i >= size) errors.push(`${field}: «${key}» no es un índice válido`);
    else if (i === answer) errors.push(`${field}: «${key}» es la respuesta correcta`);
    if (typeof text !== 'string' || !text.trim()) errors.push(`${field}: el texto de «${key}» está vacío`);
  }
  return errors;
}
