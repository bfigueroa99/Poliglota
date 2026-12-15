// Lo que un puzzle le pide al mundo 3D, sin GPU ni DOM: una lista de piezas con una clave estable cada una. Cada
// puzzle arma la suya con una función pura (su `escena3d.ts`) a partir de su estado, y el motor (motor.ts) la dibuja:
// cuando llega otra escena, cada pieza va de donde estaba a donde la ponen (por su clave), las nuevas crecen y las que
// faltan se encogen. Así el puzzle no sabe nada de animar y las pruebas leen la escena como datos.

export type Vec3 = readonly [number, number, number];

/**
 * Las mallas, todas generadas por código (mallas.ts). Salvo `plano`, apoyan en y = 0 y caben en un cubo de 1 centrado
 * en x y z: escalar una pieza la estira desde el piso.
 */
export type MallaId =
  | 'caja' // cubo de bordes redondeados
  | 'cilindro' // eje vertical
  | 'esfera'
  | 'cono'
  | 'moneda' // disco de pie, de cara al eje z
  | 'anillo' // toro de pie, de cara al eje z
  | 'roca' // piedra irregular de caras planas
  | 'diamante' // octaedro
  | 'prisma' // prisma de seis caras
  | 'fantasma' // cúpula con el borde ondulado
  | 'plano'; // cuadrado acostado en y = 0, de cara arriba: el piso y los glifos

export const MALLAS: readonly MallaId[] = ['caja', 'cilindro', 'esfera', 'cono', 'moneda', 'anillo', 'roca', 'diamante', 'prisma', 'fantasma', 'plano'];

/** Cómo se pinta la superficie, además del color. */
export type Material =
  | 'liso'
  | 'suelo' // la grilla de la cubierta, que se desvanece en la niebla
  | 'cinta' // galones que corren por la cara de arriba hacia +x (con el giro de la pieza)
  | 'agua' // un brillo que ondula
  | 'halo'; // luz propia que se apaga hacia el borde del disco, mezclada con su alfa (un resplandor en el piso)

export const MATERIALES: readonly Material[] = ['liso', 'suelo', 'cinta', 'agua', 'halo'];

/** Movimiento propio de una pieza, aunque la escena no cambie. Con movimiento reducido no corre. */
export type Anim = 'gira' | 'flota' | 'late' | 'mece' | 'prensa';

export interface Pieza {
  /** Estable entre escenas: con la misma clave, el motor anima del valor anterior al nuevo. */
  clave: string;
  malla: MallaId;
  pos: Vec3;
  /** Por eje, o un número para los tres. 1 por omisión. */
  escala?: Vec3 | number;
  /** Giro alrededor del eje vertical, en radianes. */
  giro?: number;
  /** Inclinación alrededor del eje x de la pieza, en radianes, desde su base. */
  inclina?: number;
  /** `#rrggbb` o un token de color del tema sin los guiones (`vim-yellow`): el motor lo lee del CSS. */
  color: string;
  /** Multiplica el color: menos de 1 lo oscurece. */
  tono?: number;
  /** Luz propia (0 nada). */
  brillo?: number;
  /** Menos de 1 la vuelve translúcida (el fantasma). */
  alfa?: number;
  /** Solo con la malla `plano`: el carácter que lleva escrito. */
  glifo?: string;
  material?: Material;
  /** Con `cinta`, si los galones corren. */
  corre?: boolean;
  anim?: Anim;
  /**
   * Las piezas de una misma cosa (un cuerpo y sus ojos) comparten la fase de su animación con esta clave: cada una
   * con la suya, al flotar se separaban.
   */
  grupo?: string;
  /** Al cambiar de lugar, salta en arco (un movimiento de Vim que vuela por encima) en vez de deslizarse. */
  salto?: boolean;
  /** Al cambiar de lugar, gira para mirar hacia donde va (el bot). */
  orienta?: boolean;
  /** Si echa sombra. Por omisión sí, salvo los planos y lo translúcido. */
  sombra?: boolean;
  /** Si tapa lo que está detrás: lo usan las pruebas de legibilidad (camara.ts, `tapados`). */
  solido?: boolean;
}

