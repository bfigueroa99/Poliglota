// El camino recomendado del inicio: un orden para hacer todas las pistas, en etapas. Cada pista va después de lo que
// supone: sus ejemplos están escritos en un lenguaje (Algoritmos y Matemáticas en Python, Sistemas operativos en C,
// Redes y Git en Bash, Sistemas distribuidos en Go, React en JavaScript), o se apoya en otra pista (Bases de datos en SQL,
// Seguridad en Redes y en Desarrollo web, React en el DOM y los eventos de Desarrollo web). Es una recomendación: todas las pistas siguen abiertas. El orden de la app (`order.json`) no
// cambia, porque también lo usan el backend y el turno de la pista del reto del día.
// Una pista nueva se suma aquí también: una prueba (path.test.ts) revisa que el camino nombre todas (ver «Sumar una
// pista» en docs/CONTENIDO.md).
//
// Las herramientas (mecanografía, Vim, la terminal) son destrezas: rinden más en ratos cortos repartidos en los días
// que todas de una vez, y no son lo que suponen las demás pistas. Por eso su etapa es de **hábito**: se hacen sus bases
// (el primer mundo de cada una) y después el camino sigue con Programar, y la herramienta que va más atrás queda como
// calentamiento en paralelo. El resto de las etapas va en orden, porque cada una supone las anteriores. Dentro de un
// nivel no se mezclan pistas: eso lo hacen el repaso espaciado y el reto del día, con lo ya aprendido.

export interface PathStage {
  id: string;
  title: string;
  /** Por qué va en ese lugar, en una frase. */
  why: string;
  tracks: readonly string[];
  /** Destrezas que se practican en paralelo después de sus bases (ver arriba). Solo la primera etapa. */
  habit?: boolean;
}

export const PATH: readonly PathStage[] = [
  {
    id: 'herramientas',
    title: 'Herramientas',
    why: 'Escribir sin mirar el teclado, editar con Vim y moverte por la terminal: haz sus bases y sigue practicándolas un rato cada día.',
    tracks: ['mecanografia', 'vim', 'bash'],
    habit: true,
  },
  {
    id: 'programar',
    title: 'Programar',
    why: 'Python para aprender a pensar como programador; JavaScript y TypeScript, el lenguaje de la web; Java, el de los primeros ramos de informática; Kotlin, que escribe lo mismo más corto en la misma JVM; y Git, para guardar cada versión de tu trabajo y compartirlo.',
    tracks: ['python', 'javascript', 'typescript', 'java', 'kotlin', 'git'],
  },
  {
    id: 'fundamentos',
    title: 'Fundamentos',
    why: 'La matemática y los algoritmos que usa quien programa, con ejemplos en Python.',
    tracks: ['matematicas', 'algoritmos'],
  },
  {
    id: 'datos',
    title: 'Datos',
    why: 'Preguntarles cosas a tus datos con SQL y entender qué pasa detrás de cada consulta; después, PostgreSQL, la base que vas a encontrar en el trabajo; y con Python, NumPy para calcular, pandas para las tablas y Matplotlib para verlas.',
    tracks: ['sql', 'bases-de-datos', 'postgresql', 'numpy', 'pandas', 'matplotlib'],
  },
  {
    id: 'maquina',
    title: 'La máquina por dentro',
    why: 'C y la memoria, y C++, que la cuida con clases; el procesador, el sistema operativo y Linux, que lo pone en práctica; después Rust, que hace lo mismo sin miedo, y Rattle, que además lo demuestra.',
    tracks: ['c', 'cpp', 'arquitectura', 'sistemas-operativos', 'linux', 'rust', 'rattle'],
  },
  {
    id: 'red',
    title: 'Redes',
    why: 'Cómo viaja un mensaje y cómo trabajan juntas muchas máquinas; Go se hizo para eso.',
    tracks: ['redes', 'go', 'sistemas-distribuidos'],
  },
  {
    id: 'construir',
    title: 'Construir software',
    why: 'La web: HTML y CSS, interfaces con React, y el servidor con Node.js, Next.js o Django; pantallas que se entienden, el trabajo en equipo, empaquetarlo con Docker, orquestarlo con Kubernetes, llevarlo a producción, también en AWS, y protegerlo.',
    tracks: [
      'html-css', 'desarrollo-web', 'react', 'nodejs', 'nextjs', 'django', 'ihc', 'ingenieria-de-software', 'docker', 'kubernetes', 'nube-y-devops',
      'aws', 'seguridad',
    ],
  },
  {
    id: 'especialidades',
    title: 'Especialidades',
    why: 'Qué puede calcular una máquina, cómo se traduce tu código, cómo se dibuja y cómo se programan las cosas.',
    tracks: ['teoria-de-la-computacion', 'compiladores', 'computacion-grafica', 'sistemas-embebidos'],
  },
  {
    id: 'ia',
    title: 'IA y oficio',
    why: 'Cómo aprende una máquina, y cómo hacerlo tú con scikit-learn y PyTorch; cómo usar asistentes y agentes con criterio, cómo construirlos y el impacto de lo que construyes.',
    tracks: ['aprendizaje-automatico', 'scikit-learn', 'pytorch', 'ia', 'asistentes-ia', 'ingenieria-de-agentes', 'etica-y-profesion'],
  },
];

