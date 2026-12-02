// Prisma, la mascota de por defecto: un cristal con cara, de la misma familia que el tema Cristal (la identidad de la
// app). Un prisma separa la luz en colores; Prisma separa cada idea en sus partes, y con cada cosa que aprendes le sale
// una cara nueva. Es clara, luminosa y optimista: celebra brillando y consuela con paciencia, sin sermones.
//
// Aquí va lo suyo: la forma (un cristal de seis lados con sus caras talladas), sus colores (tres celestes y un azul,
// la luz de arriba y la sombra de abajo) y su voz. Las caras, las bocas y lo de alrededor son las piezas comunes
// (parts.tsx). El trazo, el brillo y el piso los pone el tema (las variables --mascot-*).

import type { MascotDef, MascotMood } from './types';
import { Alarm, BigEyes, BlinkEyes, Cheeks, FlatMouth, HappyEyes, OpenMouth, Oh, SleepEyes, SleepMouth, Smile, Spark, ThinkEyes, Thought, Zs } from './parts';

/** Los colores de Prisma, iguales en todos los temas y en los dos modos: la cara clara, las de los lados y la sombra. */
const C = { top: '#e3f8ff', topLeft: '#f3fcff', body: '#bfeaff', right: '#8fd0ff', shade: '#6fb8ff' };

const OUTLINE = 'M60 18L88 38L80 92L60 104L40 92L32 38Z';

/** Los brazos: abajo contentos, arriba al celebrar, abiertos de sorpresa, una mano al mentón al pensar. */
const ARMS: Record<MascotMood, string> = {
  contento: 'M35 66Q26 72 24 80M85 66Q94 72 96 80',
  celebrando: 'M34 64Q22 56 20 44M86 64Q98 56 100 44',
  pensando: 'M35 66Q26 72 24 80M85 66Q97 74 76 80',
  sorprendido: 'M35 62Q26 58 22 50M85 62Q94 58 98 50',
  durmiendo: 'M35 68Q28 76 30 84M85 68Q92 76 90 84',
};

const L: [number, number] = [51, 62];
const R: [number, number] = [69, 62];

function Face({ mood }: { mood: MascotMood }) {
  switch (mood) {
    case 'celebrando':
      return (
        <>
          <HappyEyes l={[51, 63]} r={[69, 63]} />
          <Cheeks l={44} r={76} y={71} />
          <OpenMouth x={60} y={70} />
        </>
      );
    case 'pensando':
      return (
        <>
          <ThinkEyes l={L} r={R} />
          <FlatMouth x={60} y={73} />
        </>
      );
    case 'sorprendido':
      return (
        <>
          <BigEyes l={[51, 61]} r={[69, 61]} />
          <Oh x={60} y={76} />
        </>
      );
    case 'durmiendo':
      return (
        <>
          <SleepEyes l={[51, 63]} r={[69, 63]} />
          <Cheeks l={44} r={76} y={71} />
          <SleepMouth x={60} y={72} />
        </>
      );
    default:
      return (
        <>
          <BlinkEyes l={L} r={R} rx={4} ry={5.4} />
          <Cheeks l={44} r={76} y={71} />
          <Smile x={60} y={71} />
        </>
      );
  }
}

function Extras({ mood }: { mood: MascotMood }) {
  switch (mood) {
    case 'celebrando':
      return (
        <>
          <Spark x={20} y={26} />
          <Spark x={100} y={24} />
          <Spark x={60} y={8} s={0.7} />
        </>
      );
    case 'pensando':
      return <Thought x={90} y={30} />;
    case 'sorprendido':
      return <Alarm l={[26, 34]} r={[94, 34]} top={[60, 12]} />;
    case 'durmiendo':
      return <Zs x={86} y={30} />;
    default:
      return null;
  }
}

function PrismaFigure({ mood }: { mood: MascotMood; size: number }) {
  return (
    <g>
      {/* El piso: una sombra en Papel; en Holograma, el disco del proyector y su haz, que sube hasta la punta de abajo. */}
      <path className="mascot-beam" d="M38 110 L44 100 H76 L82 110 Z" />
      <ellipse className="mascot-ground" cx="60" cy="109" rx="24" ry="3.5" />
      <g className="mascot-figure">
        <path className="mz-line" d="M52 101v6h-4M68 101v6h4" />
        <path className="mz-line" d={ARMS[mood]} />
        <path className="mz-shape" fill={C.body} d={OUTLINE} />
        {/* Las caras talladas: la luz entra por arriba a la izquierda y la sombra cae abajo a la derecha. */}
        <path fill={C.top} d="M60 18L88 38L60 46Z" />
        <path fill={C.topLeft} d="M60 18L32 38L60 46Z" />
        <path fill={C.right} d="M88 38L80 92L60 104L60 46Z" />
        <path fill={C.shade} opacity="0.5" d="M60 104L40 92L46 74L60 80Z" />
        <path className="mz-outline" d={OUTLINE} />
        <path className="mz-facet" d="M32 38L60 46L88 38M60 46V104" />
        <path className="mz-shine" d="M40 44l3 22" />
        <Face mood={mood} />
      </g>
      <Extras mood={mood} />
    </g>
  );
}

