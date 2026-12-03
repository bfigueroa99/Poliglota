// Peuco, la mascota de Políglota: un peuco (Parabuteo unicinctus), el ave rapaz que se ve posada en los postes y los
// cerros de Chile. Los peucos cazan en familia, cosa rara entre las rapaces, y miran todo desde lo alto antes de
// lanzarse: Peuco aprende igual, con calma, en equipo y mirando el camino entero. Es atento y sereno; celebra abriendo
// las alas y consuela con paciencia, sin sermones.
//
// Aquí va lo suyo: la cabeza redonda y el cuerpo café oscuro, los hombros y los muslos castaños (la marca del peuco),
// la cola negra con la punta blanca, las patas y la cera del pico amarillas, el pico ganchudo gris pizarra y las cejas
// de rapaz, que son lo que más cambia entre una cara y otra. Los ojos van sobre dos discos claros para que la cara se
// lea sobre el café. Las piezas de la cara son las comunes (parts.tsx); el trazo, el brillo y el piso los pone el tema.

import type { MascotDef, MascotMood } from './types';
import { Alarm, BigEyes, Cheeks, Eye, Spark, Thought, Zs } from './parts';

/** Los colores del peuco, iguales en todos los temas y en los dos modos. */
const C = {
  body: '#5e3b28',
  belly: '#74492f',
  wing: '#432a1d',
  brow: '#24160f',
  chestnut: '#b85a2b',
  tail: '#2a1e18',
  tip: '#f6f1e6',
  yellow: '#f2b632',
  beak: '#3e4658',
  shine: '#8a94aa',
};

const L: [number, number] = [47, 46];
const R: [number, number] = [73, 46];
/** Lo de la derecha es lo de la izquierda en espejo. */
const MIRROR = 'translate(120 0) scale(-1 1)';

/** El ala izquierda, plegada al costado; la derecha es la misma en espejo. El hombro castaño va arriba. */
function Wing() {
  return (
    <>
      <path className="mz-shape" fill={C.wing} d="M42 62C31 63 26.5 76 28.5 90C29.5 97 33 101 38.5 102C40 92 44 80 45.5 69C45.5 65 44.5 62.5 42 62Z" />
      <path className="mz-shape is-thin" fill={C.chestnut} d="M42 62C33 63 28.5 71 28.5 80C35 78.5 41 74 45 69.5C45.5 65.5 44.5 62.5 42 62Z" />
      <path className="mz-tube" stroke={C.brow} strokeWidth="1.8" d="M31.5 91.5l4.5 -3.5M34 97l5 -3.5" />
    </>
  );
}

/** Cuánto giran las alas desde el hombro: plegadas, arriba al celebrar, abiertas de sorpresa. */
const WING_TURN: Record<MascotMood, number> = {
  contento: 0,
  celebrando: 125,
  pensando: 0,
  sorprendido: 32,
  durmiendo: -4,
};

function Wings({ mood }: { mood: MascotMood }) {
  const turn = WING_TURN[mood];
  const wing = turn === 0 ? <Wing /> : <g transform={`rotate(${turn} 42 63)`}><Wing /></g>;
  return (
    <>
      {wing}
      <g transform={MIRROR}>{wing}</g>
    </>
  );
}

/**
 * Una ceja de rapaz sobre el ojo izquierdo (la derecha es la misma en espejo): un arco grueso que apenas tapa lo alto del
 * ojo y le da la mirada del peuco. `up` la sube; `inner` baja (o sube, si es negativo) la punta que da al pico.
 */
function browPath(up: number, inner: number): string {
  const y = (n: number) => Math.round((n - up) * 10) / 10;
  const yi = (n: number) => y(n + inner);
  return `M37 ${y(41.5)}Q47 ${y(26)} 57.5 ${yi(39.5)}Q56.5 ${yi(43)} 55 ${yi(42.5)}Q47 ${y(33)} 39 ${y(43.5)}Z`;
}

