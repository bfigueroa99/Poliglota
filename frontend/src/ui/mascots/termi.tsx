// Termi: una terminal chica, un monitor con su soporte, con la cara dibujada en la pantalla. Los ojos son barras y la
// boca, el prompt «>_» con su cursor; pensando muestra «…» y celebrando abre la boca. Su voz es humor seco de terminal
// (códigos de salida, colas, barras de progreso), pero se alegra de verdad. Se abre con el logro `termi`.
//
// Aquí va lo suyo: la forma y su color, el gris de la carcasa, el mismo en todos los temas. La pantalla es oscura en
// todos, como el editor Vim, y la cara va en sus dos colores de fiesta (--screen, --neon-cyan y --neon-magenta, de cada
// capa). El trazo, el brillo y el piso los pone el tema (las variables --mascot-*): en Holograma, el contorno cian que
// brilla sobre el disco del proyector; en Papel, la tinta del cuaderno y una sombra tenue.

import type { CSSProperties } from 'react';
import type { MascotDef, MascotMood } from './types';

/** El color de Termi: el gris de la carcasa. */
const COLORS = {
  '--termi-gray': '#c2c7cd',
} as CSSProperties;

/** Los ojos, en la pantalla: barras (contento), «^ ^» (celebrando), mirando arriba (pensando), anillos y rayas. */
function Eyes({ mood }: { mood: MascotMood }) {
  switch (mood) {
    case 'celebrando':
      return <path className="termi-face" d="M44 43l6-7 6 7M64 43l6-7 6 7" />;
    case 'durmiendo':
      return <path className="termi-face" d="M44 41h12M64 41h12" />;
    case 'sorprendido':
      return (
        <g>
          <circle className="termi-face" cx="50" cy="40" r="5.5" />
          <circle className="termi-face" cx="70" cy="40" r="5.5" />
          <circle className="termi-ink" cx="50" cy="40" r="1.8" />
          <circle className="termi-ink" cx="70" cy="40" r="1.8" />
        </g>
      );
    case 'pensando':
      return (
        <g>
          <rect className="termi-ink" x="49.5" y="33" width="5" height="8" rx="1.4" />
          <rect className="termi-ink" x="69.5" y="33" width="5" height="8" rx="1.4" />
        </g>
      );
    default:
      return (
        <g className="mascot-eyes">
          <rect className="termi-ink" x="47.5" y="35" width="5" height="10" rx="1.4" />
          <rect className="termi-ink" x="67.5" y="35" width="5" height="10" rx="1.4" />
        </g>
      );
  }
}

/** La boca: el prompt «>_» con su cursor; «…» pensando; abierta al celebrar; una «o» sorprendida. */
function Mouth({ mood }: { mood: MascotMood }) {
  switch (mood) {
    case 'celebrando':
      return (
        <>
          <path className="termi-ink" d="M50 51h20q0 11-10 11t-10-11Z" />
          <path className="termi-cursor" d="M55 59q5-3.5 10 0q-5 3-10 0Z" />
        </>
      );
    case 'pensando':
      return (
        <g className="termi-ink">
          <circle cx="51" cy="57" r="2" />
          <circle cx="60" cy="57" r="2" />
          <circle cx="69" cy="57" r="2" />
        </g>
      );
    case 'sorprendido':
      return <circle className="termi-face" cx="60" cy="57" r="3.6" />;
    case 'durmiendo':
      return <path className="termi-face" d="M55 57h10" />;
    default:
      return (
        <>
          <path className="termi-face" d="M49 50l6 4.5-6 4.5" />
          <rect className="termi-cursor termi-blink" x="58" y="57" width="11" height="3" rx="0.8" />
        </>
      );
  }
}

/** Los brazos: dos cables finos que salen de los costados del monitor, uno por estado. */
const ARMS: Record<MascotMood, string> = {
  contento: 'M20 52Q11 55 10 66M100 52Q109 55 110 66',
  celebrando: 'M20 46Q10 38 9 26M100 46Q110 38 111 26',
  pensando: 'M20 54Q12 60 12 70M100 50Q113 46 106 32',
  sorprendido: 'M20 48Q11 46 5 40M100 48Q109 46 115 40',
  durmiendo: 'M20 56Q15 64 16 74M100 56Q105 64 104 74',
};

function Extras({ mood }: { mood: MascotMood }) {
  switch (mood) {
    case 'celebrando':
      return (
        <>
          <path className="termi-spark" d="M14 10C14.5 14.5 16.5 16.5 21 17 16.5 17.5 14.5 19.5 14 24 13.5 19.5 11.5 17.5 7 17 11.5 16.5 13.5 14.5 14 10Z" />
          <path className="termi-spark is-special" d="M106 4C106.4 7.6 108.4 9.6 112 10 108.4 10.4 106.4 12.4 106 16 105.6 12.4 103.6 10.4 100 10 103.6 9.6 105.6 7.6 106 4Z" />
        </>
      );
    case 'pensando':
      return (
        <g className="termi-thought">
          <circle cx="104" cy="18" r="2.4" />
          <circle cx="110" cy="10" r="3.2" />
        </g>
      );
    case 'sorprendido':
      return <path className="termi-line" d="M14 14l-5-5M106 14l5-5M60 8V2" />;
    case 'durmiendo':
      return (
        <g>
          <path className="termi-line mascot-z" d="M98 8h7l-7 8h7" />
          <path className="termi-line mascot-z mascot-z2" d="M108 0h8l-8 9h8" />
        </g>
      );
    default:
      return null;
  }
}

