// Rulo: un caracol con una @ por concha. En Vim, la arroba repite una macro (`@q`), y un caracol es lo contrario de
// apurarse: avanza un poco cada día y no se salta ningún paso. Por eso se abre con el logro «Una semana» (siete días
// seguidos, `racha-7`). Es tranquilo y constante, celebra despacio y consuela con paciencia; nunca apura.
//
// Aquí va lo suyo: la forma y sus colores (la menta del cuerpo, el violeta de la concha, la @ crema, la cara siempre
// oscura). Los ojos van en la punta de las antenas y son lo que más cambia con cada cara: se estiran al celebrar, se
// abren al sorprenderse y se recogen al dormir. El trazo, el brillo y el piso los pone el tema (las variables
// --mascot-*). El dibujo va corrido 3 unidades a la izquierda (el grupo de adentro), para que los ojos no toquen el
// borde del lienzo; el corrimiento va en un grupo propio porque el salto de la figura es una transformación de CSS.

import type { CSSProperties } from 'react';
import type { MascotDef, MascotMood } from './types';

/** Los colores de Rulo, iguales en todos los temas y en los dos modos. */
const COLORS = {
  '--rulo-mint': '#9be0c9',
  '--rulo-shell': '#7c5cff',
  '--rulo-at': '#fff4d6',
  '--rulo-ink': '#221f2e',
  '--rulo-pink': '#f58fb8',
  '--rulo-white': '#ffffff',
  '--rulo-yellow': '#ffd43b',
} as CSSProperties;

// El cuerpo: el pie largo sobre el piso y la cabeza que sube a la derecha.
const BODY = 'M12 100.5Q10 93.5 21 93L82 92.5Q85 72 88.5 55Q91 42 100.5 42Q110.5 42 111 54Q111.5 72 107 87Q104.5 100.5 92 101Z';
// La @ de la concha: la «a» del centro y la vuelta que la rodea.
const AT_TAIL = 'M57 56V67Q57 73.5 63 73Q71.5 72 72 62A22 22 0 1 0 59.5 83.5';

/** Las antenas, de la cabeza a los ojos: estiradas al celebrar, ladeadas al pensar, recogidas al dormir. */
const STALKS: Record<MascotMood, string> = {
  contento: 'M96 46Q92 34 89.5 25M105 46Q108 34 111 26',
  celebrando: 'M96 46Q93 30 88 18M105 46Q109 30 113 19',
  pensando: 'M96 46Q91 36 86 30M105 46Q109 34 107 24',
  sorprendido: 'M96 46Q92 32 86 22M105 46Q109 32 112 23',
  durmiendo: 'M96 46Q94.5 41 93 37.5M105 46Q106.5 41 108 38',
};

/** Dónde quedan los ojos con cada cara (para los lentes), ya corridos 3 unidades a la izquierda como el dibujo. */
const RULO_EYES: Record<MascotMood, { l: [number, number]; r: [number, number]; size: number }> = {
  contento: { l: [86, 22], r: [108, 23], size: 8.5 },
  celebrando: { l: [85, 15], r: [110, 16], size: 8.5 },
  pensando: { l: [82, 27], r: [104, 21], size: 8.5 },
  sorprendido: { l: [82, 19], r: [109, 20], size: 9.5 },
  durmiendo: { l: [89.5, 34], r: [105.5, 34.5], size: 7.5 },
};

/** Un ojo en la punta de una antena: el blanco con el contorno del tema y la pupila oscura con su brillo. */
function Eye({ x, y, px = 0, py = 0, r = 6.5, pupil = 3, shine = true }: { x: number; y: number; px?: number; py?: number; r?: number; pupil?: number; shine?: boolean }) {
  return (
    <>
      <circle className="rulo-eye" cx={x} cy={y} r={r} />
      <circle className="rulo-ink" cx={x + px} cy={y + py} r={pupil} />
      {shine && <circle className="rulo-white" cx={x + px + 1.2} cy={y + py - 1.2} r="1" />}
    </>
  );
}

