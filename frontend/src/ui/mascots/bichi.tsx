// Bichi: un bug de los buenos, una mariquita con dos lunares y dos signos de código («;» y «{}») en las alas, como en la
// hoja de mascotas (docs/referencias/mascotas.html). La cara va en la cabeza oscura, con ojos y boca blancos. Es
// irónica y cómplice: se burla de los bugs (sus primos) y nunca de quien se equivoca. Se abre con el logro `bichi`.
//
// Aquí va lo suyo: la forma y sus colores (el rojo de las alas, la tinta de la cabeza, los lunares y los signos, y el
// blanco de la cara). Los signos son trazos y no texto: se ven iguales con las letras de cualquier tema. Las patas,
// las antenas y el borde los pone el tema (las variables --mascot-*), igual que el brillo y el piso.

import type { CSSProperties } from 'react';
import type { MascotDef, MascotMood } from './types';

/** Los colores de Bichi, iguales en todos los temas y en los dos modos. */
const COLORS = {
  '--bichi-red': '#e8553d',
  '--bichi-ink': '#22201b',
  '--bichi-pink': '#ff8fa3',
  '--bichi-white': '#ffffff',
} as CSSProperties;

function Eyes({ mood }: { mood: MascotMood }) {
  switch (mood) {
    case 'celebrando':
      return <path className="bichi-face" d="M50 37.5Q54 31.5 58 37.5M62 37.5Q66 31.5 70 37.5" />;
    case 'durmiendo':
      return <path className="bichi-face" d="M50.5 36Q54 39.5 57.5 36M62.5 36Q66 39.5 69.5 36" />;
    case 'sorprendido':
      return (
        <g>
          <path className="bichi-face is-thin" d="M49.5 27.5Q54 25 58 27.5M62 27.5Q66 25 70.5 27.5" />
          <circle className="bichi-white" cx="54" cy="35.5" r="5.4" />
          <circle className="bichi-white" cx="66" cy="35.5" r="5.4" />
          <circle className="bichi-ink" cx="54" cy="35.8" r="1.9" />
          <circle className="bichi-ink" cx="66" cy="35.8" r="1.9" />
        </g>
      );
    case 'pensando':
      return (
        <g>
          <path className="bichi-face is-thin" d="M61.5 27.5Q66 24 71 26.5" />
          <circle className="bichi-white" cx="54" cy="36" r="4.9" />
          <circle className="bichi-white" cx="66" cy="36" r="4.9" />
          <circle className="bichi-ink" cx="55.6" cy="34.3" r="2.3" />
          <circle className="bichi-ink" cx="67.6" cy="34.3" r="2.3" />
        </g>
      );
    default:
      return (
        <g className="mascot-eyes">
          <circle className="bichi-white" cx="54" cy="36" r="4.9" />
          <circle className="bichi-white" cx="66" cy="36" r="4.9" />
          <circle className="bichi-ink" cx="54" cy="36" r="2.3" />
          <circle className="bichi-ink" cx="66" cy="36" r="2.3" />
        </g>
      );
  }
}

function Mouth({ mood }: { mood: MascotMood }) {
  switch (mood) {
    case 'celebrando':
      return (
        <>
          <path className="bichi-white" d="M53.5 43.5Q60 55 66.5 43.5Z" />
          <path className="bichi-tongue" d="M57 48.6Q60 46.8 63 48.6 60 51 57 48.6Z" />
        </>
      );
    case 'sorprendido':
      return <ellipse className="bichi-white" cx="60" cy="46" rx="2.4" ry="3" />;
    case 'pensando':
      return <path className="bichi-face" d="M55.5 46Q60 43.8 64.5 45" />;
    case 'durmiendo':
      return <path className="bichi-face" d="M57.5 45.5Q60 47 62.5 45.5" />;
    default:
      return <path className="bichi-face" d="M53.5 44.5Q60 51 66.5 44.5" />;
  }
}

