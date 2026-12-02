// Semi: el punto y coma. Separa, cierra y siempre termina lo que empieza; habla en líneas, cierres y puntuación. El
// punto de arriba lo sigue a todas partes: salta al celebrar, se va bien arriba de sorpresa y se le apoya en la
// cabeza al dormir. Se abre con «Manos a la obra» (terminar el primer taller o lab): terminar lo que se empieza.
//
// Aquí va lo suyo: la coma verde con su cola, el punto y los brazos. Las caras son las piezas comunes (parts.tsx). El
// trazo, el brillo y el piso los pone el tema.

import type { MascotDef, MascotMood } from './types';
import { BigEyes, BlinkEyes, Cheeks, FlatMouth, HappyEyes, OpenMouth, Oh, SleepEyes, SleepMouth, Smile, Spark, ThinkEyes, Thought, Zs } from './parts';

/** Los colores de Semi, iguales en todos los temas y en los dos modos. */
const C = { body: '#3dd598' };

/** Dónde flota el punto de arriba con cada cara. */
const DOT_Y: Record<MascotMood, number> = { contento: 26, celebrando: 18, pensando: 26, sorprendido: 14, durmiendo: 32 };

const ARMS: Record<MascotMood, string> = {
  contento: 'M37 70Q28 76 26 84M83 70Q92 76 94 84',
  celebrando: 'M37 66Q26 58 24 46M83 66Q96 58 98 46',
  pensando: 'M37 70Q28 76 26 84M83 70Q95 80 76 84',
  sorprendido: 'M37 66Q28 62 24 54M83 66Q92 62 96 54',
  durmiendo: 'M37 72Q30 80 32 88M83 72Q90 80 88 88',
};

const L: [number, number] = [52, 66];
const R: [number, number] = [70, 66];

function Face({ mood }: { mood: MascotMood }) {
  switch (mood) {
    case 'celebrando':
      return (
        <>
          <HappyEyes l={[52, 67]} r={[70, 67]} w={5} />
          <Cheeks l={45} r={77} y={75} />
          <OpenMouth x={61} y={74} />
        </>
      );
    case 'pensando':
      return (
        <>
          <ThinkEyes l={L} r={R} />
          <FlatMouth x={61} y={77} />
        </>
      );
    case 'sorprendido':
      return (
        <>
          <BigEyes l={[52, 65]} r={[70, 65]} />
          <Oh x={61} y={80} />
        </>
      );
    case 'durmiendo':
      return (
        <>
          <SleepEyes l={[52, 67]} r={[70, 67]} />
          <Cheeks l={45} r={77} y={75} />
          <SleepMouth x={61} y={76} />
        </>
      );
    default:
      return (
        <>
          <BlinkEyes l={L} r={R} rx={4} ry={5.4} />
          <Cheeks l={45} r={77} y={75} />
          <Smile x={61} y={75} />
        </>
      );
  }
}

function Extras({ mood }: { mood: MascotMood }) {
  switch (mood) {
    case 'celebrando':
      return (
        <>
          <Spark x={24} y={26} />
          <Spark x={98} y={26} s={0.8} />
        </>
      );
    case 'pensando':
      return <Thought x={82} y={30} />;
    case 'sorprendido':
      return <path className="mz-line" d="M30 40l-6-5M90 40l6-5" />;
    case 'durmiendo':
      return <Zs x={80} y={26} />;
    default:
      return null;
  }
}

function SemiFigure({ mood }: { mood: MascotMood; size: number }) {
  const y = DOT_Y[mood];
  return (
    <g>
      {/* El piso: una sombra en Papel; en Holograma, el disco del proyector y su haz, que sube hasta la cola. */}
      <path className="mascot-beam" d="M36 110 L42 100 H78 L84 110 Z" />
      <ellipse className="mascot-ground" cx="60" cy="109" rx="24" ry="3.5" />
      <g className="mascot-figure">
        <path className="mz-line" d={ARMS[mood]} />
        <path className="mz-shape" fill={C.body} d="M60 44C76 44 86 56 84 72C82 88 70 100 50 106C56 98 58 94 58 90C46 88 36 80 36 68C36 54 46 44 60 44Z" />
        <path className="mz-shine" d="M44 58Q48 52 54 50" />
        <circle className="mz-shape" fill={C.body} cx="60" cy={y} r="12" />
        <path className="mz-shine is-thin" d={`M53 ${y - 4}q3-4 7-4`} />
        <Face mood={mood} />
      </g>
      <Extras mood={mood} />
    </g>
  );
}