function Eyes({ mood }: { mood: MascotMood }) {
  switch (mood) {
    case 'celebrando':
      // Los ojos felices quedan sobre el fondo (no sobre el cuerpo): van en el trazo del tema, que se ve en los dos modos.
      return <path className="rulo-line" d="M82.5 16Q88 9.5 93.5 16M107.5 17Q113 10.5 118.5 17" />;
    case 'durmiendo':
      return (
        <>
          <circle className="rulo-lid" cx="92.5" cy="34" r="5.5" />
          <circle className="rulo-lid" cx="108.5" cy="34.5" r="5.5" />
          <path className="rulo-face is-thin" d="M89.5 35Q92.5 37.5 95.5 35M105.5 35.5Q108.5 38 111.5 35.5" />
        </>
      );
    case 'sorprendido':
      return (
        <>
          <Eye x={85} y={19} r={7.5} pupil={2.6} shine={false} />
          <Eye x={112} y={20} r={7.5} pupil={2.6} shine={false} />
        </>
      );
    case 'pensando':
      return (
        <>
          <Eye x={85} y={27} px={1.5} py={-2} />
          <Eye x={107} y={21} px={1.5} py={-2} />
        </>
      );
    default:
      return (
        <g className="mascot-eyes">
          <Eye x={89} y={22} px={0.5} py={0.5} />
          <Eye x={111} y={23} px={-0.5} py={0.5} />
        </g>
      );
  }
}

function Mouth({ mood }: { mood: MascotMood }) {
  switch (mood) {
    case 'celebrando':
      return (
        <>
          <path className="rulo-ink rulo-mouth" d="M95 60Q101 72 107 60Z" />
          <path className="rulo-tongue" d="M98 65.5Q101 63.5 104 65.5Q101 68.5 98 65.5Z" />
        </>
      );
    case 'sorprendido':
      return <ellipse className="rulo-ink" cx="101" cy="64" rx="3.4" ry="4.4" />;
    case 'pensando':
      return <path className="rulo-face" d="M96 63H106" />;
    case 'durmiendo':
      return <path className="rulo-face" d="M97 63Q101 65.5 105 63" />;
    default:
      return <path className="rulo-face" d="M95.5 62Q101 67.5 106.5 62" />;
  }
}

function Extras({ mood }: { mood: MascotMood }) {
  switch (mood) {
    case 'celebrando':
      return (
        <>
          <path className="rulo-spark" d="M16 14C16.5 18.5 18.5 20.5 23 21 18.5 21.5 16.5 23.5 16 28 15.5 23.5 13.5 21.5 9 21 13.5 20.5 15.5 18.5 16 14Z" />
          <path className="rulo-spark" d="M66 10C66.4 13.6 68.4 15.6 72 16 68.4 16.4 66.4 18.4 66 22 65.6 18.4 63.6 16.4 60 16 63.6 15.6 65.6 13.6 66 10Z" />
        </>
      );
    case 'pensando':
      return (
        <g className="rulo-thought">
          <circle cx="72" cy="22" r="2.6" />
          <circle cx="66" cy="13" r="3.6" />
          <circle cx="57" cy="6.5" r="4.6" />
        </g>
      );
    case 'sorprendido':
      return <path className="rulo-line" d="M74 14l-5-5M98 9V2" />;
    case 'durmiendo':
      return (
        <>
          <path className="rulo-line is-thin mascot-z" d="M64 14h8l-8 9h8" />
          <path className="rulo-line is-thin mascot-z mascot-z2" d="M78 4h6l-6 7h6" />
        </>
      );
    default:
      return null;
  }
}

function RuloFigure({ mood }: { mood: MascotMood; size: number }) {
  return (
    <g style={COLORS}>
      {/* El piso: una sombra en Papel; en Holograma, el disco del proyector y su haz, que sube hasta el pie. */}
      <path className="mascot-beam" d="M20 110 L26 101 H90 L96 110 Z" />
      <ellipse className="mascot-ground" cx="57" cy="108" rx="44" ry="3.5" />
      <g className="mascot-figure">
        <g transform="translate(-3 0)">
          <path className="rulo-body" d={BODY} />
          <circle className="rulo-shell" cx="50" cy="64" r="29" />
          <path className="rulo-shine" d="M43 41Q50 37.5 57 38.5" />
          <circle className="rulo-at" cx="50" cy="64" r="7" />
          <path className="rulo-at" d={AT_TAIL} />
          <path className="rulo-line" d={STALKS[mood]} />
          {(mood === 'contento' || mood === 'celebrando' || mood === 'durmiendo') && (
            <g className="rulo-cheek">
              <ellipse cx="93.5" cy="66" rx="3.4" ry="2.2" />
              <ellipse cx="108" cy="66" rx="2.6" ry="2.2" />
            </g>
          )}
          <Eyes mood={mood} />
          <Mouth mood={mood} />
        </g>
      </g>
      <g transform="translate(-3 0)">
        <Extras mood={mood} />
      </g>
    </g>
  );
}

