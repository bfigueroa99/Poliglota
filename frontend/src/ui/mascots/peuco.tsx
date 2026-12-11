// Peuco, la mascota de Políglota: un peuco (Parabuteo unicinctus), el ave rapaz que se ve posada en los postes y los
// cerros de Chile. Los peucos cazan en familia, cosa rara entre las rapaces, y miran todo desde lo alto antes de
// lanzarse: Peuco aprende igual, con calma, en equipo y mirando el camino entero. Es atento y sereno; celebra abriendo
// las alas y consuela con paciencia, sin sermones.
//
// La cabeza ancha y el pico ganchudo dibujan el perfil. El hombro cobrizo y la banda clara de la cola forman manchas
// grandes para que se distingan también en el mapa, a 46 px. Las cejas, la mirada y las alas cambian con la expresión.
//
// Un solo contorno, el de afuera: la silueta se dibuja primero en el trazo del tema y más ancha (`.mz-outline`), y
// encima van los rellenos sin trazo. Así no quedan líneas del tema cruzando el cuerpo donde una pieza tapa a otra.

import type { ReactNode } from 'react';
import type { MascotDef, MascotMood } from './types';
import { Alarm, BigEyes, Eye, Spark, Thought, Zs } from './parts';

/** Los colores del peuco, iguales en todos los temas y en los dos modos. */
const C = {
  head: '#68432e',
  crown: '#8f5a3a',
  body: '#503224',
  chest: '#87593f',
  wing: '#43291f',
  quill: '#2c1a15',
  brow: '#322016',
  chestnut: '#c16a3e',
  shoulder: '#e29359',
  tail: '#332219',
  tip: '#fbebd5',
  yellow: '#f4b73a',
  iris: '#efbf69',
  beak: '#717c92',
  beakTip: '#383a4e',
};

/** Los ojos: el cercano (a la izquierda) y el lejano, junto al pico, un poco más chico. */
const L: [number, number] = [46.5, 38.5];
const R: [number, number] = [66, 37.5];
/** El ala lejana es la cercana en espejo, detrás del cuerpo. */
const FAR = 'translate(114 0) scale(-1 1)';
/** El hombro, desde donde giran las alas. */
const SHOULDER = '43.5 58';

