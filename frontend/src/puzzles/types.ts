// El contrato común de los puzzles: cada tipo (laberinto Vim, crucigrama de regex, tuberías de Bash, ramas de Git,
// carrera contra el fantasma, invernadero, fábrica, banco de pruebas, transmisiones, misterio SQL, autómatas, compuertas, maquetar, permisos, selectores, subredes, planificador, registros) trae su lista de puzzles y el
// componente que juega uno. La sección Puzzles los muestra todos igual y guarda el resultado; cada tipo solo sabe jugar el suyo.

import type { ReactElement } from 'react';

/** Los tipos de puzzle. Son parte de la clave del progreso guardado: no se renombran. */
export type PuzzleKindId = 'laberinto' | 'regex' | 'tuberias' | 'ramas' | 'fantasma' | 'invernadero' | 'fabrica' | 'banco' | 'transmisiones' | 'misterio' | 'automatas' | 'compuertas' | 'maquetar' | 'permisos' | 'selectores' | 'subredes' | 'planificador' | 'registros';

/** Lo mínimo de un puzzle. Cada tipo agrega sus datos. */
export interface PuzzleDef {
  /** Único dentro de su tipo, en kebab-case. Es parte de la clave del progreso guardado: no se renombra. */
  id: string;
  title: string;
  /** 1 fácil, 2 medio, 3 difícil. */
  difficulty: 1 | 2 | 3;
  /**
   * El día en que se abre (`AAAA-MM-DD`, hora local), si no está abierto desde el comienzo: las Transmisiones salen una
   * por día, del 1 al 12 de diciembre. Antes de esa fecha se ve en el índice pero no se juega.
   */
  opensOn?: string;
}

/** Cómo salió un puzzle resuelto. */
export interface PuzzleResult {
  /** 3 = perfecto (dentro del par, sin errores…); cada tipo define su regla y la dice en `detail`. */
  stars: 1 | 2 | 3;
  /** Una línea para el jugador: «12 teclas (par 10)», «sin pistas», «41 PPM, le ganaste al fantasma». */
  detail: string;
}

export interface PuzzleProps<P extends PuzzleDef> {
  puzzle: P;
  /**
   * Se llama al resolverlo. Si el componente deja volver a jugarlo sin desmontarse (una revancha, un reinicio), puede
   * llamarse otra vez cada vez que se vuelve a resolver, con el resultado de esa vuelta: la sección se queda con las
   * mejores estrellas y no da XP dos veces por lo mismo. Nunca se llama más de una vez por la misma vuelta.
   */
  onSolved: (result: PuzzleResult) => void;
}

export interface PuzzleKind<P extends PuzzleDef = PuzzleDef> {
  id: PuzzleKindId;
  /** «Laberinto Vim», «Crucigrama de regex»… */
  name: string;
  /** Una frase: qué se hace y qué se practica. */
  tagline: string;
  /** Cómo se juega, en mini-markdown (ver ui/Markdown.tsx): se muestra antes del primer puzzle y se puede reabrir. */
  howTo: string;
  puzzles: P[];
  // Como método y no como propiedad: así un `PuzzleKind<LaberintoDef>` cabe en una lista `PuzzleKind[]` (TypeScript
  // compara los parámetros de los métodos sin exigir que el `puzzle` sea exactamente el mismo tipo).
  Component(props: PuzzleProps<P>): ReactElement;
}
