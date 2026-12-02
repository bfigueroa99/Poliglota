// El camino recomendado del inicio: un orden para hacer todas las pistas, en etapas. Cada pista va después de lo que
// supone: sus ejemplos están escritos en un lenguaje (Algoritmos y Matemáticas en Python, Sistemas operativos en C,
// Redes en Bash, Sistemas distribuidos en Go), o se apoya en otra pista (Bases de datos en SQL, Seguridad en Redes y
// en Desarrollo web). Es una recomendación: todas las pistas siguen abiertas. El orden de la app (`order.json`) no
// cambia, porque también lo usan el backend y el turno de la pista del reto del día.
// Una pista nueva se suma aquí también: una prueba (path.test.ts) revisa que el camino nombre todas.

export interface PathStage {
  id: string;
  title: string;
  /** Por qué va en ese lugar, en una frase. */
  why: string;
  tracks: readonly string[];
}

export const PATH: readonly PathStage[] = [
  {
    id: 'herramientas',
    title: 'Herramientas',
    why: 'Escribir sin mirar el teclado, editar con Vim y moverte por la terminal: lo vas a usar en todas las demás.',
    tracks: ['mecanografia', 'vim', 'bash'],
  },
  {
    id: 'programar',
    title: 'Programar',
    why: 'Python para aprender a pensar como programador; JavaScript y TypeScript, el lenguaje de la web.',
    tracks: ['python', 'javascript', 'typescript'],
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
    why: 'Preguntarles cosas a tus datos con SQL y entender qué pasa detrás de cada consulta.',
    tracks: ['sql', 'bases-de-datos'],
  },
  {
    id: 'maquina',
    title: 'La máquina por dentro',
    why: 'C y la memoria, el procesador y el sistema operativo; después Rust, que hace lo mismo sin miedo.',
    tracks: ['c', 'arquitectura', 'sistemas-operativos', 'rust'],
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
    why: 'La web, pantallas que se entienden, el trabajo en equipo, llevarlo a producción y protegerlo.',
    tracks: ['desarrollo-web', 'ihc', 'ingenieria-de-software', 'nube-y-devops', 'seguridad'],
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
    why: 'Cómo aprende una máquina, cómo usar agentes con criterio y el impacto de lo que construyes.',
    tracks: ['aprendizaje-automatico', 'ia', 'etica-y-profesion'],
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