/** Las seis patas, por estado: arriba las dos de adelante al celebrar, abiertas de sorpresa, caídas durmiendo. */
const LEGS: Record<MascotMood, string> = {
  contento: 'M33 62l-12-5M31 75H17M34 88l-11 7M87 62l12-5M89 75h14M86 88l11 7',
  celebrando: 'M33 60l-9-12M31 75H17M34 88l-11 7M87 60l9-12M89 75h14M86 88l11 7',
  pensando: 'M33 62l-12-5M31 75H17M34 88l-11 7M87 62l11-8M89 75h14M86 88l11 7',
  sorprendido: 'M33 61l-12-8M31 75l-14-2M34 88l-12 4M87 61l12-8M89 75l14-2M86 88l12 4',
  durmiendo: 'M33 64l-12-2M31 77l-13 3M34 89l-10 8M87 64l12-2M89 77l13 3M86 89l10 8',
};

/** Las antenas con sus puntas: curvas; derechas de sorpresa; una que pregunta pensando; caídas durmiendo. */
const ANTENNAE: Record<MascotMood, { d: string; tips: [number, number][] }> = {
  contento: { d: 'M53 25q-5-11-12-11M67 25q5-11 12-11', tips: [[41, 14], [79, 14]] },
  celebrando: { d: 'M53 25q-4-12-12-14M67 25q4-12 12-14', tips: [[41, 11], [79, 11]] },
  pensando: { d: 'M53 25q-5-11-12-11M67 25q7-6 4-15', tips: [[41, 14], [71, 10]] },
  sorprendido: { d: 'M54 24l-6-14M66 24l6-14', tips: [[48, 10], [72, 10]] },
  durmiendo: { d: 'M53 25q-6-7-14-4M67 25q6-7 14-4', tips: [[39, 21], [81, 21]] },
};

function Extras({ mood }: { mood: MascotMood }) {
  switch (mood) {
    case 'celebrando':
      return (
        <>
          <path className="bichi-spark" d="M12 11C12.5 15.5 14.5 17.5 19 18 14.5 18.5 12.5 20.5 12 25 11.5 20.5 9.5 18.5 5 18 9.5 17.5 11.5 15.5 12 11Z" />
          <path className="bichi-spark" d="M108 6C108.4 9.9 110.1 11.6 114 12 110.1 12.4 108.4 14.1 108 18 107.6 14.1 105.9 12.4 102 12 105.9 11.6 107.6 9.9 108 6Z" />
          <path className="bichi-spark" d="M108 40C108.3 42.6 109.4 43.7 112 44 109.4 44.3 108.3 45.4 108 48 107.7 45.4 106.6 44.3 104 44 106.6 43.7 107.7 42.6 108 40Z" />
        </>
      );
    case 'pensando':
      return (
        <g className="bichi-thought">
          <circle cx="92" cy="25" r="2.6" />
          <circle cx="100" cy="16" r="3.6" />
          <circle cx="109" cy="6" r="4.6" />
        </g>
      );
    case 'sorprendido':
      return <path className="bichi-line" d="M30 30l-6-5M90 30l6-5" />;
    case 'durmiendo':
      return (
        <>
          <path className="bichi-line mascot-z" d="M86 26h7l-7 8h7" />
          <path className="bichi-line mascot-z mascot-z2" d="M97 8h10l-10 11h10" />
        </>
      );
    default:
      return null;
  }
}

function BichiFigure({ mood }: { mood: MascotMood; size: number }) {
  const antennae = ANTENNAE[mood];
  return (
    <g style={COLORS}>
      {/* El piso: una sombra en Papel; en Holograma, el disco del proyector y su haz, que sube hasta el cuerpo. */}
      <path className="mascot-beam" d="M36 108 L44 96 H76 L84 108 Z" />
      <ellipse className="mascot-ground" cx="60" cy="108" rx="28" ry="3.5" />
      <g className="mascot-figure">
        <path className="bichi-line" d={LEGS[mood]} />
        <ellipse className="bichi-body" cx="60" cy="73" rx="30" ry="28" />
        <path className="bichi-line" d="M60 47v53" />
        <circle className="bichi-ink" cx="45" cy="66" r="4.6" />
        <circle className="bichi-ink" cx="75" cy="66" r="4.6" />
        {/* «;» y «{}», dibujados. */}
        <path className="bichi-glyph" d="M45.6 83.4v.1M45.6 88.6v1.2q0 2.4-2 3.6M71 81.5q-2.5 0-2.5 2.5v2q0 2-2 2 2 0 2 2v2q0 2.5 2.5 2.5M77 81.5q2.5 0 2.5 2.5v2q0 2 2 2-2 0-2 2v2q0 2.5-2.5 2.5" />
        <path className="bichi-line" d={antennae.d} />
        {antennae.tips.map(([cx, cy]) => (
          <circle key={cx} className="bichi-tip" cx={cx} cy={cy} r="3" />
        ))}
        <circle className="bichi-head" cx="60" cy="38" r="16" />
        <Eyes mood={mood} />
        <Mouth mood={mood} />
      </g>
      <Extras mood={mood} />
    </g>
  );
}