const SHAPES = {
  tail: 'M48.5 85H64.5L69 106Q62 112 56.5 112Q50 112 43.5 106Z',
  body: 'M56 52C72 51 82 60 80 73C78 87 68 98 57 98C45 98 34 87 33.5 73C33 61 42 53 56 52Z',
  wing: 'M43.5 55C32 55 24 64 25 74C26 86 32 97 44 102L42 94L47 97C49 86 50.5 73 48 63Q46.5 56 43.5 55Z',
  head: 'M56 17C70 16 81 23.5 83 35C85.4 46.5 75 57 61 59C49 61 38 56.5 31.5 50L35.5 49C29 44.5 28 37.5 31.5 31C36 22 44.5 18 56 17Z',
  beak: 'M76 36.5Q86 34.5 91 41.5Q95 47 89 52.5Q87.5 53.8 87.5 51.2Q87.5 46.8 81 46.5L74 46Z',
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
      <path fill={C.chestnut} d="M43.5 55C32 55 24 64 25 74C33 74 42 70 48.8 66.5C47.5 60 46.5 57 43.5 55Z" />
      <path fill={C.shoulder} d="M43.5 55C34 55 27 61 25.5 68C30 64 37 61 46 60.5Q45 57 43.5 55Z" />
      <path className="mz-tube" stroke={C.quill} strokeWidth="2" d="M33 83Q39 82 44 77M37 91Q42 90 46.5 85" />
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
      <path className="mz-edge" strokeWidth="7.6" d={LEGS} />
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

/** El iris ámbar rodea la pupila. Al pensar, solo se desplazan la pupila y el brillo. */
function PeucoEye({ center: [x, y], rx, ry, look }: { center: [number, number]; rx: number; ry: number; look: number }) {
  return (
    <>
      <ellipse cx={x} cy={y} rx={rx + 1.6} ry={ry + 1.4} fill={C.iris} />
      <Eye x={x} y={y} rx={rx} ry={ry} look={look} />
    </>
  );
}

function Eyes({ mood }: { mood: MascotMood }) {
  if (mood === 'celebrando' || mood === 'durmiendo') {
    const arc = ([x, y]: [number, number], w: number) =>
      mood === 'celebrando' ? `M${x - w} ${y + 2}Q${x} ${y - 5} ${x + w} ${y + 2}` : `M${x - w} ${y}Q${x} ${y + 4} ${x + w} ${y}`;
    return <path className="mz-tube" stroke={C.tip} strokeWidth="2.8" d={`${arc(L, 5.2)}${arc(R, 4.4)}`} />;
  }
  if (mood === 'sorprendido') return <BigEyes l={L} r={R} size={6.2} />;
  const look = mood === 'pensando' ? 0.9 : 0;
  return (
    <g className={look ? undefined : 'mascot-eyes'}>
      <PeucoEye center={L} rx={4.8} ry={5.4} look={look} />
      <PeucoEye center={R} rx={4.25} ry={4.7} look={look} />
    </g>
  );
}

/** El pico de perfil, con la cera amarilla y el gancho gris. */
function Beak({ mood }: { mood: MascotMood }) {
  const open = mood === 'celebrando' ? 4.5 : mood === 'sorprendido' ? 2.8 : 0;
  return (
    <>
      {open > 0 && <path className="mz-ink" d={`M75 45L86 45.5Q83 ${48 + open} 75 ${47 + open}Z`} />}
      <path fill={C.beakTip} d={`M75 45.6L84 46Q81 ${48.6 + open} 75 ${48.6 + open}Z`} />
      <path fill={C.beak} d={SHAPES.beak} />
      <path fill={C.beakTip} d="M87 42Q91 42.8 92.4 45Q92.7 49 89 52.5Q87.5 53.8 87.5 51.2Q87.5 46.8 83.5 46Z" />
      <path fill={C.yellow} d="M74 36.7Q78.3 34.7 81.8 37Q83 40.8 81 45Q77 46.8 73.7 43.7Q72.5 40.4 74 36.7Z" />
      <ellipse cx="78.7" cy="39" rx="1.2" ry="0.85" fill={C.brow} />
    </>
  );
}

function Head({ mood }: { mood: MascotMood }) {
  const [nu, nt, fu, ft] = BROWS[mood];
  return (
    <>
      <path fill={C.head} d={SHAPES.head} />
      <path fill={C.crown} d="M31 35C34 24 43 19 56 18C66 17.5 77.5 22 81 31C72 26 64 27 55.5 27.5C46 28 39 29 31 35Z" />
      <path fill={C.chest} d="M32 44Q41 49 52 46.8Q63 53 78.5 48.5C70.5 59 47 63 32 49.8L36 48.8Z" />
      <Beak mood={mood} />
      <Eyes mood={mood} />
      <g className="mz-tube" stroke={C.brow} strokeWidth="3.2">
        <path d={brow(L, 6.4, nu, nt)} />
        <path d={brow(R, 5.5, fu, ft)} />
      </g>
    </>
  );
}

/** Las patas, cortas, con sus dedos sobre el piso: salen de debajo del pecho. */
const LEGS =
  'M50 91l-1 14m0 0l-4.5 2m4.5-2v3m0-3l4.5 2M64 91l1 14m0 0l-4.5 2m4.5-2v3m0-3l4.5 2';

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
      return <Thought x={90} y={26} />;
    case 'sorprendido':
      return <Alarm l={[31, 20]} r={[84, 19]} top={[57, 12]} />;
    case 'durmiendo':
      return <Zs x={87} y={20} />;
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
        <path fill={C.tip} d="M45 100Q56.5 106 67.6 100L69 106Q62 112 56.5 112Q50 112 43.5 106Z" />
        <path fill={C.body} d={SHAPES.body} />
        <path fill={C.chest} d="M58 59C70 55.5 76 62 76 72C76 83 68 92 57 95Q45 88 45 74C45 65 50 60 58 59Z" />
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
  anchors: (mood) => ({
    head: { x: 56, y: 27.5, w: 43 },
    eyes: { l: L, r: R, size: mood === 'sorprendido' ? 8.4 : 8.1 },
    neck: { x: 57, y: 57, w: 38 },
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
