// Peuco, la mascota de Políglota: un peuco (Parabuteo unicinctus), el ave rapaz que se ve posada en los postes y los
// cerros de Chile. Los peucos cazan en familia, cosa rara entre las rapaces, y miran todo desde lo alto antes de
// lanzarse: Peuco aprende igual, con calma, en equipo y mirando el camino entero. Es atento y sereno; celebra abriendo
// las alas y consuela con paciencia, sin sermones.
//
// El dibujo se lee primero por la silueta, también a 48 px: la cabeza ancha de techo plano, las alas plegadas que bajan
// hasta la cola larga y las patas cortas. Lleva solo las marcas del peuco: el café oscuro, los hombros castaños, la cola
// con la punta blanca y el amarillo de la cera, las patas y el anillo de los ojos. La cara es de rapaz y no de búho: ojos
// oscuros y chicos con su anillo amarillo, una ceja que los corta desde arriba (es lo que más cambia entre una cara y
// otra) y un pico corto que no baja de la cabeza.
//
// Un solo contorno, el de afuera: la silueta se dibuja primero en el trazo del tema y más ancha (`.mz-outline`), y
// encima van los rellenos sin trazo. Así no quedan líneas del tema cruzando el cuerpo donde una pieza tapa a otra.

import type { ReactNode } from 'react';
import type { MascotDef, MascotMood } from './types';
import { Alarm, BigEyes, Eye, Spark, Thought, Zs } from './parts';

/** Los colores del peuco, iguales en todos los temas y en los dos modos. */
const C = {
  body: '#5f3c29',
  chest: '#6f4733',
  wing: '#44291c',
  quill: '#2e1b12',
  brow: '#26170f',
  chestnut: '#bd6430',
  tail: '#2b1d16',
  tip: '#f5efe2',
  yellow: '#f4b73a',
  beak: '#56607a',
  beakTip: '#2f3546',
};

/** Los ojos: el cercano (a la izquierda) y el lejano, junto al pico, un poco más chico. */
const L: [number, number] = [49, 36];
const R: [number, number] = [64, 35.5];
/** El ala lejana es la cercana en espejo, detrás del cuerpo. */
const FAR = 'translate(114 0) scale(-1 1)';
/** El hombro, desde donde giran las alas. */
const SHOULDER = '43.5 57';

const SHAPES = {
  tail: 'M51 86L47 110Q56 113.5 65 110L61.5 86Z',
  body: 'M56 51C71 51 78.5 59 78 68C77.5 81 68 94 57 99C46 94 36 81 35.5 68C35 59 41 51 56 51Z',
  wing: 'M43.5 54.5C34 56 29.5 63 30 72C30.5 84 36.5 96 46 104.5C47 95 48 84 48 74C48 64 46.8 57.5 43.5 54.5Z',
  head: 'M57 18.5C70 18.5 78 26.5 78.5 37C79 48 70 55.5 57 55.5C44 55.5 35.5 48 36 37C36.5 26.5 44 18.5 57 18.5Z',
  beak: 'M73.5 37Q80.5 35.8 84.5 40.5Q87 44 84.6 49.8Q83.8 51.5 83 49.6Q82.6 46.4 78.5 45.6L73 45.4Z',
};

/** Cuánto giran las alas desde el hombro: plegadas, arriba al celebrar, un poco abiertas de sorpresa. */
const WING_TURN: Record<MascotMood, number> = {
  contento: 0,
  celebrando: 130,
  pensando: 0,
  sorprendido: 35,
  durmiendo: 0,
};

/** Un ala girada desde su hombro según la cara. */
function Turned({ mood, children }: { mood: MascotMood; children: ReactNode }) {
  const turn = WING_TURN[mood];
  return turn === 0 ? <>{children}</> : <g transform={`rotate(${turn} ${SHOULDER})`}>{children}</g>;
}

/** El ala, plegada: el café más oscuro, el hombro castaño y dos plumas largas marcadas en la punta. */
function Wing() {
  return (
    <>
      <path fill={C.wing} d={SHAPES.wing} />
      <path fill={C.chestnut} d="M43.5 54.5C35 56 30.5 62 30.2 69.5C37 69 43.5 66 48 61.5C47.8 58 46.4 55.8 43.5 54.5Z" />
      <path className="mz-tube" stroke={C.quill} strokeWidth="1.6" d="M37.5 88L44 84.5M41 96L46.5 92.5" />
    </>
  );
}

/**
 * La silueta entera en el trazo del tema, más ancha que el contorno que se ve: los rellenos de encima tapan la mitad de
 * adentro, y queda una sola línea por fuera de la figura.
 */
function Outline({ mood }: { mood: MascotMood }) {
  const wing = (
    <Turned mood={mood}>
      <path d={SHAPES.wing} />
    </Turned>
  );
  return (
    <g className="mz-outline">
      <g transform={FAR}>{wing}</g>
      <path d={SHAPES.tail} />
      <path className="mz-edge" strokeWidth="7.4" d={LEGS} />
      <path d={SHAPES.body} />
      {wing}
      <path d={SHAPES.head} />
      <path d={SHAPES.beak} />
    </g>
  );
}

