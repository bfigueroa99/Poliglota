// Patito: el pato de goma del escritorio, al que le explicas tu código en voz alta hasta que encuentras el error tú.
// Flota en su línea de agua, como en la hoja de mascotas (docs/referencias/mascotas.html). Es calmo y de pocas
// palabras; a veces solo dice «cuac». Se abre con el logro `patito`.
//
// Aquí va lo suyo: la forma y sus colores (el amarillo del pato de goma, el ala un tono más oscura, el pico naranja,
// el agua celeste y la cara siempre oscura). El trazo, el brillo y el piso los pone el tema (las variables --mascot-*).

import type { CSSProperties } from 'react';
import type { MascotDef, MascotMood } from './types';

/** Los colores de Patito, iguales en todos los temas y en los dos modos. */
const COLORS = {
  '--patito-yellow': '#ffd43b',
  '--patito-wing': '#f5b82e',
  '--patito-beak': '#ff8a3d',
  '--patito-water': '#5aa9e6',
  '--patito-ink': '#1d1b17',
  '--patito-pink': '#ff8fa3',
  '--patito-white': '#ffffff',
} as CSSProperties;

function Eyes({ mood }: { mood: MascotMood }) {
  switch (mood) {
    case 'celebrando':
      return <path className="patito-face" d="M41 41Q45 35 49 41M55 41Q59 35 63 41" />;
    case 'durmiendo':
      return <path className="patito-face" d="M41.5 40.5Q45 44 48.5 40.5M55.5 40.5Q59 44 62.5 40.5" />;
    case 'sorprendido':
      return (
        <g>
          <path className="patito-face is-thin" d="M40.5 31.5Q45 28.5 49.5 31M54.5 31Q59 28.5 63.5 31.5" />
          <circle className="patito-white patito-face" cx="45" cy="40" r="5" />
          <circle className="patito-white patito-face" cx="59" cy="40" r="5" />
          <circle className="patito-ink" cx="45" cy="40.4" r="2.1" />
          <circle className="patito-ink" cx="59" cy="40.4" r="2.1" />
        </g>
      );
    case 'pensando':
      return (
        <g>
          <path className="patito-face is-thin" d="M54.5 30.5Q59 27 64 29.5" />
          <ellipse className="patito-ink" cx="46.6" cy="38.2" rx="3.6" ry="4.9" />
          <ellipse className="patito-ink" cx="60.6" cy="38.2" rx="3.6" ry="4.9" />
          <circle className="patito-white" cx="47.9" cy="36.2" r="1.3" />
          <circle className="patito-white" cx="61.9" cy="36.2" r="1.3" />
        </g>
      );
    default:
      return (
        <g className="mascot-eyes">
          <ellipse className="patito-ink" cx="45" cy="40" rx="3.6" ry="4.9" />
          <ellipse className="patito-ink" cx="59" cy="40" rx="3.6" ry="4.9" />
          <circle className="patito-white" cx="46.3" cy="38" r="1.3" />
          <circle className="patito-white" cx="60.3" cy="38" r="1.3" />
        </g>
      );
  }
}

