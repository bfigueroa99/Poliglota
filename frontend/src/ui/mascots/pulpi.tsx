// Pulpi: un pulpo políglota, con un tentáculo para cada lenguaje. Es lo más parecido al nombre de la app: aprender
// muchos lenguajes a la vez, cada uno a su ritmo. Hace mil cosas y todas con calma; se ríe de sus propios enredos.
// Se abre con el logro «Políglota» (terminar niveles de cinco pistas distintas).
//
// Aquí va lo suyo: la cabeza lila con sus manchas, los tentáculos (un tubo: el borde del tema y el lila encima, como
// la ola de Tilde) y, al celebrar, dos tentáculos en alto con un `{}` y un `>_`. Las caras son las piezas comunes
// (parts.tsx). El trazo, el brillo y el piso los pone el tema.

import type { MascotDef, MascotMood } from './types';
import { Alarm, BigEyes, BlinkEyes, Cheeks, FlatMouth, HappyEyes, OpenMouth, Oh, SleepEyes, SleepMouth, Smile, Spark, ThinkEyes, Thought, Zs } from './parts';

/** Los colores de Pulpi, iguales en todos los temas y en los dos modos. */
const C = { body: '#b78bff', spot: '#9566f0', card: '#ffffff' };

/** Los cuatro tentáculos de abajo, que no cambian. */
const LOW = ['M42 66Q30 80 26 94', 'M52 72Q48 88 46 100', 'M68 72Q72 88 74 100', 'M78 66Q90 80 94 94'];

/** Los dos de los lados: caídos, en alto al celebrar, uno rascándose la cabeza al pensar, abiertos de sorpresa. */
const SIDES: Record<MascotMood, string[]> = {
  contento: ['M34 62Q22 70 18 84', 'M86 62Q98 70 102 84'],
  celebrando: ['M36 62Q20 54 16 38', 'M84 62Q100 54 104 38'],
  pensando: ['M34 62Q22 70 18 84', 'M86 60Q102 56 94 42'],
  sorprendido: ['M32 60Q18 58 12 50', 'M88 60Q102 58 108 50'],
  durmiendo: ['M36 66Q28 78 38 84', 'M84 66Q92 78 82 84'],
};

function Tentacle({ d }: { d: string }) {
  return (
    <>
      <path className="mz-edge" strokeWidth="13" d={d} />
      <path className="mz-tube" stroke={C.body} strokeWidth="7.5" d={d} />
    </>
  );
}

/** Una tarjetita con un símbolo de código, en la punta de un tentáculo: `{}` o `>_`, dibujados (no con texto). */
function Card({ x, y, glyph }: { x: number; y: number; glyph: 'braces' | 'prompt' }) {
  const d =
    glyph === 'braces'
      ? `M${x - 3} ${y - 5}q-2 0-2 2v1.5q0 1.5-1.5 1.5 1.5 0 1.5 1.5v1.5q0 2 2 2M${x + 3} ${y - 5}q2 0 2 2v1.5q0 1.5 1.5 1.5-1.5 0-1.5 1.5v1.5q0 2-2 2`
      : `M${x - 5} ${y - 3}l3.5 3-3.5 3M${x + 1} ${y + 3}h5`;
  return (
    <>
      <rect className="mz-shape is-thin" fill={C.card} x={x - 10} y={y - 8} width="20" height="16" rx="5" />
      <path className="mz-face is-thin" d={d} />
    </>
  );
}

const L: [number, number] = [51, 48];
const R: [number, number] = [69, 48];

function Face({ mood }: { mood: MascotMood }) {
  switch (mood) {
    case 'celebrando':
      return (
        <>
          <HappyEyes l={[51, 49]} r={[69, 49]} />
          <Cheeks l={43} r={77} y={57} />
          <OpenMouth x={60} y={57} />
        </>
      );
    case 'pensando':
      return (
        <>
          <ThinkEyes l={L} r={R} />
          <FlatMouth x={60} y={59} />
        </>
      );
    case 'sorprendido':
      return (
        <>
          <BigEyes l={[51, 47]} r={[69, 47]} size={6.8} />
          <Oh x={60} y={61} />
        </>
      );
    case 'durmiendo':
      return (
        <>
          <SleepEyes l={[51, 49]} r={[69, 49]} />
          <Cheeks l={43} r={77} y={57} />
          <SleepMouth x={60} y={58} />
        </>
      );
    default:
      return (
        <>
          <BlinkEyes l={L} r={R} />
          <Cheeks l={43} r={77} y={57} />
          <Smile x={60} y={58} />
        </>
      );
  }
}

function Extras({ mood }: { mood: MascotMood }) {
  switch (mood) {
    case 'celebrando':
      return (
        <>
          <Card x={16} y={30} glyph="braces" />
          <Card x={104} y={30} glyph="prompt" />
          <Spark x={60} y={10} s={0.9} />
        </>
      );
    case 'pensando':
      return <Thought x={96} y={30} />;
    case 'sorprendido':
      return <Alarm l={[34, 26]} r={[86, 26]} top={[60, 14]} />;
    case 'durmiendo':
      return <Zs x={88} y={24} />;
    default:
      return null;
  }
}

