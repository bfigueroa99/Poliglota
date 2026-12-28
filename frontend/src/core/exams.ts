// Los registros de la certificación de cada pista: el examen (su mejor nota y cuándo se rindió) y el certificado
// reclamado (con el nombre que lleva). Sin React ni almacenamiento; sin depender de game.ts, que los fusiona entre
// dispositivos. Qué pide una certificación y cómo se arma el examen está en certification.ts.

/** El examen de la certificación de una pista. */
export interface ExamRecord {
  /** La mejor nota: preguntas que salieron bien. */
  best: number;
  /** De cuántas preguntas era el examen de esa mejor nota. */
  total: number;
  /** El último día (`AAAA-MM-DD`) en que se rindió: reprobado, se vuelve a rendir otro día. */
  lastDay: string;
  /** Cuándo se aprobó la primera vez (fecha y hora ISO). */
  passedAt?: string;
}

/** Un certificado reclamado. */
export interface CertificateRecord {
  /** Cuándo se reclamó (fecha y hora ISO): la fecha del certificado. */
  at: string;
  /** El nombre que lleva, elegido por el jugador. */
  name: string;
}

/** Preguntas del examen y cuántas tienen que salir bien: 90 %, como un quiz de 18 de 20. */
export const EXAM_SIZE = 20;
export const EXAM_PASS = 18;
/** Textos de mecanografía en un examen, como mucho: cada uno toma un par de minutos. */
export const EXAM_MAX_TYPING = 5;
/** XP al aprobar el examen por primera vez (además de la de cada pregunta que salió bien, como una práctica). */
export const EXAM_PASS_XP = 100;

/** El largo de un nombre en el certificado. Lo mismo valida el servidor (progress/validation.py). */
export const NAME_MIN = 2;
export const NAME_MAX = 60;

/** Lo que se aprueba con un examen de `total` preguntas: el 90 %, redondeado hacia arriba (18 de 20). */
export function passMark(total: number): number {
  return Math.ceil((total * EXAM_PASS) / EXAM_SIZE);
}

/**
 * El nombre para el certificado, limpio: sin espacios de sobra ni caracteres de control. Null si no sirve (muy corto o
 * muy largo). El servidor rechaza lo mismo.
 */
export function cleanName(raw: string): string | null {
  // eslint-disable-next-line no-control-regex
  // Sin sustitutos sueltos de UTF-16 (con `u`, el rango atrapa solo los que no forman par): el servidor no los puede
  // guardar (UNSTORABLE en progress/validation.py) y rechazaría el progreso entero.
  const name = raw
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, '')
    .replace(/[\ud800-\udfff]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  // En caracteres, como `len` en el servidor: `length` cuenta un emoji o «𠮷» como dos.
  const chars = [...name].length;
  return chars >= NAME_MIN && chars <= NAME_MAX ? name : null;
}

/** Junta los exámenes de dos dispositivos: la mejor nota, el último día rendido y la primera vez aprobado. */
export function mergeExams(a: Record<string, ExamRecord> | undefined, b: Record<string, ExamRecord> | undefined): Record<string, ExamRecord> {
  const out: Record<string, ExamRecord> = { ...b };
  for (const [id, ra] of Object.entries(a ?? {})) {
    const rb = out[id];
    if (!rb) {
      out[id] = ra;
      continue;
    }
    // La mejor nota por proporción: los dos exámenes pueden haber tenido otro largo.
    const better = ra.best * rb.total > rb.best * ra.total ? ra : rb;
    const merged: ExamRecord = { best: better.best, total: better.total, lastDay: ra.lastDay > rb.lastDay ? ra.lastDay : rb.lastDay };
    const passed = [ra.passedAt, rb.passedAt].filter((d): d is string => !!d).sort()[0];
    if (passed) merged.passedAt = passed;
    out[id] = merged;
  }
  return out;
}

/** Junta los certificados de dos dispositivos: de cada pista, el reclamado primero (con su nombre). */
export function mergeCertificates(
  a: Record<string, CertificateRecord> | undefined,
  b: Record<string, CertificateRecord> | undefined,
): Record<string, CertificateRecord> {
  const out: Record<string, CertificateRecord> = { ...b };
  for (const [id, ra] of Object.entries(a ?? {})) {
    const rb = out[id];
    out[id] = !rb || ra.at < rb.at ? ra : rb;
  }
  return out;
}