export const SEMI: MascotDef = {
  id: 'semi',
  name: 'Semi',
  tagline: 'El punto y coma: separa, cierra y termina lo que empieza.',
  Figure: SemiFigure,
  // La cabeza de un gorro o una corona es el punto de arriba (la coma lo tiene encima): sube y baja con él. El cuello,
  // lo ancho de la coma, bajo la cara.
  anchors: (mood) => ({
    head: { x: 60, y: DOT_Y[mood] - 9, w: 24 },
    eyes: mood === 'pensando' ? { l: [53.2, 64], r: [71.2, 64], size: 7 } : { l: [52, 66], r: [70, 66], size: mood === 'sorprendido' ? 8.2 : 7 },
    neck: { x: 60, y: 87, w: 40 },
  }),
  lines: {
    bienvenida: [
      'Hola, soy Semi, el punto y coma. Mi especialidad: terminar lo que empiezo;',
      'Soy Semi. Separo, cierro y no dejo nada a medias. Elige una pista.',
      'Hola, soy Semi. El punto de arriba viene conmigo a todas partes.',
    ],
    saludo: [
      'Hola de nuevo. Dejé la instrucción abierta para que la cierres.',
      'Volviste; la línea te estaba esperando.',
      'Qué bueno verte. Sigamos donde pusimos el punto.',
    ],
    celebra: [
      '¡Bien! Instrucción cerrada con su punto y coma.',
      '¡Lo lograste! El punto de arriba está saltando.',
      '¡Eso! Esto compila de alegría.',
      '¡Excelente! Hasta en Python me pondrían por esto.',
    ],
    anima: [
      'Salió. A veces falta un punto y coma; lo importante es encontrarlo.',
      'Bien hecho. Todo programa compila mejor en la segunda pasada.',
      'Terminado. Punto y seguido: la próxima sale más fluida.',
    ],
    sinVidas: [
      'Uy, se acabaron las vidas. Punto y aparte, y empezamos otra vez.',
      'Faltó un punto y coma, nada más. Otra vuelta.',
      'Lo aprendido no se borra. Otra línea y sale.',
    ],
    legendarioFallido: [
      'De memoria cuesta más. Se escapó un punto; a la próxima.',
      'Casi. Lo legendario se cierra en el siguiente intento.',
      'Una línea más y compila. Otra vuelta cuando quieras.',
    ],
    pruebaFallida: [
      'Saltar no compiló. Mejor línea por línea, nivel por nivel.',
      'Sin atajos esta vez. Cada nivel cierra su instrucción.',
      'Nada grave. Nivel a nivel, todo queda bien puntuado.',
    ],
    sesion: [
      'Listo por hoy; mañana, la siguiente línea.',
      'Sesión cerrada con su punto final.',
      'Fin por hoy. Punto y aparte hasta mañana.',
    ],
    repasoVacio: [
      'Nada pendiente. Punto final por hoy.',
      'Cola vacía. Hasta el punto de arriba se fue a dormir.',
      'Sin pendientes. Todo cerrado y bien puntuado.',
    ],
    sinServidor: [
      'El servidor no responde. Le falta un punto y coma, seguro.',
      'Sin servidor no hay tabla. Lo espero sin cerrar la línea.',
      'El servidor está en pausa; yo, en punto muerto.',
    ],
    puzzles: [
      'Aquí no hay vidas ni reloj. Una línea a la vez.',
      'Todos están abiertos. Empieza por uno y ciérralo.',
      'Un puzzle es una instrucción sin cerrar: tú pones el punto.',
      'Si uno se resiste, pon una pausa y vuelve después.',
    ],
    talleres: [
      'Un programa se arma línea a línea, cada una con su cierre.',
      'Lee el paso, escribe poquito y comprueba. Y no olvides el punto y coma.',
      'Si una prueba falla, su pista dice qué línea mirar.',
      'Después del taller viene el lab: las mismas líneas, sin guía.',
    ],
  },
};
