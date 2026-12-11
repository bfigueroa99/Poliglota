// Peuco, la mascota de Políglota. El emblema elegido usa la tinta del tema y deja pasar el fondo entre las plumas.

import { useId } from 'react';
import type { MascotDef, MascotMood } from './types';
import { Alarm, Spark, Thought, Zs } from './parts';
import { PEUCO_EMBLEM } from './peuco-emblem';

const EYE: [number, number] = [86, 29.2];
// El mismo recorte separa el ojo del emblema para que pueda parpadear o cambiar de expresión.
const EYE_CUT = 'M76.4 25.9C79.5 25.65 81.2 25.8 83 26.25C87.5 27.45 90.8 28.35 94.75 29.15L94.6 35.5H77.1Z';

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

function Eye({ mood }: { mood: Exclude<MascotMood, 'contento'> }) {
  if (mood === 'celebrando' || mood === 'durmiendo') {
    const lid = mood === 'celebrando'
      ? 'M78.7 31.8Q84.7 24.4 92 29.9Q85.1 28.6 78.7 31.8Z'
      : 'M78.6 28.3Q84.4 33.3 92 29.3Q87.3 35.8 81.9 31.9Z';
    return <path d={lid} />;
  }

  const surprised = mood === 'sorprendido';
  const rim = surprised
    ? 'M80.2 29.5A5.6 5.25 0 1 0 91.4 29.5A5.6 5.25 0 1 0 80.2 29.5ZM82 29.5A3.8 3.45 0 1 1 89.6 29.5A3.8 3.45 0 1 1 82 29.5Z'
    : 'M77.7 25.9Q86.5 25.6 93.8 29.3C90.5 35.8 81.1 36.6 77.7 25.9ZM81 26.9Q86.5 27 91.4 29.45C88.4 33.1 83.3 33.8 81 26.9Z';
  return (
    <g>
      <path d={rim} fillRule="evenodd" />
      <circle className="peuco-pupil" cx={surprised ? 85.8 : 87.7} cy={surprised ? 29.5 : 27.8} r={surprised ? 1.75 : 2.35} />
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
      return <Thought x={97.5} y={23} />;
    case 'sorprendido':
      return <Alarm l={[48, 18]} r={[105, 20]} top={[75, 10.5]} />;
    case 'durmiendo':
      return <Zs x={97} y={19} />;
    default:
      return null;
  }
}

function PeucoFigure({ mood }: { mood: MascotMood }) {
  const id = useId();
  const emblem = `${id}-emblema`;
  const cutouts = `${id}-recorte`;
  const eye = `${id}-ojo`;
  const wings = mood === 'celebrando' || mood === 'sorprendido' ? WINGS[mood] : null;
  return (
    <g fill="var(--mascot-stroke)">
      <defs>
        <path id={emblem} d={PEUCO_EMBLEM} fillRule="evenodd" />
        <clipPath id={eye}>
          <path d={EYE_CUT} />
        </clipPath>
        <mask id={cutouts} maskUnits="userSpaceOnUse" x="0" y="0" width="120" height="120">
          <rect width="120" height="120" fill="white" />
          <path fill="black" d={EYE_CUT} />
          {wings && <path fill="black" d={wings.cuts} />}
        </mask>
      </defs>
      <g className="mascot-figure">
        <g mask={`url(#${cutouts})`}>
          {wings && <path className="peuco-wings" d={wings.shape} />}
          <use href={`#${emblem}`} />
        </g>
        {mood === 'contento' ? (
          <g className="mascot-eyes" style={{ transformBox: 'view-box', transformOrigin: `${EYE[0]}px ${EYE[1]}px` }}>
            <g clipPath={`url(#${eye})`}>
              <use className="peuco-pupil" href={`#${emblem}`} />
            </g>
          </g>
        ) : <Eye mood={mood} />}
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
    head: { x: 74, y: 23.4, w: 28 },
    eyes: { l: EYE, size: 9 },
    neck: { x: 70, y: 56, w: 34 },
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
