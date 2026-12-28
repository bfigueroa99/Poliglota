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
  /**
   * Respuestas aceptadas. Se comparan sin importar espacios alrededor de símbolos ni mayúsculas; en una respuesta de
   * solo palabras de una pista de prosa, tampoco el punto final que pone el teclado del teléfono (`checkInput`).
   */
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

/** Arreglar el error: encontrar la línea y escribirla corregida (#311). */
export interface FixExercise extends ExerciseBase {
  kind: 'fix';
  code: string[];
  /** Índice de la línea con el error. */
  answer: number;
  /** Las correcciones aceptadas de esa línea. Se comparan como un `input` (`checkFix`), pero las mayúsculas importan. */
  answers: string[];
  /** Como en `bug`. */
  lineFeedback?: Record<string, string>;
}

/**
 * Emparejar: unir cada texto de la izquierda con su pareja de la derecha (#439). `pairs` va en el orden correcto; la
 * app baraja cada columna por su lado. Se responde con todos los pares unidos y se corrige entero, como `order`.
 */
export interface MatchExercise extends ExerciseBase {
  kind: 'match';
  /** De 3 a 5 pares [izquierda, derecha]. Ningún texto se repite en su columna: dos pares serían intercambiables. */
  pairs: [string, string][];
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
 * Las escenas de las trampas: dónde está Peuco y qué le pasa si el código falla. Cada una se dibuja y se anima en
 * `exercises/TrapScene.tsx`. Son parte del contenido guardado: no se renombran.
 */
export const TRAP_SCENES = ['puente', 'laser', 'esclusa', 'reactor', 'compactadora', 'teletransporte'] as const;
export type TrapScene = (typeof TRAP_SCENES)[number];

/**
 * Una trampa: Peuco está en peligro y el código con que va a salir tiene un hueco (`___`). El jugador elige qué va en
 * el hueco y, al comprobar, Peuco corre esa elección: con la correcta se salva; con otra, la trampa se activa y la
 * consola muestra qué hizo el código de verdad. Es la versión con consecuencias de «encuentra el error».
 */
export interface TrapExercise extends ExerciseBase {
  kind: 'trap';
  scene: TrapScene;
  /** El código que corre Peuco, con un solo hueco `___`. */
  code: string;
  /** Lo que puede ir en el hueco: fragmentos de una línea. */
  options: string[];
  /** Índice de la opción que salva a Peuco. */
  answer: number;
  /**
   * Lo que muestra la consola al correr cada opción, en el orden de `options`: qué valor salió y por qué
   * («ruta = None: .sort() ordena en el lugar y devuelve None»). La app le antepone ✓ o ✗.
   */
  outputs: string[];
  /** Explicaciones propias de las opciones equivocadas (clave: el índice, como texto). */
  feedback?: Record<string, string>;
}

export type Exercise = ChoiceExercise | InputExercise | OrderExercise | BugExercise | FixExercise | MatchExercise | VimExercise | TypingExercise | TrapExercise;

export interface Level {
  /** Único dentro de la pista. Es parte de la clave del progreso guardado: no se renombra. */
  id: string;
  title: string;
  /** La lección que se lee antes de los ejercicios, en mini-markdown. */
  lesson: string;
  /**
   * La animación de la lección: la idea en movimiento, para entenderla con solo mirarla (`ui/demo/`). Las semillas la
   * traen en todos los niveles; es opcional para un servidor con contenido de antes de que existiera.
   */
  demo?: Demo;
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

/**
 * Los lenguajes que sabe resaltar la app (Code.tsx). Una pista de un lenguaje nuevo lo suma aquí, en Code.tsx, en
 * SYNTAXES de backend/content/demo_rules.py y en Track.Syntax (backend/content/models.py, con su migración): una prueba
 * de cada lado revisa que las listas coincidan.
 */
export const SYNTAXES = ['vim', 'rust', 'rattle', 'antt', 'python', 'javascript', 'typescript', 'go', 'c', 'cpp', 'sql', 'bash', 'java', 'kotlin', 'dockerfile', 'yaml', 'plain'] as const;
export type SyntaxId = (typeof SYNTAXES)[number];

// ── Animaciones de las lecciones ─────────────────────────────────────────────
// Una escena que se reproduce sola, paso a paso: en cada paso pasa algo (una tecla, una línea que corre, un mensaje que
// viaja) y una frase corta (`say`) dice qué pasó. Hay seis escenas; la lección elige la que muestra mejor su idea. Cómo
// se escriben: docs/CONTENIDO.md, «La animación». Las revisa `validateDemo` (content/validate.ts).

/** Lo que tiene todo paso: la frase que lo acompaña, en mini-markdown de una línea (`código`, **negrita**, [[tecla]]). */
export interface DemoStepBase {
  say: string;
}

/** El editor Vim de la app teclea cada paso con el mismo motor de los retos: lo que se ve es lo que hace Vim. */
export interface VimDemo {
  kind: 'vim';
  start: string;
  /** Dónde empieza el cursor. Por omisión, [0, 0]. */
  cursor?: Pos;
  steps: (DemoStepBase & {
    /** Las teclas del paso, en notación de Vim (`dw`, `ciwhola<Esc>`). Sin teclas, el paso solo muestra el estado. */
    keys?: string;
  })[];
}

/** El teclado de la pantalla tipea el texto de cada paso y marca con qué dedo va cada tecla. */
export interface TypingDemo {
  kind: 'typing';
  steps: (DemoStepBase & { text: string })[];
}

/** Un programa que corre paso a paso: la línea que se ejecuta, las variables que cambian y lo que imprime. */
export interface CodeDemo {
  kind: 'code';
  code: string;
  /** Con qué se resalta. Por omisión, el lenguaje de la pista. */
  syntax?: SyntaxId;
  steps: (DemoStepBase & {
    /** La línea que se ejecuta en este paso, desde 1. */
    line?: number;
    /** Un trozo de esa línea para destacar (lo que se evalúa ahora). */
    hi?: string;
    /** Variables que toman un valor en este paso (siguen a la vista en los que vienen); `null` la quita. */
    vars?: Record<string, string | null>;
    /** Lo que se imprime en este paso: se suma a la consola. */
    out?: string;
    /** Un error (de compilación o en ejecución): se suma a la consola, en rojo. */
    err?: string;
  })[];
}

/** Una terminal: en cada paso se escribe un comando y aparece lo que responde. */
export interface TerminalDemo {
  kind: 'terminal';
  /** Lo que va antes de cada comando. Por omisión, `$`. */
  prompt?: string;
  steps: (DemoStepBase & { cmd?: string; out?: string })[];
}

/** Una tabla con nombre, como la mostraría una base de datos. */
export interface DemoTable {
  name?: string;
  columns: string[];
  rows: string[][];
}

/** Una tabla (y, arriba, la consulta o el código que la usa): cada paso destaca filas o columnas, o la cambia. */
export interface TableDemo {
  kind: 'table';
  code?: string;
  syntax?: SyntaxId;
  table: DemoTable;
  steps: (DemoStepBase & {
    /** La línea del código que corresponde a este paso, desde 1. */
    line?: number;
    /** Desde este paso se ve esta tabla (el resultado de la consulta, otra tabla, la misma cambiada). */
    table?: DemoTable;
    /** Las filas que se destacan (desde 0); las demás se atenúan. */
    rows?: number[];
    /** Las columnas que se destacan (desde 0). */
    cols?: number[];
  })[];
}

export const BOARD_SHAPES = ['box', 'round', 'cell', 'tag', 'note'] as const;
export type BoardShape = (typeof BOARD_SHAPES)[number];

/** Una pieza del tablero, en una cuadrícula: `x` e `y` son columna y fila (pueden ser medias, como 1.5). */
export interface BoardNode {
  id: string;
  label: string;
  x: number;
  y: number;
  /** box (por omisión): un recuadro; round: un círculo (un estado, un nodo); cell: una casilla de arreglo o memoria;
   *  tag: una etiqueta chica (un puntero, un índice); note: una tarjeta de texto. */
  shape?: BoardShape;
  /** Ancho en columnas. Por omisión, 1. */
  w?: number;
  /** Si empieza oculta: aparece con `show`. */
  hidden?: boolean;
}

export interface BoardEdge {
  from: string;
  to: string;
  /** Para nombrarla en los pasos (`on`, `show`, `hide`…). */
  id?: string;
  label?: string;
  /** La punta de la flecha: hacia `to` (por omisión), en los dos extremos o sin punta. */
  dir?: 'to' | 'both' | 'none';
  dashed?: boolean;
  hidden?: boolean;
}

/** Un mensaje que viaja de una pieza a otra durante un paso. */
export interface BoardSend {
  from: string;
  to: string;
  label?: string;
}

/** Un tablero de piezas y flechas: estructuras de datos, redes, autómatas, flujos, decisiones. */
export interface BoardDemo {
  kind: 'board';
  nodes: BoardNode[];
  edges?: BoardEdge[];
  steps: (DemoStepBase & {
    // Lo que cambia el tablero queda para los pasos que siguen:
    /** Nuevos textos de piezas (id → texto). */
    set?: Record<string, string>;
    /** Piezas que se mueven a otra casilla (id → [x, y]). */
    move?: Record<string, [number, number]>;
    /** Piezas o flechas que aparecen o desaparecen. */
    show?: string[];
    hide?: string[];
    // Lo que se destaca vale solo en este paso:
    /** Piezas o flechas activas (el color del acento), bien (verde), mal (rojo) o atenuadas. */
    on?: string[];
    good?: string[];
    bad?: string[];
    dim?: string[];
    /** Mensajes que viajan en este paso. */
    send?: BoardSend[];
  })[];
}

export type Demo = VimDemo | TypingDemo | CodeDemo | TerminalDemo | TableDemo | BoardDemo;
export type DemoKind = Demo['kind'];
export const DEMO_KINDS: readonly DemoKind[] = ['vim', 'typing', 'code', 'terminal', 'table', 'board'];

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
