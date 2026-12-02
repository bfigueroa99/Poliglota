// Tilde: la virgulilla que hace de la n una ñ, y el ~ que en Vim cambia mayúsculas y minúsculas. Una ola coral con
// patas y la cara en la cresta de la izquierda, como en la hoja de mascotas (docs/referencias/mascotas.html). Habla
// como una ola: juguetona, con juegos de palabras, y orgullosa de su idioma. Se abre con el logro `tilde`.
//
// Aquí va lo suyo: la forma y sus colores (el coral, la cara siempre oscura, las mejillas rosadas). El cuerpo es un
// trazo grueso y no un relleno: el borde es un trazo más ancho, en el color del tema, debajo del coral. El trazo, el
// brillo y el piso los pone el tema (las variables --mascot-*).

import type { CSSProperties } from 'react';
import type { MascotDef, MascotMood } from './types';

/** Los colores de Tilde, iguales en todos los temas y en los dos modos. */
const COLORS = {
  '--tilde-coral': '#ff7a59',
  '--tilde-ink': '#1d1b17',
  '--tilde-pink': '#ff8fa3',
  '--tilde-white': '#ffffff',
} as CSSProperties;

// La ola: el mismo camino dos veces, primero el borde (más ancho) y encima el coral.
const WAVE = 'M16 74C26 44 50 40 60 60S92 84 104 52';

function Eyes({ mood }: { mood: MascotMood }) {
  switch (mood) {
    case 'celebrando':
      return <path className="tilde-face" d="M28 47Q32 40.5 36 47M40 47Q44 40.5 48 47" />;
    case 'durmiendo':
      return <path className="tilde-face" d="M28.5 46.5Q32 50 35.5 46.5M40.5 46.5Q44 50 47.5 46.5" />;
    case 'sorprendido':
      return (
        <g>
          <circle className="tilde-white tilde-face" cx="32" cy="46" r="4.6" />
          <circle className="tilde-white tilde-face" cx="44.5" cy="46" r="4.6" />
          <circle className="tilde-ink" cx="32" cy="46.4" r="2" />
          <circle className="tilde-ink" cx="44.5" cy="46.4" r="2" />
        </g>
      );
    case 'pensando':
      return (
        <g>
          <path className="tilde-face is-thin" d="M41 39.5Q44.5 37 48.5 38.5" />
          <ellipse className="tilde-ink" cx="33.4" cy="45" rx="3.3" ry="4.5" />
          <ellipse className="tilde-ink" cx="45.4" cy="45" rx="3.3" ry="4.5" />
          <circle className="tilde-white" cx="34.6" cy="43.2" r="1.2" />
          <circle className="tilde-white" cx="46.6" cy="43.2" r="1.2" />
        </g>
      );
    default:
      return (
        <g className="mascot-eyes">
          <ellipse className="tilde-ink" cx="32" cy="46" rx="3.3" ry="4.5" />
          <ellipse className="tilde-ink" cx="44" cy="46" rx="3.3" ry="4.5" />
          <circle className="tilde-white" cx="33.2" cy="44.1" r="1.2" />
          <circle className="tilde-white" cx="45.2" cy="44.1" r="1.2" />
        </g>
      );
  }
}

function Mouth({ mood }: { mood: MascotMood }) {
  switch (mood) {
    case 'celebrando':
      return (
        <>
          <path className="tilde-ink" d="M31.5 54Q38 66.5 44.5 54Z" />
          <path className="tilde-tongue" d="M35 58.6Q38 56.4 41 58.6 38 61.4 35 58.6Z" />
        </>
      );
    case 'sorprendido':
      return <ellipse className="tilde-ink" cx="38.2" cy="56.5" rx="2.6" ry="3.2" />;
    case 'pensando':
      return <path className="tilde-face" d="M34 56.5Q38 54.5 42.5 55.5" />;
    case 'durmiendo':
      return <path className="tilde-face" d="M35.5 56Q38 57.8 40.5 56" />;
    default:
      return <path className="tilde-face" d="M31.5 54.5Q38 61 44.5 54.5" />;
  }
}

/** Las patas: firmes; al celebrar, abiertas, como quien da un salto. */
const LEGS: Record<MascotMood, string> = {
  contento: 'M70 92l-3 12M86 88l3 12',
  celebrando: 'M70 92l-6 11M86 88l6 11',
  pensando: 'M70 92l-3 12M86 88l3 12',
  sorprendido: 'M70 92l-4 12M86 88l4 12',
  durmiendo: 'M70 92l-2 12M86 88l2 12',
};

function Extras({ mood }: { mood: MascotMood }) {
  switch (mood) {
    case 'celebrando':
      return (
        <>
          <path className="tilde-spark" d="M13 13C13.5 17.5 15.5 19.5 20 20 15.5 20.5 13.5 22.5 13 27 12.5 22.5 10.5 20.5 6 20 10.5 19.5 12.5 17.5 13 13Z" />
          <path className="tilde-spark" d="M106 7C106.4 10.9 108.1 12.6 112 13 108.1 13.4 106.4 15.1 106 19 105.6 15.1 103.9 13.4 100 13 103.9 12.6 105.6 10.9 106 7Z" />
          <path className="tilde-spark" d="M63 15C63.3 17.6 64.4 18.7 67 19 64.4 19.3 63.3 20.4 63 23 62.7 20.4 61.6 19.3 59 19 61.6 18.7 62.7 17.6 63 15Z" />
        </>
      );
    case 'pensando':
      return (
        <g className="tilde-thought">
          <circle cx="56" cy="31" r="2.4" />
          <circle cx="63" cy="22" r="3.4" />
          <circle cx="72" cy="12" r="4.4" />
        </g>
      );
    case 'sorprendido':
      return <path className="tilde-line" d="M15 37l-6-5M34 28v-8M54 34l5-5" />;
    case 'durmiendo':
      return (
        <>
          <path className="tilde-line mascot-z" d="M52 27h7l-7 8h7" />
          <path className="tilde-line mascot-z mascot-z2" d="M62 9h10l-10 11h10" />
        </>
      );
    default:
      return null;
  }
}