/** Algo que pasa una vez: el motor lo dispara la primera vez que ve su clave. */
export interface Efecto {
  clave: string;
  /** `choque`: un golpe que sacude la cámara; `chispas`: saltan y caen; `gotas`: caen desde arriba hasta `pos` y se apagan. */
  tipo: 'choque' | 'chispas' | 'gotas';
  pos: Vec3;
  color: string;
  /** Para las gotas: la altura de la que caen (por omisión, medio casillero sobre `pos`). */
  desde?: number;
}

export interface Escena {
  /** El tablero, en casillas: el motor encuadra la cámara para que quepa entero. */
  ancho: number;
  fondo: number;
  /** Qué tablero es (otro puzzle, otro mundo): si cambia, o cambia el tamaño, lo anterior sale de una vez. */
  mundo?: string;
  piezas: Pieza[];
  efectos?: Efecto[];
  /** Adónde mira la cámara; por omisión, el centro del tablero. Si cambia, la cámara la sigue suave. */
  foco?: Vec3;
  /**
   * El encuadre inicial: giro y altura (radianes) y cuántos tableros de distancia. `margenGiro` es cuánto puede girar
   * el jugador la cámara desde ese giro (radianes; sin límite si falta): la carrera lo acota para que las letras se
   * lean siempre derechas.
   */
  vista?: { giro?: number; altura?: number; distancia?: number; margenGiro?: number };
  /** Cuánto dura ir de una escena a la siguiente, en ms (la reproducción rápida pide menos). */
  pasoMs?: number;
  /** El color de la luz de borde y de la grilla. */
  acento?: string;
}

/** El centro de la casilla (columna, fila) de un tablero de `ancho` × `fondo`: el tablero queda centrado en el origen. */
export function celda(col: number, fila: number, ancho: number, fondo: number): [number, number, number] {
  return [col - (ancho - 1) / 2, 0, fila - (fondo - 1) / 2];
}

/** Un generador con semilla (mulberry32): el mismo mundo en cada carga y capturas comparables. */
export function semilla(s: number): () => number {
  let a = s >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Las escalas como tres números. */
export function escala3(e: Pieza['escala']): [number, number, number] {
  if (e === undefined) return [1, 1, 1];
  if (typeof e === 'number') return [e, e, e];
  return [e[0], e[1], e[2]];
}

/**
 * Los colores de los tokens del tema, por si el CSS no los trae (el banco de pruebas de la vista, las pruebas). Son los
 * de Atlas (themes/atlas.css); en la app manda lo que diga el tema.
 */
export const TINTAS: Readonly<Record<string, string>> = {
  'vim-bg': '#0f1a24',
  'vim-fg': '#e9f1f7',
  'vim-muted': '#8da0b0',
  'vim-line': '#172532',
  'vim-bar': '#0a131b',
  'vim-rule': '#1c2b38',
  'vim-edge': '#587389',
  'vim-wall': '#24384a',
  'vim-green': '#5ee0a0',
  'vim-blue': '#7cb8ff',
  'vim-rose': '#ff9fc8',
  'vim-yellow': '#ffd66b',
  'vim-amber': '#ffc98a',
  'vim-red': '#ff8f80',
  'vim-green-ink': '#04140b',
  'vim-blue-ink': '#04121f',
  'vim-rose-ink': '#2a0716',
  'vim-yellow-ink': '#1a1400',
};

/** `#rrggbb` a tres números entre 0 y 1 (en sRGB, como viene). Lo que no se entiende es gris. */
export function hexARgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) {
    const corto = /^#?([0-9a-f]{3})$/i.exec(hex.trim());
    if (!corto) return [0.5, 0.5, 0.5];
    const [r, g, b] = [...corto[1]].map((c) => parseInt(c + c, 16) / 255);
    return [r, g, b];
  }
  const n = parseInt(m[1], 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** De sRGB a lineal, que es como se ilumina. */
export function lineal(c: number): number {
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}