/** Las cejas de cada cara (izquierda y derecha): son lo que más cambia de una a otra. Al pensar, sube la derecha. */
const BROWS: Record<MascotMood, [string, string]> = {
  contento: [browPath(0, 0), browPath(0, 0)],
  celebrando: [browPath(4, -1), browPath(4, -1)],
  pensando: [browPath(0, 0.5), browPath(5, -2)],
  sorprendido: [browPath(6.5, -1), browPath(6.5, -1)],
  durmiendo: [browPath(-2, 0.5), browPath(-2, 0.5)],
};


/** El pico: la cera amarilla con las lores (la piel amarilla que va hacia los ojos) y el gancho gris pizarra. */
function Beak({ mood }: { mood: MascotMood }) {
  const open = mood === 'celebrando';
  const gasp = mood === 'sorprendido';
  return (
    <>
      {open && (
        <>
          <path className="mz-ink mz-mouth" d="M54.5 61.5Q60 76 65.5 61.5Z" />
          <path className="mz-tongue" d="M56.5 68.5Q60 65.5 63.5 68.5Q60 72.5 56.5 68.5Z" />
          <path className="mz-tube" stroke={C.beak} strokeWidth="3" d="M55.5 64.5Q60 76 64.5 64.5" />
        </>
      )}
      {gasp && <ellipse className="mz-ink" cx="60" cy="68.5" rx="3.2" ry="3.8" />}
      <path className="mz-tube" stroke={C.yellow} strokeWidth="3.6" d="M54 55.5Q51 54.8 48.5 53M66 55.5Q69 54.8 71.5 53" />
      <path
        className="mz-shape is-thin"
        fill={C.beak}
        d={
          open || gasp
            ? 'M53 56.5Q60 54 67 56.5Q66.5 62 60 65.5Q53.5 62 53 56.5Z'
            : 'M53 56.5Q60 54 67 56.5Q69 63 63.5 70.5Q62 72.5 61.5 70Q61.5 67 58 64.5Q53 61.5 53 56.5Z'
        }
      />
      <path className="mz-tube" stroke={C.shine} strokeWidth="1.6" d="M56.5 59Q58.5 60.5 59 63" />
      <path className="mz-shape is-thin" fill={C.yellow} d="M53 55Q60 50 67 55Q66 58.5 60 58.5Q54 58.5 53 55Z" />
    </>
  );
}

/** Un ojo cerrado sobre el café, en trazo claro: hacia arriba al celebrar («^»), hacia abajo al dormir. */
function ClosedEyes({ happy }: { happy: boolean }) {
  const arc = ([x, y]: [number, number]) =>
    happy ? `M${x - 5} ${y + 3}Q${x} ${y - 4.5} ${x + 5} ${y + 3}` : `M${x - 5} ${y + 1}Q${x} ${y + 5.5} ${x + 5} ${y + 1}`;
  return <path className="mz-tube" stroke={C.tip} strokeWidth="3.4" d={`${arc(L)}${arc(R)}`} />;
}

/** Los ojos: un blanco redondo con su borde en la tinta y la pupila; cerrados, un arco claro. */
function Eyes({ mood }: { mood: MascotMood }) {
  if (mood === 'celebrando' || mood === 'durmiendo') return <ClosedEyes happy={mood === 'celebrando'} />;
  if (mood === 'sorprendido') return <BigEyes l={L} r={R} size={8.6} />;
  const look = mood === 'pensando' ? 1.5 : 0;
  return (
    <>
      <circle className="mz-eye" cx={L[0]} cy={L[1]} r="8.2" />
      <circle className="mz-eye" cx={R[0]} cy={R[1]} r="8.2" />
      <g className={look ? undefined : 'mascot-eyes'}>
        <Eye x={L[0] + 0.5} y={L[1] + 1} rx={3.8} ry={4.8} look={look} />
        <Eye x={R[0] - 0.5 + look} y={R[1] + 1} rx={3.8} ry={4.8} look={look} />
      </g>
    </>
  );
}

