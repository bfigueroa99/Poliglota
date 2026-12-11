// Peuco, la mascota de Políglota. El emblema usa la tinta del tema y deja pasar el fondo entre las plumas.

import { useId } from 'react';
import type { MascotDef, MascotMood } from './types';
import { Alarm, Spark, Thought, Zs } from './parts';

const EYE: [number, number] = [79.5, 36];

const PROFILE = 'M8 109C10 87 25 66 44 51L34 55C43 46 50 29 65 21C80 13 98 16 107 29C113 33 116 40 113 47C111 52 106 57 100 59C103 55 105 50 102 47C96 43 90 47 85 52C80 58 83 65 80 74C76 89 66 101 55 108Q60 100 61 93C51 103 39 109 27 111Q33 106 37 98C27 105 16 109 8 109Z';

// Los cortes forman la ceja, la mejilla y tres plumas largas. Son transparentes también sobre fondos con textura.
const CUTS = [
  'M65 27C76 22 93 23 103 28C99 30 94 29 88 27.7C81 26 73 25.8 65 27Z',
  'M57 35C65 30 77 30 88 33C95 35 101 34 105 31.5C106 36 104 39 100 40.5C94 42 89 44 84 48C78 53 76 61 74 68C69 65 68 59 70 53Q66 56 61 58Q63 52 67 49C63 45 59 40 57 35Z',
  'M17 98C26 81 42 69 62 63C47 71 29 86 17 98Z',
  'M29 100C40 84 54 76 67 69C59 78 43 92 29 100Z',
  'M48 98C58 88 64 81 69 74C68 84 59 94 48 98Z',
].join(' ');

const MOUTH = {
  closed: 'M91 44.5C98 41.5 105 43 109 49C104 45 99 44 91 44.5Z',
  open: 'M89 44C97 39.7 107 42.4 110 50C105 47 97 46 91 48.4Z',
};

const WINGS = {
  celebrando: {
    shape: 'M46 59C31 57 20 46 17 32C25 36 32 40 36 45C29 34 26 22 29 12C38 18 45 26 49 37C47 26 49 17 54 10C62 26 61 45 56 58Z',
    cuts: 'M24 39Q33 48 44 51Q34 45 24 39ZM34 21C37 32 44 40 49 44Q43 32 34 21Z',
  },
  sorprendido: {
    shape: 'M52 60C39 52 21 57 10 68L5 74L21 70L13 78Q33 76 47 68ZM76 59C90 60 104 66 115 78L103 76L111 83Q90 80 74 70Z',
    cuts: 'M15 69Q28 61 38 62Q26 65 15 69ZM88 66Q101 69 108 76Q98 71 88 66Z',
  },
};

function Eye({ mood }: { mood: MascotMood }) {
  if (mood === 'celebrando' || mood === 'durmiendo') {
    const lid = mood === 'celebrando'
      ? 'M72 39Q78 31 85 37Q78 35 72 39Z'
      : 'M72 35Q78 40 86 36Q81 43 75 38Z';
    return <path d={lid} />;
  }

  const surprised = mood === 'sorprendido';
  const thinking = mood === 'pensando';
  const rim = surprised
    ? 'M73 36.5A6.3 6.3 0 1 0 85.6 36.5A6.3 6.3 0 1 0 73 36.5ZM75 36.5A4.3 4.3 0 1 1 83.6 36.5A4.3 4.3 0 1 1 75 36.5Z'
    : 'M71 33Q78 31 87 35C85 42 79 44 74 39Q72 37 71 33ZM74.5 34.5Q79 33.8 84.5 35.6C82.5 40 79 40.5 76.5 38Q75 36.7 74.5 34.5Z';
  return (
    <g className={mood === 'contento' ? 'mascot-eyes' : undefined}>
      <path d={rim} fillRule="evenodd" />
      <circle className="peuco-pupil" cx={thinking ? 78.5 : 80} cy={surprised ? 36.7 : 35.2} r={surprised ? 1.85 : 2.45} />
    </g>
  );
}

function Extras({ mood }: { mood: MascotMood }) {
  switch (mood) {
    case 'celebrando':
      return (
        <>
          <Spark x={14} y={18} s={0.68} />
          <Spark x={106} y={13} s={0.68} />
        </>
      );
    case 'pensando':
      return <Thought x={94} y={24} />;
    case 'sorprendido':
      return <Alarm l={[52, 19]} r={[102, 20]} top={[78, 12]} />;
    case 'durmiendo':
      return <Zs x={97} y={19} />;
    default:
      return null;
  }
}

function PeucoFigure({ mood }: { mood: MascotMood }) {
  const cutouts = useId();
  const wings = mood === 'celebrando' || mood === 'sorprendido' ? WINGS[mood] : null;
  return (
    <g fill="var(--mascot-stroke)">
      <defs>
        <mask id={cutouts} maskUnits="userSpaceOnUse" x="0" y="0" width="120" height="120">
          <rect width="120" height="120" fill="white" />
          <path fill="black" d={CUTS} />
          <path fill="black" d={wings ? MOUTH.open : MOUTH.closed} />
          {wings && <path fill="black" d={wings.cuts} />}
        </mask>
      </defs>
      <g className="mascot-figure">
        <g mask={`url(#${cutouts})`}>
          {wings && <path className="peuco-wings" d={wings.shape} />}
          <path d={PROFILE} />
        </g>
        <Eye mood={mood} />
        <path d="M95 37.9Q96.5 35 100 36.6Q98.3 37 97.6 38.1Q95.9 38.3 95 37.9Z" />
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
  anchors: () => ({
    head: { x: 77.5, y: 27, w: 38 },
    eyes: { l: EYE, size: 8.4 },
    neck: { x: 69, y: 53, w: 32 },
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