/** La etapa del final para las pistas que el camino no nombra (una que llegó del servidor y la app no conoce). */
export const EXTRA_STAGE: Omit<PathStage, 'tracks'> = {
  id: 'mas',
  title: 'Y además',
  why: 'Pistas nuevas que todavía no tienen su lugar en el camino.',
};

export interface PathStageOf<T> extends Omit<PathStage, 'tracks'> {
  tracks: T[];
}

/** Las etapas con las pistas que hay, en el orden del camino y sin las etapas vacías. */
export function pathStages<T extends { id: string }>(tracks: readonly T[]): PathStageOf<T>[] {
  const byId = new Map(tracks.map((t) => [t.id, t]));
  const named = new Set(PATH.flatMap((s) => s.tracks));
  const stages: PathStageOf<T>[] = PATH.map(({ tracks: ids, ...stage }) => ({
    ...stage,
    tracks: ids.flatMap((id) => byId.get(id) ?? []),
  }));
  stages.push({ ...EXTRA_STAGE, tracks: tracks.filter((t) => !named.has(t.id)) });
  return stages.filter((s) => s.tracks.length > 0);
}

/** Lo que el camino necesita saber de cada pista para recomendar. */
export interface PathTrackState {
  id: string;
  finished: boolean;
  /** Su primer mundo está terminado. */
  basesDone: boolean;
  /** La parte hecha, de 0 a 1. */
  share: number;
}

/**
 * Qué sigue en el camino: `main`, la pista que toca, y `warmup`, la herramienta para calentar en paralelo. Primero las
 * bases de cada herramienta, en orden; después, la primera pista sin terminar de las demás etapas, con la herramienta
 * que va más atrás como calentamiento. Sin nada más que hacer, la herramienta que queda pasa a ser lo que toca.
 */
export function recommendOnPath(stages: readonly { habit?: boolean; tracks: readonly PathTrackState[] }[]): { main?: string; warmup?: string } {
  const habits = stages.filter((s) => s.habit).flatMap((s) => s.tracks);
  const rest = stages.filter((s) => !s.habit).flatMap((s) => s.tracks);
  const bases = habits.find((t) => !t.finished && !t.basesDone);
  if (bases) return { main: bases.id };
  const pending = habits.filter((t) => !t.finished);
  const behind = pending.reduce<PathTrackState | undefined>((a, t) => (a === undefined || t.share < a.share ? t : a), undefined);
  const main = rest.find((t) => !t.finished);
  if (!main) return behind ? { main: behind.id } : {};
  return behind ? { main: main.id, warmup: behind.id } : { main: main.id };
}