export const PRISMA: MascotDef = {
  id: 'prisma',
  name: 'Prisma',
  tagline: 'Un cristal con cara: separa la luz en colores y brilla con lo que aprendes.',
  Figure: PrismaFigure,
  // La cabeza es la punta de arriba (el gorro la tapa); el cuello, la parte baja del cristal, donde se angosta.
  anchors: (mood) => ({
    head: { x: 60, y: 26, w: 36 },
    eyes: mood === 'pensando' ? { l: [52.2, 60], r: [70.2, 60], size: 7.5 } : { l: [51, 62], r: [69, 62], size: mood === 'sorprendido' ? 8.5 : 7.5 },
    neck: { x: 60, y: 84, w: 40 },
  }),
  lines: {
    bienvenida: [
      'Hola, soy Prisma. Tú pones la luz y yo la separo en todos sus colores.',
      'Soy Prisma, un cristal con cara. Elige una pista y empezamos a brillar.',
      'Hola, soy Prisma. Cada cosa que aprendas me agrega una cara nueva.',
    ],
    saludo: [
      'Hola de nuevo. Te guardé el brillo justo donde quedaste.',
      'Qué bueno verte. Hoy entra buena luz por aquí.',
      'Volviste. Me pulí un poco mientras tanto. ¿Seguimos?',
    ],
    celebra: [
      '¡Mira cómo brillo! Eso lo hiciste tú.',
      '¡Bien! Acabo de descomponer este logro en siete colores.',
      '¡Lo lograste! Si fuera más transparente, se me vería la alegría.',
      '¡Eso! Una cara más pulida para la colección.',
    ],
    anima: [
      'Salió. Hasta el cristal más claro empezó como piedra.',
      'Bien hecho. Cada vuelta deja el camino un poco más pulido.',
      'Terminado. Los rayones de hoy son el brillo de mañana.',
    ],
    sinVidas: [
      'Ups, se acabaron las vidas. Respira, que la luz vuelve.',
      'Nada se rompió: un cristal también se vuelve a pulir.',
      'Lo aprendido sigue contigo. Otra vuelta y sale.',
    ],
    legendarioFallido: [
      'De memoria cuesta más ver claro. A la próxima sale.',
      'Casi. Lo legendario se pule con un par de intentos.',
      'La memoria también brilla con práctica. Otra vuelta cuando quieras.',
    ],
    pruebaFallida: [
      'Saltar no siempre resulta. Nivel a nivel también se brilla.',
      'Mejor jugarlos: cada nivel le agrega una cara al cristal.',
      'Sin atajos esta vez. El camino largo tiene mejor luz.',
    ],
    sesion: [
      'Listo por hoy. Te dejo el brillo encendido para mañana.',
      'Sesión cerrada. Cada día suma una faceta nueva.',
      'Fin por hoy. Mañana entra luz otra vez.',
    ],
    repasoVacio: [
      'Nada pendiente. Me pongo al sol un rato.',
      'Cola vacía. Todo transparente por aquí.',
      'Sin pendientes. Aprovecho para pulirme.',
    ],
    sinServidor: [
      'El servidor no responde. Le falta un poco de luz.',
      'Sin servidor no hay tabla. Mientras, reflejo un rato.',
      'El servidor está a oscuras. Lo esperamos con calma.',
    ],
    puzzles: [
      'Aquí no hay vidas ni reloj: mira cada puzzle desde otra cara.',
      'Todos están abiertos. Empieza por el que más te brille.',
      'Un puzzle difícil es luz que todavía no se separa.',
      'Si uno se resiste, gíralo un poco y vuelve después.',
    ],
    talleres: [
      'Un programa se arma cara por cara, como un cristal.',
      'Lee el paso, escribe poquito y comprueba. Así se pule.',
      'Si una prueba falla, su pista dice dónde falta luz.',
      'Después del taller viene el lab: el mismo brillo, sin guía.',
    ],
  },
};