/** El pico hace de boca: cerrado y tranquilo; abierto al celebrar; entreabierto de sorpresa; torcido pensando. */
function Beak({ mood }: { mood: MascotMood }) {
  switch (mood) {
    case 'celebrando':
      return (
        <>
          <path className="patito-ink" d="M44 55C48 63.5 56 63.5 60 55Z" />
          <path className="patito-tongue" d="M48.5 59.5Q52 57.6 55.5 59.5 52 62 48.5 59.5Z" />
          <path className="patito-beak" d="M44 55C48 62 56 62 60 55C56 57 48 57 44 55Z" />
          <path className="patito-beak" d="M41 52C45 47 59 47 63 52C57 54 47 54 41 52Z" />
        </>
      );
    case 'sorprendido':
      return (
        <>
          <path className="patito-ink" d="M46 53C47 62 57 62 58 53Z" />
          <path className="patito-beak" d="M46.5 55C48 61.5 56 61.5 57.5 55C55.5 58.5 48.5 58.5 46.5 55Z" />
          <path className="patito-beak" d="M41 51C45 46 59 46 63 51C57 53 47 53 41 51Z" />
        </>
      );
    case 'pensando':
      return (
        <>
          <path className="patito-beak" d="M41 53C45 48 59 48 63 53C59 59 45 59 41 53Z" />
          <path className="patito-face is-thin" d="M44 54.5Q52 55.5 60 53" />
        </>
      );
    default:
      return (
        <>
          <path className="patito-beak" d="M41 53C45 48 59 48 63 53C59 59 45 59 41 53Z" />
          <path className="patito-face is-thin" d="M44 54h16" />
        </>
      );
  }
}

/** El ala: plegada; arriba al celebrar, como quien saluda; abierta de sorpresa. */
const WING: Record<MascotMood, string> = {
  contento: 'M60 78C68 70 82 72 84 82C76 87 66 87 60 78Z',
  celebrando: 'M62 76C63 64 75 57 86 59C87 70 76 79 62 76Z',
  pensando: 'M60 78C68 70 82 72 84 82C76 87 66 87 60 78Z',
  sorprendido: 'M61 77C66 67 80 65 87 72C81 81 68 83 61 77Z',
  durmiendo: 'M60 79C68 72 82 74 84 83C76 87 66 87 60 79Z',
};

function Extras({ mood }: { mood: MascotMood }) {
  switch (mood) {
    case 'celebrando':
      return (
        <>
          <path className="patito-spark" d="M14 15C14.5 19.5 16.5 21.5 21 22 16.5 22.5 14.5 24.5 14 29 13.5 24.5 11.5 22.5 7 22 11.5 21.5 13.5 19.5 14 15Z" />
          <path className="patito-spark" d="M106 8C106.4 11.9 108.1 13.6 112 14 108.1 14.4 106.4 16.1 106 20 105.6 16.1 103.9 14.4 100 14 103.9 13.6 105.6 11.9 106 8Z" />
          <path className="patito-spark" d="M100 36C100.3 38.6 101.4 39.7 104 40 101.4 40.3 100.3 41.4 100 44 99.7 41.4 98.6 40.3 96 40 98.6 39.7 99.7 38.6 100 36Z" />
        </>
      );
    case 'pensando':
      return (
        <g className="patito-thought">
          <circle cx="78" cy="27" r="2.6" />
          <circle cx="86" cy="18" r="3.6" />
          <circle cx="96" cy="8" r="4.6" />
        </g>
      );
    case 'sorprendido':
      return <path className="patito-line" d="M27 25l-6-5M52 16V8M77 25l6-5" />;
    case 'durmiendo':
      return (
        <>
          <path className="patito-line mascot-z" d="M78 26h7l-7 8h7" />
          <path className="patito-line mascot-z mascot-z2" d="M89 8h10l-10 11h10" />
        </>
      );
    default:
      return null;
  }
}

function PatitoFigure({ mood }: { mood: MascotMood; size: number }) {
  return (
    <g style={COLORS}>
      {/* El piso, debajo del agua: una sombra en Papel; en Holograma, el disco del proyector y su haz. */}
      <path className="mascot-beam" d="M36 110 L44 100 H84 L90 110 Z" />
      <ellipse className="mascot-ground" cx="62" cy="110" rx="32" ry="3.5" />
      <g className="mascot-figure">
        <path className="patito-body" d="M24 80C24 64 44 60 62 64C78 62 90 54 98 62C106 74 96 98 66 100C40 102 24 94 24 80Z" />
        <path className="patito-wing" d={WING[mood]} />
        <circle className="patito-body" cx="52" cy="44" r="21" />
        <path className="patito-shine" d="M38 34q4-8 12-10" />
        <g className="patito-cheek">
          <ellipse cx="38.5" cy="50" rx="4" ry="2.5" />
          <ellipse cx="65.5" cy="50" rx="4" ry="2.5" />
        </g>
        <Eyes mood={mood} />
        <Beak mood={mood} />
      </g>
      <path className="patito-water" d="M14 106q8-4 16 0t16 0t16 0t16 0t16 0t16 0" />
      <Extras mood={mood} />
    </g>
  );
}