function Head({ mood }: { mood: MascotMood }) {
  const [left, right] = BROWS[mood];
  return (
    <>
      {/* Una pluma rebelde en la nuca, hacia atrás. */}
      <path className="mz-shape is-thin" fill={C.body} d="M66 25C68 18 73 15.5 78 16C74.5 18.5 73 22 73.5 27Z" />
      <path className="mz-shape" fill={C.body} d="M60 23C76 23 85 33 85 46C85 60 74 69 60 69C46 69 35 60 35 46C35 33 44 23 60 23Z" />
      <path className="mz-shine" d="M42 34Q46 28.5 52 27" />
      <Eyes mood={mood} />
      <path fill={C.brow} d={left} />
      <path fill={C.brow} d={right} transform={MIRROR} />
      <Cheeks l={40} r={80} y={60} />
      <Beak mood={mood} />
    </>
  );
}

/** El pecho: un café más claro con sus marcas en «v», como plumas. */
function Belly() {
  return (
    <>
      <path fill={C.belly} d="M46.5 73Q60 64 73.5 73Q76 89 60 96.5Q44 89 46.5 73Z" />
      <path className="mz-tube" stroke={C.wing} strokeWidth="1.8" d="M52.5 77l3 2.5l3 -2.5M61.5 77l3 2.5l3 -2.5M56.5 84.5l3.5 2.5l3.5 -2.5" />
    </>
  );
}

/** Las patas amarillas, con sus dedos sobre el piso; los muslos castaños van encima (Figure). */
function Legs() {
  const legs = 'M52 96V106.5M68 96V106.5';
  const toes = 'M52 106.5l-5 2M52 106.5v2.5M52 106.5l5 2M68 106.5l-5 2M68 106.5v2.5M68 106.5l5 2';
  return (
    <>
      <path className="mz-edge" strokeWidth="7.5" d={`${legs}${toes}`} />
      <path className="mz-tube" stroke={C.yellow} strokeWidth="4" d={`${legs}${toes}`} />
    </>
  );
}

/** La cola: negra con la punta blanca, la otra marca del peuco. Asoma detrás de las patas. */
function Tail() {
  return (
    <>
      <path className="mz-shape" fill={C.tail} d="M50 84H70L83 103Q60 109 37 103Z" />
      <path className="mz-shape is-thin" fill={C.tip} d="M39.8 99Q60 104 80.2 99L83 103Q60 109 37 103Z" />
    </>
  );
}

function Extras({ mood }: { mood: MascotMood }) {
  switch (mood) {
    case 'celebrando':
      return (
        <>
          <Spark x={22} y={16} s={0.8} />
          <Spark x={98} y={14} />
          <Spark x={104} y={58} s={0.7} />
        </>
      );
    case 'pensando':
      return <Thought x={86} y={26} />;
    case 'sorprendido':
      return <Alarm l={[34, 26]} r={[86, 26]} top={[60, 7]} />;
    case 'durmiendo':
      return <Zs x={86} y={24} />;
    default:
      return null;
  }
}

function PeucoFigure({ mood }: { mood: MascotMood; size: number }) {
  return (
    <g>
      {/* El piso: una sombra en Papel; en Holograma, el disco del proyector y su haz, que sube hasta las patas. */}
      <path className="mascot-beam" d="M36 110 L44 100 H76 L84 110 Z" />
      <ellipse className="mascot-ground" cx="60" cy="109" rx="28" ry="3.5" />
      <g className="mascot-figure">
        <Tail />
        <Legs />
        <ellipse className="mz-shape" fill={C.body} cx="60" cy="80" rx="25" ry="20" />
        <Belly />
        <ellipse className="mz-shape is-thin" fill={C.chestnut} cx="51.5" cy="96" rx="7.5" ry="5.5" />
        <ellipse className="mz-shape is-thin" fill={C.chestnut} cx="68.5" cy="96" rx="7.5" ry="5.5" />
        <Wings mood={mood} />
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
  // La cabeza es la coronilla (el copete queda bajo el gorro); el cuello, donde la cabeza toca el cuerpo, bajo el pico.
  anchors: (mood) => ({
    head: { x: 60, y: 24, w: 42 },
    eyes: { l: L, r: R, size: mood === 'sorprendido' ? 9 : 8 },
    neck: { x: 60, y: 71, w: 34 },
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
