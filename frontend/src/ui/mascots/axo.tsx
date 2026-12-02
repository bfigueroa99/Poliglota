// Axo: un ajolote, el animal que se regenera. Para Axo un error es una parte que vuelve a crecer más fuerte, y eso es
// lo que dice cuando algo sale mal. Es dulce y tranquilo, sonríe con la boca en «w» y mueve las branquias de alegría.
// Se abre con «Perfeccionista» (diez niveles con 3 estrellas): a fuerza de volver a intentarlo, como quien se
// regenera.
//
// Aquí va lo suyo: la cabeza ancha y rosada, el cuerpo chico con su cola, y las tres branquias de cada lado (tubos: el
// borde del tema y el fucsia encima), que se abren de sorpresa y caen al dormir. Las caras son las piezas comunes
// (parts.tsx), salvo sus ojos chicos y su boca en «w». El trazo, el brillo y el piso los pone el tema.

import type { MascotDef, MascotMood } from './types';
import { BigEyes, Cheeks, FlatMouth, HappyEyes, OpenMouth, Oh, SleepEyes, Spark, ThinkEyes, Thought, Zs } from './parts';

/** Los colores de Axo, iguales en todos los temas y en los dos modos. */
const C = { body: '#ffa3c8', gill: '#ff6fae' };

/** Cuánto se abren (y hacia dónde caen) las branquias: un poco más de sorpresa, caídas al dormir. */
const SPREAD: Record<MascotMood, { s: number; droop: number }> = {
  contento: { s: 1, droop: 0 },
  celebrando: { s: 1.1, droop: -2 },
  pensando: { s: 1, droop: 0 },
  sorprendido: { s: 1.3, droop: -1 },
  durmiendo: { s: 0.9, droop: 5 },
};

function Gills({ mood }: { mood: MascotMood }) {
  const { s, droop } = SPREAD[mood];
  const rays: [number, number, number, number][] = [
    [30, 48, -12 * s, -10 * s + droop],
    [28, 57, -15 * s, droop],
    [30, 66, -12 * s, 9 * s + droop],
  ];
  return (
    <>
      {rays.flatMap(([x, y, dx, dy]) =>
        [
          [x, dx],
          [120 - x, -dx],
        ].map(([px, pdx]) => {
          const d = `M${px} ${y}l${pdx} ${dy}`;
          return (
            <g key={d}>
              <path className="mz-edge" strokeWidth="10" d={d} />
              <path className="mz-tube" stroke={C.gill} strokeWidth="5" d={d} />
            </g>
          );
        }),
      )}
    </>
  );
}

/** Los ojos contentos de Axo: dos puntos chicos, muy separados. */
function DotEyes() {
  return (
    <g className="mascot-eyes">
      <circle className="mz-ink" cx="46" cy="55" r="3.8" />
      <circle className="mz-ink" cx="74" cy="55" r="3.8" />
      <circle className="mz-white" cx="47.2" cy="53.8" r="1.2" />
      <circle className="mz-white" cx="75.2" cy="53.8" r="1.2" />
    </g>
  );
}

/** La boca en «w». */
const W_MOUTH = 'M52 63q4 4 8 0q4 4 8 0';

function Face({ mood }: { mood: MascotMood }) {
  switch (mood) {
    case 'celebrando':
      return (
        <>
          <HappyEyes l={[46, 56]} r={[74, 56]} w={4.5} />
          <Cheeks l={41} r={79} y={64} />
          <OpenMouth x={60} y={63} />
        </>
      );
    case 'pensando':
      return (
        <>
          <ThinkEyes l={[46, 55]} r={[74, 55]} />
          <FlatMouth x={60} y={65} />
        </>
      );
    case 'sorprendido':
      return (
        <>
          <BigEyes l={[46, 54]} r={[74, 54]} size={6} />
          <Oh x={60} y={67} />
        </>
      );
    case 'durmiendo':
      return (
        <>
          <SleepEyes l={[46, 56]} r={[74, 56]} w={4.5} />
          <Cheeks l={41} r={79} y={64} />
          <path className="mz-face is-thin" d="M55 64q2.5 2.5 5 0q2.5 2.5 5 0" />
        </>
      );
    default:
      return (
        <>
          <DotEyes />
          <Cheeks l={41} r={79} y={64} />
          <path className="mz-face" d={W_MOUTH} />
        </>
      );
  }
}

function Extras({ mood }: { mood: MascotMood }) {
  switch (mood) {
    case 'celebrando':
      return (
        <>
          <Spark x={18} y={24} />
          <Spark x={102} y={22} s={0.8} />
          <Spark x={60} y={22} s={0.7} />
        </>
      );
    case 'pensando':
      return <Thought x={84} y={30} />;
    case 'sorprendido':
      return <path className="mz-line" d="M60 30v-8M46 32l-3-7M74 32l3-7" />;
    case 'durmiendo':
      return <Zs x={84} y={28} />;
    default:
      return null;
  }
}

