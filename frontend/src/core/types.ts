// El modelo del contenido: pistas (un lenguaje o herramienta), mundos, niveles y ejercicios.
// Todo el contenido vive en `src/content/<pista>.ts` como datos, para que sumar un lenguaje no toque la app.

/** Posición en un buffer: fila y columna, desde 0. */
export type Pos = [row: number, col: number];

interface ExerciseBase {
  /** La consigna, en una o dos frases. Admite el mini-markdown de `Markdown.tsx`. */
  prompt: string;
  /** Por qué la respuesta es esa. Se muestra siempre después de responder, acierte o no. */
  explain: string;
  /** Una pista opcional, que el jugador puede pedir antes de responder. */
  hint?: string;
}

/** Elegir una opción. */
export interface ChoiceExercise extends ExerciseBase {
  kind: 'choice';
  /** Código que acompaña a la pregunta (por ejemplo, "¿qué imprime esto?"). */
  code?: string;
  options: string[];
  /** Índice de la opción correcta. */
  answer: number;
  /** Explicaciones propias de las opciones equivocadas (clave: el índice, como texto), para el error típico. */
  feedback?: Record<string, string>;
}

/** Escribir la respuesta: completar un hueco, predecir la salida o nombrar un comando. */
export interface InputExercise extends ExerciseBase {
  kind: 'input';
  /** Código con el hueco marcado como `___`. */
  code?: string;
  /** Respuestas aceptadas. Se comparan sin importar espacios alrededor de símbolos ni mayúsculas. */
  answers: string[];
  placeholder?: string;
  /** Si las mayúsculas importan (por ejemplo, `G` y `g` en Vim). */
  caseSensitive?: boolean;
}

/** Ordenar líneas de código. `lines` va en el orden correcto; la app las baraja. */
export interface OrderExercise extends ExerciseBase {
  kind: 'order';
  lines: string[];
}

/** Encontrar la línea con el error. */
export interface BugExercise extends ExerciseBase {
  kind: 'bug';
  code: string[];
  /** Índice de la línea con el error. */
  answer: number;
  /** Explicaciones propias de las líneas equivocadas (clave: el índice, como texto). */
  lineFeedback?: Record<string, string>;
}

/** Un reto en el editor Vim de la app: dejar el texto como `target`, el cursor en `targetCursor`, o ambos. */
export interface VimExercise extends ExerciseBase {
  kind: 'vim';
  /** Texto inicial; las líneas van separadas por `\n`. */
  start: string;
  /** Dónde empieza el cursor. Por omisión, [0, 0]. */
  cursor?: Pos;
  /** El texto al que hay que llegar. */
  target?: string;
  /** Dónde tiene que quedar el cursor. */
  targetCursor?: Pos;
  /** Teclas para la puntuación máxima. Debe ser al menos el largo de `solution`. */
  par: number;
  /** Una solución de referencia, en notación de Vim: `ciwhola<Esc>`, `<C-r>`, `<CR>`. Los tests la ejecutan. */
  solution: string;
  /**
   * Si está, en modo normal y visual solo se aceptan estas teclas (más Esc y los argumentos de f, t, r…).
   * Sirve para que el reto practique lo que enseña: con `['h','j','k','l']`, nada de saltar con `w`.
   */
  allowed?: string[];
}

/**
 * Mecanografía: tipear un texto tal cual. Una tecla equivocada cuenta como error y no avanza, así que se
 * termina siempre con el texto correcto; las estrellas dependen de la velocidad y la precisión.
 */
export interface TypingExercise extends ExerciseBase {
  kind: 'typing';
  /** El texto a tipear (los saltos de línea se tipean con Enter). Sin tabulaciones. */
  text: string;
  /** Palabras por minuto (contadas como 5 caracteres) para la puntuación máxima. */
  targetWpm: number;
  /** Precisión mínima para la puntuación máxima, de 0 a 1. Por omisión, 0.95. */
  minAccuracy?: number;
}