/**
 * Una ceja de rapaz: un trazo grueso que corta lo alto del ojo y baja hacia el pico. `w` es su medio ancho, `up` la
 * sube y `tilt` baja la punta que da al pico (con negativo, la sube).
 */
function brow([x, y]: [number, number], w: number, up: number, tilt: number): string {
  const r = (n: number) => Math.round(n * 10) / 10;
  return `M${r(x - w)} ${r(y - 5.5 - up)}Q${x} ${r(y - 9 - up)} ${r(x + w)} ${r(y - 5 - up + tilt)}`;
}

/** Las cejas de cada cara (la del ojo cercano y la del lejano). Al pensar, sube una sola. */
const BROWS: Record<MascotMood, [number, number, number, number]> = {
  // [subida y giro de la cercana, subida y giro de la lejana]
  contento: [0.5, -0.3, 0.5, -0.3],
  celebrando: [2.5, -1.5, 2.5, -1.5],
  pensando: [-0.5, 1.5, 3.5, -2],
  sorprendido: [4, -1.5, 4, -1.5],
  durmiendo: [-1, 0, -1, 0],
};

/** Los ojos: oscuros con su brillo, el lejano más chico; cerrados, un arco claro (arriba al celebrar, abajo al dormir). */
function Eyes({ mood }: { mood: MascotMood }) {
  if (mood === 'celebrando' || mood === 'durmiendo') {
    const arc = ([x, y]: [number, number], w: number) =>
      mood === 'celebrando' ? `M${x - w} ${y + 2}Q${x} ${y - 4} ${x + w} ${y + 2}` : `M${x - w} ${y}Q${x} ${y + 4} ${x + w} ${y}`;
    return <path className="mz-tube" stroke={C.tip} strokeWidth="2.8" d={`${arc(L, 4.6)}${arc(R, 3.8)}`} />;
  }
  if (mood === 'sorprendido') return <BigEyes l={L} r={R} size={5.6} />;
  const look = mood === 'pensando' ? 1.2 : 0;
  return (
    <g className={look ? undefined : 'mascot-eyes'}>
      <Eye x={L[0]} y={L[1]} rx={4.4} ry={5} look={look} />
      <Eye x={R[0] + look} y={R[1]} rx={3.7} ry={4.4} look={look} />
    </g>
  );
}

/** El pico de perfil: la cera amarilla y el gancho gris pizarra que baja. Se abre al celebrar y de sorpresa. */
function Beak({ mood }: { mood: MascotMood }) {
  const open = mood === 'celebrando' ? 4 : mood === 'sorprendido' ? 2.5 : 0;
  return (
    <>
      {open > 0 && <path className="mz-ink" d={`M73 45L80 45.6Q78 ${48 + open} 73.5 ${47 + open}Z`} />}
      <path fill={C.beakTip} d={`M73 45.2L79 45.6Q77.6 ${48.6 + open} 73.6 ${48.4 + open}Z`} />
      <path fill={C.beak} d={SHAPES.beak} />
      <path fill={C.beakTip} d="M82.6 44.2Q86.3 45 84.6 49.8Q83.8 51.5 83 49.6Q82.8 46.6 81.2 45.6Z" />
      <path fill={C.yellow} d="M69 37.2Q72 35 75.5 36.8Q76.6 40 75.5 43Q72 44 69 42.6Q68 40 69 37.2Z" />
    </>
  );
}

function Head({ mood }: { mood: MascotMood }) {
  const [nu, nt, fu, ft] = BROWS[mood];
  return (
    <>
      <path fill={C.body} d={SHAPES.head} />
      <Beak mood={mood} />
      <Eyes mood={mood} />
      <g className="mz-tube" stroke={C.brow} strokeWidth="3.4">
        <path d={brow(L, 6.5, nu, nt)} />
        <path d={brow(R, 5, fu, ft)} />
      </g>
    </>
  );
}

/** Las patas, cortas, con sus dedos sobre el piso: salen de debajo del pecho. */
const LEGS =
  'M51 92V105.5M62 92V105.5M51 105.5l-4.5 2.2M51 105.5v2.6M51 105.5l4.5 2.2M62 105.5l-4.5 2.2M62 105.5v2.6M62 105.5l4.5 2.2';

function Extras({ mood }: { mood: MascotMood }) {
  switch (mood) {
    case 'celebrando':
      return (
        <>
          <Spark x={20} y={16} s={0.8} />
          <Spark x={98} y={16} />
          <Spark x={104} y={60} s={0.7} />
        </>
      );
    case 'pensando':
      return <Thought x={86} y={26} />;
    case 'sorprendido':
      return <Alarm l={[36, 20]} r={[80, 20]} top={[57, 12]} />;
    case 'durmiendo':
      return <Zs x={84} y={22} />;
    default:
      return null;
  }
}