function TermiFigure({ mood }: { mood: MascotMood; size: number }) {
  return (
    <g style={COLORS}>
      {/* El piso: el disco del proyector y el haz de luz que sube hasta el pie en Holograma; una sombra en Papel. */}
      <path className="mascot-beam" d="M38 110 L44 96 H76 L82 110 Z" />
      <ellipse className="mascot-ground" cx="60" cy="110" rx="27" ry="4.5" />
      <g className="mascot-figure">
        <path className="termi-line" d={ARMS[mood]} />
        <rect className="termi-shell" x="53" y="80" width="14" height="10" rx="1.5" />
        <rect className="termi-shell" x="40" y="89" width="40" height="7" rx="3" />
        <rect className="termi-shell" x="20" y="14" width="80" height="66" rx="10" />
        <rect className="termi-screen" x="28" y="22" width="64" height="48" rx="5" />
        <rect className="termi-scan" x="29" y="22.5" width="62" height="2.5" rx="1" />
        <circle className="termi-led" cx="88" cy="75" r="1.8" />
        <Eyes mood={mood} />
        <Mouth mood={mood} />
      </g>
      <Extras mood={mood} />
    </g>
  );
}

export const TERMI: MascotDef = {
  id: 'termi',
  name: 'Termi',
  tagline: 'Una terminal chica, con la cara en la pantalla.',
  Figure: TermiFigure,
  // La cabeza es lo alto del monitor; los ojos, los de la pantalla; el cuello, el soporte.
  anchors: () => ({
    head: { x: 60, y: 15, w: 78 },
    eyes: { l: [50, 39], r: [70, 39], size: 8 },
    neck: { x: 60, y: 85, w: 22 },
  }),
  lines: {
    bienvenida: [
      'Hola, soy Termi. Espero tu primer comando: elegir una pista.',
      'Soy Termi, la terminal de la casa. Tú escribes y yo devuelvo el código de salida.',
      'Termi en línea. Sesión nueva, historial vacío: todo por estrenar.',
    ],
    saludo: [
      'Sesión restaurada. Todo quedó tal como lo dejaste.',
      'Conexión establecida. Esperando tu siguiente comando.',
      'Proceso reanudado. Último estado guardado: con ganas de aprender.',
    ],
    celebra: [
      'Proceso terminado con código 0. Es lo mejor que te puedo decir.',
      '[##########] 100 %. No conozco una barra de progreso más linda.',
      'Despliegue exitoso. Este log lo guardo para siempre.',
      'make: objetivo cumplido. Mi ventilador gira de emoción.',
    ],
    anima: [
      'Terminado con advertencias. Compila, y eso ya es mucho.',
      'Código 0 con un par de warnings. Lo demás se depura en la revancha.',
      '[#######---] Buen avance. La próxima vez, la barra entera.',
      'Hubo tropiezos, pero el proceso llegó al final. Eso cuenta.',
    ],
    sinVidas: [
      'Proceso detenido con código 1. Nada grave: se reinicia y vuelve a correr.',
      'Este intento se cayó, pero lo aprendido sigue en memoria.',
      'Sin vidas, pero con caché: lo de esta vuelta no se borra.',
    ],
    legendarioFallido: [
      'De memoria cuesta más: el caché todavía se está llenando.',
      'Modo legendario: código 1. Otra ejecución cuando quieras.',
      'Sin --help a mano, todo cuesta más. El reintento está en el historial.',
    ],
    pruebaFallida: [
      'Salto cancelado. Los niveles siguen en la cola y no se van a ningún lado.',
      'Mejor instalar paso a paso: así no falta ninguna dependencia.',
      'El atajo devolvió código 1. El camino largo también compila.',
    ],
    sesion: [
      'Sesión cerrada. Tu yo del futuro recibe el commit.',
      'Todo escrito en disco. Lo que se practica no se oxida.',
      'Fin del proceso por hoy. Mañana, otra ejecución.',
    ],
    repasoVacio: [
      'Cola vacía: 0 tareas pendientes. Entro en modo de suspensión.',
      'top: 0 procesos activos. Aprovecho para bajar el brillo un rato.',
      'Sin pendientes. Despiértame con cualquier tecla.',
    ],
    sinServidor: [
      'Ping al servidor: sin respuesta. Mientras tanto, ahorro energía.',
      'Error 503: la tabla duerme. Lo entiendo perfectamente.',
      'Conexión rechazada: el servidor no está escuchando. Reintento después.',
    ],
    puzzles: [
      'Aquí no hay vidas ni reloj: el proceso corre a tu ritmo.',
      'Todos abiertos, sin orden de ejecución. Empieza por el que te llame.',
      'Entrada: un puzzle. Salida esperada: tu solución. Tiempo límite: ninguno.',
      'Si uno se cuelga, prueba otro y vuelve después. A mí me funciona.',
    ],
    talleres: [
      'Compilar de a poco nunca falló: un paso, Ctrl+Enter y el siguiente.',
      'Las pruebas son mi parte favorita: dicen exactamente qué falta.',
      'Si sale un error, léelo entero: trae la línea.',
      'El lab es producción: sin guía, solo las historias y sus pruebas.',
    ],
  },
};