export const PATITO: MascotDef = {
  id: 'patito',
  name: 'Patito',
  tagline: 'El pato de goma que escucha tu código.',
  Figure: PatitoFigure,
  // La cabeza es la bola de arriba; el cuello, donde la cabeza se junta con el cuerpo.
  anchors: (mood) => ({
    head: { x: 52, y: 24, w: 36 },
    eyes: mood === 'pensando' ? { l: [46.6, 38.2], r: [60.6, 38.2], size: 7 } : { l: [45, 40], r: [59, 40], size: 7 },
    neck: { x: 54, y: 64, w: 34 },
  }),
  lines: {
    bienvenida: [
      'Soy Patito. Explícame tu código; yo escucho. A veces, cuac.',
      'Cuac. Soy Patito. Cuéntame qué quieres aprender.',
      'Hola, soy Patito. Hablo poco y escucho mucho.',
    ],
    saludo: [
      'Cuac. Hola de nuevo. Te escucho.',
      'Volviste. Yo seguía aquí, flotando y escuchando.',
      'Hola otra vez. ¿Qué me vas a contar hoy?',
    ],
    celebra: [
      '¡Cuac! (Significa: lo lograste.)',
      'Cuac, cuac. Muy bien.',
      'Problema resuelto. No tengo nada que agregar.',
      'Bien explicado y bien resuelto. Cuac.',
    ],
    anima: [
      'Terminado. Un error menos para la próxima.',
      'Cuac. (Significa: va bien.)',
      'Despacio también se llega. Y llegaste.',
      'Salió. Lo que costó, se aprendió.',
    ],
    sinVidas: [
      'Cuac… Respira. Lo aprendido se queda.',
      'Se acabaron las vidas. El código sigue aquí, esperando.',
      'Tranquilidad. A veces hay que explicarlo dos veces.',
    ],
    legendarioFallido: [
      'De memoria cuesta más. Cuac.',
      'La memoria flota despacio. Otra vez cuando quieras.',
      'Casi. Repásalo conmigo en voz alta y vuelve.',
    ],
    pruebaFallida: [
      'Mejor nivel por nivel. Yo te escucho en cada uno.',
      'Sin saltos. Paso a paso, como en el agua.',
      'Cuac. (Significa: los niveles valen la pena.)',
    ],
    sesion: [
      'Sesión terminada. Cuac.',
      'Gracias por contármelo todo. Hasta mañana.',
      'Cerramos por hoy. Ahora, a flotar un rato.',
    ],
    repasoVacio: [
      'Nada que repasar. Floto y descanso.',
      'Todo en calma. Cuac… zzz.',
      'Sin pendientes. Me quedo aquí, flotando.',
    ],
    sinServidor: [
      'El servidor no contesta. Lo espero flotando.',
      'Sin respuesta del servidor. Paciencia: ya volverá.',
      'Cuac al servidor. No respondió.',
    ],
    puzzles: [
      'Sin vidas ni reloj. Piénsalo en voz alta; yo escucho.',
      'Elige uno. Explícamelo paso a paso.',
      'Si uno se traba, cuéntamelo. A veces sale solo.',
      'Cuac. (Significa: tómate tu tiempo.)',
    ],
    talleres: [
      'Explícame el paso antes de escribirlo. Te escucho.',
      'Si una prueba no pasa, léemela en voz alta. Cuac.',
      'Un paso a la vez. Los patitos también caminamos así.',
    ],
  },
};