export const RULO: MascotDef = {
  id: 'rulo',
  name: 'Rulo',
  tagline: 'Un caracol con una @ por concha: lento, pero no se salta ni un paso.',
  Figure: RuloFigure,
  // La «cabeza» de un gorro o una corona es lo alto de la concha (en la cabeza le taparía las antenas); los ojos, la
  // punta de las antenas, que cambia con cada cara; el cuello, la cabeza que sube del pie. Ya corridos 3 unidades.
  anchors: (mood) => ({
    head: { x: 47, y: 36, w: 38 },
    eyes: RULO_EYES[mood],
    neck: { x: 94, y: 82, w: 26 },
  }),
  lines: {
    bienvenida: [
      'Hola, soy Rulo. Llevo mi @ a cuestas: en Vim, con ella repites una macro.',
      'Soy Rulo, un caracol con arroba. Voy lento, pero nunca me salto un paso.',
      'Hola, soy Rulo. Sin prisa y sin pausa: así se llega lejos.',
    ],
    saludo: [
      'Hola de nuevo. Dejé un rastro brillante hasta donde quedaste.',
      'Volviste. Mientras tanto avancé dos centímetros. Récord personal.',
      'Qué bueno verte. Un paso más hoy, y otro mañana.',
    ],
    celebra: [
      '¡Llegamos! Despacio, pero llegamos.',
      '¡Bien! Esto lo guardo en el registro q, para repetirlo con @q.',
      '¡Qué avance! A mi ritmo, eso son tres días de viaje.',
      'Me salgo de la concha de la alegría. Casi.',
    ],
    anima: [
      'Terminaste, y eso cuenta. La próxima vuelta sale más suave.',
      'Un caracol también resbala a veces. Lo importante es seguir.',
      'Bien hecho. Lento y constante le gana a rápido y a medias.',
    ],
    sinVidas: [
      'Uy, se acabaron las vidas. Me escondo un segundo y volvemos.',
      'Nada se pierde: lo aprendido queda en la concha. Otra vuelta.',
      'Hasta los caracoles retroceden un poco antes de avanzar.',
    ],
    legendarioFallido: [
      'De memoria cuesta más. Con calma, la próxima sale.',
      'Lo legendario no tiene prisa. Yo tampoco. Otro intento cuando quieras.',
      'Casi. Repite la macro y vuelve a intentarlo.',
    ],
    pruebaFallida: [
      'Saltar no es lo mío: prefiero ir nivel a nivel, y te espero ahí.',
      'Sin atajos esta vez. Los niveles también son un buen camino.',
      'No pasa nada. Nivel a nivel se llega igual, y se ve más paisaje.',
    ],
    sesion: [
      'Sesión terminada. Un poco cada día y llegamos lejos.',
      'Listo por hoy. Dejo un rastro brillante para seguir mañana.',
      'Otra vuelta de la concha. Mañana, la siguiente.',
    ],
    repasoVacio: [
      'Nada pendiente. Me meto en la concha a descansar.',
      'Cola vacía. Buen momento para una siesta lenta.',
      'Todo al día. Hasta yo voy al día, y eso que soy caracol.',
    ],
    sinServidor: [
      'El servidor no responde. Debe ir más lento que yo.',
      'Sin servidor no hay tabla. Lo espero, que esperar se me da bien.',
      'El servidor está en pausa. Yo también, entonces.',
    ],
    puzzles: [
      'Aquí no hay reloj. Piensa con calma, que yo te espero.',
      'Un puzzle a la vez. Es mi único método, y funciona.',
      'Si uno se resiste, rodéalo y vuelve después. Yo lo hago con las piedras.',
      'Todos están abiertos. Empieza por el que tengas más cerca.',
    ],
    talleres: [
      'Un programa se arma como mi concha: una vuelta a la vez.',
      'Paso chico, prueba, paso chico. Así se llega al final.',
      'Si una prueba falla, mira su pista: ahí está el siguiente paso.',
      'Después del taller, el lab: el mismo camino, sin barandas.',
    ],
  },
};