/**
 * Las escenas de las trampas: dónde está Termi y qué le pasa si el código falla. Cada una se dibuja y se anima en
 * `exercises/TrapScene.tsx`. Son parte del contenido guardado: no se renombran.
 */
export const TRAP_SCENES = ['puente', 'laser', 'esclusa', 'reactor', 'compactadora', 'teletransporte'] as const;
export type TrapScene = (typeof TRAP_SCENES)[number];

/**
 * Una trampa: Termi está en peligro y el código con que va a salir tiene un hueco (`___`). El jugador elige qué va en
 * el hueco y, al comprobar, Termi corre esa elección: con la correcta se salva; con otra, la trampa se activa y la
 * consola muestra qué hizo el código de verdad. Es la versión con consecuencias de «encuentra el error».
 */
export interface TrapExercise extends ExerciseBase {
  kind: 'trap';
  scene: TrapScene;
  /** El código que corre Termi, con un solo hueco `___`. */
  code: string;
  /** Lo que puede ir en el hueco: fragmentos de una línea. */
  options: string[];
  /** Índice de la opción que salva a Termi. */
  answer: number;
  /**
   * Lo que muestra la consola al correr cada opción, en el orden de `options`: qué valor salió y por qué
   * («ruta = None: .sort() ordena en el lugar y devuelve None»). La app le antepone ✓ o ✗.
   */
  outputs: string[];
  /** Explicaciones propias de las opciones equivocadas (clave: el índice, como texto). */
  feedback?: Record<string, string>;
}

export type Exercise = ChoiceExercise | InputExercise | OrderExercise | BugExercise | VimExercise | TypingExercise | TrapExercise;

export interface Level {
  /** Único dentro de la pista. Es parte de la clave del progreso guardado: no se renombra. */
  id: string;
  title: string;
  /** La lección que se lee antes de los ejercicios, en mini-markdown. */
  lesson: string;
  exercises: Exercise[];
  /** Nivel jefe: cierra un mundo, es más largo y da un logro. */
  boss?: boolean;
}

export interface World {
  id: string;
  title: string;
  description: string;
  levels: Level[];
}

export interface Track {
  /** Único. Es parte de la clave del progreso guardado: no se renombra. */
  id: string;
  name: string;
  /** Una o dos letras para el icono de la pista. */
  glyph: string;
  /** Color de la pista, en hex. */
  color: string;
  tagline: string;
  /** Lenguaje para resaltar el código de la pista. */
  syntax: SyntaxId;
  /**
   * La sección del inicio en que aparece (`src/content/areas.ts`). Las semillas y el servidor siempre la mandan; si
   * falta (un índice guardado de antes de que existiera), la pista va con los lenguajes.
   */
  area?: TrackArea;
  worlds: World[];
}

/** Herramientas (Vim, mecanografía, IA), lenguajes de programación y las áreas de las ciencias de la computación. */
export type TrackArea = 'tools' | 'languages' | 'computing';

export type SyntaxId =
  | 'vim'
  | 'rust'
  | 'python'
  | 'javascript'
  | 'typescript'
  | 'go'
  | 'c'
  | 'sql'
  | 'bash'
  | 'java'
  | 'plain';

// ── Índice liviano ────────────────────────────────────────────────────────────
// Para el inicio, el mapa, el perfil y los logros alcanza con ids, títulos y cuántos ejercicios hay: la app
// arranca con este índice y carga cada pista completa recién al jugarla.

export interface LevelSummary {
  id: string;
  title: string;
  boss?: boolean;
  exerciseCount: number;
}

export interface WorldSummary {
  id: string;
  title: string;
  description: string;
  levels: LevelSummary[];
}

export interface TrackSummary extends Omit<Track, 'worlds'> {
  worlds: WorldSummary[];
}

/** Lo mínimo para contar y desbloquear niveles: sirve tanto una pista completa como su resumen. */
export interface TrackLike {
  id: string;
  worlds: { levels: { id: string; title: string; boss?: boolean }[] }[];
}