export const BICHI: MascotDef = {
  id: 'bichi',
  name: 'Bichi',
  tagline: 'Un bug simpático: sí, un bug, pero de los buenos.',
  Figure: BichiFigure,
  // La cabeza es la bola negra (las antenas salen por debajo del gorro); el cuello, donde la cabeza toca el caparazón.
  anchors: () => ({
    head: { x: 60, y: 23, w: 30 },
    eyes: { l: [54, 36], r: [66, 36], size: 7 },
    neck: { x: 60, y: 53, w: 30 },
  }),
  lines: {
    bienvenida: [
      'Sí, soy Bichi, un bug. De los buenos: te muestro dónde se esconden mis primos.',
      'Hola, soy Bichi. Conozco a todos los bugs de la familia y te los voy a presentar.',
      'Soy Bichi. Los bugs me tienen miedo: soy la que los delata.',
    ],
    saludo: [
      'Hola de nuevo. Mis primos se escondieron en cuanto llegaste.',
      'Volviste. Los bugs ya se están poniendo nerviosos.',
      'Qué bueno verte. Hay bugs por cazar y sé dónde viven.',
    ],
    celebra: [
      'Error 404: excusas no encontradas. ¡Así se juega!',
      'Ganaste esta ronda. Los bugs van a pedir revancha.',
      'Buena jugada. Mis primos ya están tomando apuntes.',
      'Victoria. Esta la cuento en la reunión familiar de bugs.',
    ],
    anima: [
      'Salió, con algún bug de recuerdo. Los bugs se aprenden mejor de cerca.',
      'Algún primo mío se coló, pero el resto quedó impecable.',
      'Terminado. Los bugs que viste hoy ya no te van a sorprender.',
      'Hubo un par de bugs. Ellos se lo pierden: ahora los conoces.',
    ],
    sinVidas: [
      'Esta vez ganaron mis primos. Que no se acostumbren.',
      'Los bugs se pusieron pesados. Otra vuelta y los atrapamos.',
      'No eres tú: es un bug con muy mala actitud. Revancha cuando quieras.',
    ],
    legendarioFallido: [
      'De memoria, los bugs se esconden mejor. Ya los vamos a encontrar.',
      'Modo legendario: los bugs también suben de nivel. Otra vez cuando quieras.',
      'Ese bug sabía que ibas sin ayuda. Qué descaro. La próxima es tuya.',
    ],
    pruebaFallida: [
      'El atajo tenía un bug. El camino largo, en cambio, funciona.',
      'Saltar niveles es como saltarse las pruebas: siempre aparece algo.',
      'Los niveles tienen bugs que vale la pena conocer. Te los presento.',
    ],
    sesion: [
      'Hoy les diste guerra a los bugs. Hasta mañana.',
      'Mis primos ya te tienen respeto. Que siga así.',
      'Se acabó por hoy. Los bugs se fueron a contar lo que les pasó.',
    ],
    repasoVacio: [
      'Cola vacía y ni un bug a la vista. Siesta de bicho.',
      'Sin pendientes. Hasta los bugs se fueron a dormir.',
      'Todo al día. Me acurruco bajo una hoja y descanso.',
    ],
    sinServidor: [
      'El servidor no contesta. Sospecho de un primo mío.',
      'Sin servidor. Yo no fui, lo juro.',
      'El servidor se tomó el día. Yo no tuve nada que ver, esta vez.',
    ],
    puzzles: [
      'Sin vidas ni reloj: aquí los bugs no muerden.',
      'Elige uno. Todos tienen un truco escondido, como buenos bugs.',
      'Si uno se resiste, cámbialo. Los bugs odian que los ignoren.',
      'Un puzzle es un bug con buenos modales: te avisa que está ahí.',
    ],
    talleres: [
      'Aquí cada prueba es una trampa para bichos como yo.',
      'Si sale un error, tranquilidad: conozco a toda la familia.',
      'Un paso chico deja pocos escondites. Así me cuesta colarme.',
    ],
  },
};