function AxoFigure({ mood }: { mood: MascotMood; size: number }) {
  return (
    <g>
      {/* El piso: una sombra en Papel; en Holograma, el disco del proyector y su haz, que sube hasta las patas. */}
      <path className="mascot-beam" d="M34 110 L42 100 H78 L86 110 Z" />
      <ellipse className="mascot-ground" cx="60" cy="109" rx="30" ry="3.5" />
      <g className="mascot-figure">
        <Gills mood={mood} />
        <path className="mz-line" d="M46 100v6M74 100v6" />
        <path className="mz-edge" strokeWidth="9" d="M76 90q16-2 20 8" />
        <path className="mz-tube" stroke={C.body} strokeWidth="4" d="M76 90q16-2 20 8" />
        <ellipse className="mz-shape" fill={C.body} cx="60" cy="92" rx="18" ry="11" />
        <ellipse className="mz-shape" fill={C.body} cx="60" cy="57" rx="32" ry="24" />
        <path className="mz-shine" d="M38 44Q44 38 52 37" />
        <Face mood={mood} />
      </g>
      <Extras mood={mood} />
    </g>
  );
}

export const AXO: MascotDef = {
  id: 'axo',
  name: 'Axo',
  tagline: 'Un ajolote que se regenera: cada error lo vuelve a armar más fuerte.',
  Figure: AxoFigure,
  // La cabeza es lo alto de la cabeza ancha (entre las branquias); el cuello, donde la cabeza toca el cuerpo.
  anchors: (mood) => ({
    head: { x: 60, y: 34, w: 44 },
    eyes: { l: [46, mood === 'pensando' ? 53 : 55], r: [74, mood === 'pensando' ? 53 : 55], size: mood === 'sorprendido' ? 8 : 6.5 },
    neck: { x: 60, y: 80, w: 30 },
  }),
  lines: {
    bienvenida: [
      'Hola, soy Axo, un ajolote. Me regenero, así que los errores no me asustan.',
      'Soy Axo. Si algo sale mal, me vuelvo a armar, y tú también puedes.',
      'Hola, soy Axo. Elige una pista; yo sonrío en forma de «w».',
    ],
    saludo: [
      'Hola de nuevo. Mis branquias se movieron de alegría.',
      'Volviste. Estaba nadando en círculos mientras te esperaba.',
      'Qué bueno verte. ¿Seguimos donde quedaste?',
    ],
    celebra: [
      '¡Bien! Mis branquias están de fiesta.',
      '¡Lo lograste! Hago burbujas de la emoción.',
      '¡Eso! Esto merece una vuelta completa en el agua.',
      '¡Qué alegría! Sonrío tanto que se me ve la «w» de lejos.',
    ],
    anima: [
      'Salió. Cada error es una parte que vuelve a crecer más fuerte.',
      'Bien hecho. Yo también me equivoco, y me regenero.',
      'Terminado. Lo que hoy costó, mañana ya creció de nuevo.',
    ],
    sinVidas: [
      'Uy, se acabaron las vidas. Calma: todo se regenera.',
      'No pasa nada: me vuelvo a armar y tú también. Otra vuelta.',
      'Lo aprendido no se pierde; crece de nuevo. Otra vez.',
    ],
    legendarioFallido: [
      'De memoria cuesta más. Le damos tiempo a que crezca y volvemos.',
      'Casi. Lo legendario se regenera con otro intento.',
      'Uno más y sale. Los ajolotes no nos rendimos.',
    ],
    pruebaFallida: [
      'Saltar no resultó. Los niveles hacen crecer lo que falta.',
      'Sin atajos esta vez. Nadamos nivel a nivel.',
      'No pasa nada. Jugando los niveles se regenera todo.',
    ],
    sesion: [
      'Listo por hoy. Me voy al fondo del agua a descansar.',
      'Sesión cerrada. Hoy creciste un poquito.',
      'Fin por hoy. Mañana, otra vuelta en el agua.',
    ],
    repasoVacio: [
      'Nada pendiente. Floto boca arriba un rato.',
      'Cola vacía. Branquias en modo siesta.',
      'Sin pendientes. El agua está tranquila hoy.',
    ],
    sinServidor: [
      'El servidor no responde. Debe estar regenerándose.',
      'Sin servidor no hay tabla. Mientras, hago burbujas.',
      'El servidor se sumergió. Ya saldrá a respirar.',
    ],
    puzzles: [
      'Aquí no hay vidas ni reloj. Equivocarse aquí es gratis.',
      'Todos están abiertos. Nada hacia el que te llame.',
      'Un puzzle que se resiste es uno que te hace crecer.',
      'Si uno no sale, déjalo y vuelve después, con branquias nuevas.',
    ],
    talleres: [
      'Un programa crece parte por parte, como una branquia.',
      'Lee el paso, escribe poquito y comprueba. Así crece.',
      'Si una prueba falla, su pista dice qué parte regenerar.',
      'Después del taller viene el lab: lo mismo, pero nadando sin flotador.',
    ],
  },
};