function PeucoFigure({ mood }: { mood: MascotMood; size: number }) {
  return (
    <g>
      {/* El piso: una sombra en Papel; en Holograma, el disco del proyector y su haz, que sube hasta las patas. */}
      <path className="mascot-beam" d="M33 110 L41 100 H73 L81 110 Z" />
      <ellipse className="mascot-ground" cx="57" cy="109" rx="28" ry="3.5" />
      <g className="mascot-figure">
        <Outline mood={mood} />
        <g transform={FAR}>
          <Turned mood={mood}>
            <Wing />
          </Turned>
        </g>
        <path fill={C.tail} d={SHAPES.tail} />
        <path fill={C.tip} d="M47.4 107.2Q56 109.8 64.6 107.2L65 110Q56 113.5 47 110Z" />
        <path fill={C.body} d={SHAPES.body} />
        <path fill={C.chest} d="M60 58C69 58 73 65 72.5 73C72 82 66.5 89 59 92.5C52.5 89 48.5 82 48.5 73C48.5 65 52 58 60 58Z" />
        <path className="mz-tube" stroke={C.yellow} strokeWidth="3.6" d={LEGS} />
        <Turned mood={mood}>
          <Wing />
        </Turned>
        <Head mood={mood} />
      </g>
      <Extras mood={mood} />
    </g>
  );
}

export const PEUCO: MascotDef = {
  id: 'peuco',
  name: 'Peuco',
  tagline: 'Un peuco, la rapaz de Chile que caza en familia: mira el camino desde lo alto y nunca vuela sin su equipo.',
  Figure: PeucoFigure,
  // La cabeza es la coronilla, el techo plano; el cuello, donde la cabeza toca el cuerpo, bajo el pico.
  anchors: (mood) => ({
    head: { x: 57, y: 21, w: 40 },
    eyes: { l: L, r: R, size: mood === 'sorprendido' ? 7.4 : 7 },
    neck: { x: 57, y: 55, w: 30 },
  }),
  lines: {
    bienvenida: [
      'Hola, soy Peuco, un ave rapaz de Chile. Desde lo alto te ayudo a ver el camino.',
      'Soy Peuco. Los peucos cazamos en familia: aquí aprendemos en equipo.',
      'Hola, soy Peuco. Elige una pista; yo vigilo desde mi poste.',
    ],
    saludo: [
      'Hola de nuevo. Te vi llegar desde lejos: vista de peuco.',
      'Volviste. Estaba posado en mi poste, esperándote.',
      'Qué bueno verte. ¿Seguimos donde quedaste?',
    ],
    celebra: [
      '¡Bien! Directo al blanco.',
      '¡Lo lograste! Abro las alas de la emoción.',
      '¡Eso! Desde aquí arriba se ve todo lo que avanzaste.',
      '¡Qué vuelo! Así se aprovecha el viento.',
    ],
    anima: [
      'Salió. Un peuco también falla una caza y vuelve a subir.',
      'Bien hecho. Cada vuelta en el aire afina la puntería.',
      'Terminado. Mañana se vuela más alto.',
    ],
    sinVidas: [
      'Uy, se acabaron las vidas. Bajemos un rato al poste.',
      'No pasa nada: tomamos aire y volvemos a despegar.',
      'Hasta los peucos fallan una caza. Otra vuelta.',
    ],
    legendarioFallido: [
      'De memoria cuesta más. Damos otra vuelta y lo intentamos.',
      'Casi. Lo legendario se alcanza con paciencia de rapaz.',
      'Uno más y sale. Un peuco espera el momento justo.',
    ],
    pruebaFallida: [
      'Saltar no resultó. Los niveles son el viento que te sube.',
      'Sin atajos esta vez. Volamos nivel a nivel.',
      'No pasa nada. Jugando los niveles se gana altura.',
    ],
    sesion: [
      'Listo por hoy. Vuelvo al nido a descansar.',
      'Sesión cerrada. Hoy volaste un poco más alto.',
      'Fin por hoy. Mañana, otro vuelo.',
    ],
    repasoVacio: [
      'Nada pendiente. Me quedo posado al sol.',
      'Cola vacía. Alas plegadas un rato.',
      'Sin pendientes. El cielo está despejado hoy.',
    ],
    sinServidor: [
      'El servidor no responde. Lo busco desde arriba y no lo veo.',
      'Sin servidor no hay tabla. Mientras, planeo en círculos.',
      'El servidor voló lejos. Ya volverá al nido.',
    ],
    puzzles: [
      'Aquí no hay vidas ni reloj. Equivocarse aquí es gratis.',
      'Todos están abiertos. Elige el que más te llame la atención.',
      'Un puzzle se mira con calma, como mira un peuco desde su poste.',
      'Si uno no sale, déjalo y vuelve después con otra mirada.',
    ],
    talleres: [
      'Un programa se arma paso a paso, como un nido rama por rama.',
      'Lee el paso, escribe poquito y comprueba. Así se gana altura.',
      'Si una prueba falla, su pista dice dónde mirar. Vista de peuco.',
      'Después del taller viene el lab: lo mismo, pero volando por tu cuenta.',
    ],
  },
};