function PulpiFigure({ mood }: { mood: MascotMood; size: number }) {
  return (
    <g>
      {/* El piso: una sombra en Papel; en Holograma, el disco del proyector y su haz, que sube hasta los tentáculos. */}
      <path className="mascot-beam" d="M28 110 L36 98 H84 L92 110 Z" />
      <ellipse className="mascot-ground" cx="60" cy="109" rx="34" ry="3.5" />
      <g className="mascot-figure">
        {[...LOW, ...SIDES[mood]].map((d) => (
          <Tentacle key={d} d={d} />
        ))}
        <path className="mz-shape" fill={C.body} d="M30 60C28 34 42 20 60 20S92 34 90 60C90 70 80 74 60 74S30 70 30 60Z" />
        <path className="mz-shine" d="M42 30Q48 25 55 24" />
        <circle fill={C.spot} cx="40" cy="62" r="2" />
        <circle fill={C.spot} cx="80" cy="62" r="2" />
        <circle fill={C.spot} cx="76" cy="30" r="2.4" />
        <Face mood={mood} />
      </g>
      <Extras mood={mood} />
    </g>
  );
}

export const PULPI: MascotDef = {
  id: 'pulpi',
  name: 'Pulpi',
  tagline: 'Un pulpo políglota: un tentáculo para cada lenguaje.',
  Figure: PulpiFigure,
  // La cabeza es lo alto de la cúpula; el cuello, donde la cabeza se junta con los tentáculos.
  anchors: (mood) => ({
    head: { x: 60, y: 21, w: 40 },
    eyes: mood === 'pensando' ? { l: [52.2, 46], r: [70.2, 46], size: 7.5 } : { l: [51, 48], r: [69, 48], size: mood === 'sorprendido' ? 9 : 7.5 },
    neck: { x: 60, y: 73, w: 46 },
  }),
  lines: {
    bienvenida: [
      'Hola, soy Pulpi. Ocho tentáculos, ocho lenguajes. Bueno, voy en seis.',
      'Soy Pulpi, el pulpo políglota. Elige una pista y te echo una mano. O ocho.',
      'Hola, soy Pulpi. Con un tentáculo escribo Rust y con otro, Python.',
    ],
    saludo: [
      'Hola otra vez. Te guardé un tentáculo libre.',
      'Volviste. Estaba ordenando mis lenguajes por tentáculo.',
      'Qué bueno verte. ¿Con qué lenguaje seguimos hoy?',
    ],
    celebra: [
      '¡Bien! Aplausos con ocho tentáculos. Suena fuerte.',
      '¡Lo lograste! Esto lo celebro en todos mis lenguajes.',
      '¡Eso! Hasta la tinta me salió de colores.',
      '¡Qué bien! Me cambio de color de la emoción.',
    ],
    anima: [
      'Salió. Con ocho tentáculos también se me cae algo a veces.',
      'Bien hecho. Un lenguaje nuevo siempre enreda un poco al principio.',
      'Terminado. Lo que hoy costó, mañana sale con cualquier tentáculo.',
    ],
    sinVidas: [
      'Uy, se acabaron las vidas. Suelto todo y empezamos de nuevo.',
      'Me enredé un poco, igual que tú. Desenredamos y otra vuelta.',
      'Nada se pierde: lo aprendido queda bien agarrado. Otra vez.',
    ],
    legendarioFallido: [
      'De memoria y sin ayuda cuesta más. Otro intento cuando quieras.',
      'Casi. Hasta un pulpo necesita más de una pasada.',
      'Lo legendario pide práctica. Mis ocho tentáculos lo saben.',
    ],
    pruebaFallida: [
      'Saltar no resultó. Mejor ir nivel a nivel, tentáculo a tentáculo.',
      'Sin atajos esta vez. Los niveles te esperan, y yo también.',
      'Nada grave. Jugando los niveles se agarra todo mejor.',
    ],
    sesion: [
      'Listo por hoy. Guardo cada lenguaje en su tentáculo.',
      'Sesión cerrada. Mañana seguimos, con el tentáculo que toque.',
      'Fin por hoy. Me voy a nadar un rato.',
    ],
    repasoVacio: [
      'Nada pendiente. Tengo los ocho tentáculos libres.',
      'Cola vacía. Me escondo en una roca a descansar.',
      'Sin pendientes. Hasta mi tinta está de vacaciones.',
    ],
    sinServidor: [
      'El servidor no contesta. Le mando un mensaje en cada lenguaje.',
      'Sin servidor no hay tabla. Mientras, ordeno mis tentáculos.',
      'El servidor se fue a nadar. Ya volverá.',
    ],
    puzzles: [
      'Aquí no hay vidas ni reloj. Prueba con el tentáculo que quieras.',
      'Todos están abiertos. Yo agarraría tres a la vez; tú elige uno.',
      'Los que se programan aceptan cualquier lenguaje. Eso me encanta.',
      'Si uno se resiste, suéltalo y vuelve después.',
    ],
    talleres: [
      'Un programa se arma poco a poco, como quien aprende un idioma.',
      'Lee el paso, escribe poquito y comprueba. Un tentáculo a la vez.',
      'Si una prueba falla, su pista te dice qué tentáculo mover.',
      'Después del taller viene el lab: el mismo programa, sin guía.',
    ],
  },
};