function TildeFigure({ mood }: { mood: MascotMood; size: number }) {
  return (
    <g style={COLORS}>
      {/* El piso: una sombra en Papel; en Holograma, el disco del proyector y su haz, bajo: la ola no llega al piso. */}
      <path className="mascot-beam" d="M34 108 L42 101 H82 L90 108 Z" />
      <ellipse className="mascot-ground" cx="62" cy="108" rx="34" ry="3.5" />
      <g className="mascot-figure">
        <path className="tilde-line" d={LEGS[mood]} />
        <path className="tilde-edge" d={WAVE} />
        <path className="tilde-body" d={WAVE} />
        <path className="tilde-shine" d="M89.5 61Q92.5 57 96 54" />
        {mood !== 'sorprendido' && (
          <g className="tilde-cheek">
            <ellipse cx="26" cy="56" rx="4" ry="2.5" />
            <ellipse cx="50" cy="56" rx="4" ry="2.5" />
          </g>
        )}
        <Eyes mood={mood} />
        <Mouth mood={mood} />
      </g>
      <Extras mood={mood} />
    </g>
  );
}

export const TILDE: MascotDef = {
  id: 'tilde',
  name: 'Tilde',
  tagline: 'La tilde de la ñ (y el ~ de Vim), hecha ola.',
  Figure: TildeFigure,
  // La cabeza es la primera loma de la ola; el cuello, la bajada entre las dos lomas.
  anchors: (mood) => ({
    head: { x: 38, y: 34, w: 26 },
    eyes: mood === 'pensando' ? { l: [33.4, 45], r: [45.4, 45], size: 6.5 } : { l: [32, 46], r: [44.5, 46], size: 6.5 },
    neck: { x: 60, y: 62, w: 28 },
  }),
  lines: {
    bienvenida: [
      'Hola, soy Tilde: la de la ñ y la del ~ de Vim. Doble trabajo, cero vacaciones.',
      '¡Ola! Digo, ¡hola! Soy Tilde, la que convierte una n en una ñ.',
      'Soy Tilde, la ola de la ñ. Elige una pista y te acompaño.',
    ],
    saludo: [
      'Hola otra vez. La ola volvió a la orilla, justo a tiempo.',
      '¡Ola de nuevo! La ñ y yo te estábamos esperando.',
      'Volvió la marea. ¿Remamos un rato más?',
    ],
    celebra: [
      '¡Qué ola! Y eso que yo de olas sé bastante.',
      '¡Así se hace! Esto merece una ñ en mayúsculas: Ñ.',
      '¡En la cresta de la ola! Quédate ahí arriba un rato.',
      '¡Qué maravilla! Hasta la ñ se puso de pie para aplaudir.',
    ],
    anima: [
      'Toda ola tiene su bajada. Lo que importa es que llegaste a la orilla.',
      'Terminado. La próxima ola viene con más fuerza.',
      'Salió. Hasta las olas más lindas traen un poco de espuma.',
      'Cada error es una ola que ya pasó. Lo que queda es lo aprendido.',
    ],
    sinVidas: [
      'Uy, esta ola te revolcó. Sacúdete la arena y vuelve cuando quieras.',
      'Se acabaron las vidas, no las ganas. El mar sigue ahí.',
      'Hasta la ñ necesitó práctica para ponerse el sombrero. Otra vuelta y sale.',
    ],
    legendarioFallido: [
      'De memoria, hasta las olas se confunden de orilla. A la próxima.',
      'Lo legendario se escribe con mayúscula y con paciencia. Otra vez cuando quieras.',
      'Casi. La memoria es como el mar: va y viene, y siempre vuelve.',
    ],
    pruebaFallida: [
      'Sin atajos: las olas también llegan una a una. Los niveles te esperan.',
      'Mejor nadar desde la orilla: los niveles tienen lo que falta.',
      'Saltar no salió, pero recorrer los niveles es la mejor parte del viaje.',
    ],
    sesion: [
      'Hasta aquí la ola de hoy. La ñ te saluda con el sombrero.',
      'Ola tras ola, así se aprende. Mañana, otra.',
      'La marea se retira por hoy. Gracias por remar conmigo.',
    ],
    repasoVacio: [
      'Nada pendiente: mar en calma. Me echo a dormir una siesta.',
      'Sin repasos por hoy. Hasta las olas descansan.',
      'Todo al día. Me acuesto en la orilla a soñar con eñes.',
    ],
    sinServidor: [
      'El servidor no responde. Debe estar de vacaciones en la playa.',
      'Sin señal del servidor. Fíjate: «señal» también lleva ñ.',
      'El servidor se quedó dormido. Yo también voy a soñar un rato.',
    ],
    puzzles: [
      'Sin vidas ni reloj: aquí se piensa con la calma del mar en la mañana.',
      'Todos abiertos. Elige el que te llame y nos tiramos de cabeza.',
      'Un buen puzzle es como un trabalenguas: sale despacito.',
      'Si uno se resiste, prueba otro: las olas tampoco llegan en orden.',
    ],
    talleres: [
      'Línea a línea, como las olas: el programa crece solito.',
      'Escribe con calma; Ctrl+Enter comprueba cuando quieras.',
      'Una prueba que no pasa no es un tropiezo: es la ola que sigue.',
    ],
  },
};
