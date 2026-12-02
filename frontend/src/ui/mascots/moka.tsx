// Moka: la taza de café de las sesiones largas. Es tibia y acogedora, habla de sorbos, de pausas y de cosas que se
// preparan con paciencia. Su vapor dice cómo está: suave contenta, un corazón al celebrar, un signo de pregunta al
// pensar, derecho de sorpresa y ninguno dormida (el café se enfrió). Se abre con «Día redondo» (las tres misiones de un
// día): una jornada completa, con su café.
//
// Aquí va lo suyo: la taza crema con su franja azul y su asa (un tubo: el borde del tema y la crema encima), el café
// de arriba y el vapor. Las caras son las piezas comunes (parts.tsx). El trazo, el brillo y el piso los pone el tema.

import type { MascotDef, MascotMood } from './types';
import { BigEyes, BlinkEyes, Cheeks, FlatMouth, HappyEyes, OpenMouth, Oh, SleepEyes, SleepMouth, Smile, Spark, ThinkEyes, Zs } from './parts';

/** Los colores de Moka, iguales en todos los temas y en los dos modos. */
const C = { mug: '#fff2df', band: '#4f7cff', coffee: '#7b4a2c', heart: '#ff6f8f' };

const HANDLE = 'M84 54Q100 54 100 68Q100 82 84 82';

const L: [number, number] = [49, 64];
const R: [number, number] = [67, 64];

function Face({ mood }: { mood: MascotMood }) {
  switch (mood) {
    case 'celebrando':
      return (
        <>
          <HappyEyes l={[49, 65]} r={[67, 65]} w={5} />
          <Cheeks l={42} r={74} y={72} />
          <OpenMouth x={58} y={71} />
        </>
      );
    case 'pensando':
      return (
        <>
          <ThinkEyes l={L} r={R} />
          <FlatMouth x={58} y={74} />
        </>
      );
    case 'sorprendido':
      return (
        <>
          <BigEyes l={[49, 63]} r={[67, 63]} />
          <Oh x={58} y={77} />
        </>
      );
    case 'durmiendo':
      return (
        <>
          <SleepEyes l={[49, 65]} r={[67, 65]} />
          <Cheeks l={42} r={74} y={72} />
          <SleepMouth x={58} y={73} />
        </>
      );
    default:
      return (
        <>
          <BlinkEyes l={L} r={R} rx={4} ry={5.3} />
          <Cheeks l={42} r={74} y={72} />
          <Smile x={58} y={72} />
        </>
      );
  }
}

/** El vapor de la taza, que dice cómo está. */
function Steam({ mood }: { mood: MascotMood }) {
  switch (mood) {
    case 'celebrando':
      return <path className="mz-shape is-thin" fill={C.heart} d="M58 34c-6-6-14-2-12 5 2 6 12 10 12 10s10-4 12-10c2-7-6-11-12-5Z" />;
    case 'pensando':
      return (
        <>
          <path className="mz-line is-thin" d="M51 24q0-9 8-9t8 7q0 6-8 8v4" />
          <circle className="mz-dot" cx="59" cy="39" r="1.8" />
        </>
      );
    case 'sorprendido':
      return <path className="mz-line is-thin" d="M48 36V14M58 34V10M68 36V14" />;
    case 'durmiendo':
      return null;
    default:
      return <path className="mz-steam" d="M48 34q-5-6 0-12t0-12M66 34q-5-6 0-12t0-12" />;
  }
}

function Extras({ mood }: { mood: MascotMood }) {
  switch (mood) {
    case 'celebrando':
      return (
        <>
          <Spark x={20} y={30} />
          <Spark x={100} y={34} s={0.8} />
        </>
      );
    case 'sorprendido':
      return <path className="mz-line" d="M24 42l-6-4M96 42l6-4" />;
    case 'durmiendo':
      return <Zs x={80} y={30} />;
    default:
      return null;
  }
}

function MokaFigure({ mood }: { mood: MascotMood; size: number }) {
  return (
    <g>
      {/* El piso: una sombra en Papel; en Holograma, el disco del proyector y su haz, que sube hasta la base de la taza. */}
      <path className="mascot-beam" d="M30 110 L36 100 H88 L94 110 Z" />
      <ellipse className="mascot-ground" cx="62" cy="109" rx="32" ry="3.5" />
      <g className="mascot-figure">
        <Steam mood={mood} />
        <path className="mz-edge" strokeWidth="11" d={HANDLE} />
        <path className="mz-tube" stroke={C.mug} strokeWidth="5" d={HANDLE} />
        <path className="mz-shape" fill={C.mug} d="M30 44H86V88Q86 100 74 100H42Q30 100 30 88Z" />
        <path fill={C.band} d="M30.5 86H85.5V88Q85.5 99.5 74 99.5H42Q30.5 99.5 30.5 88Z" />
        <path className="mz-line is-thin" d="M30 86H86" />
        <path className="mz-outline" d="M30 44H86V88Q86 100 74 100H42Q30 100 30 88Z" />
        <ellipse className="mz-shape" fill={C.coffee} cx="58" cy="44" rx="28" ry="6" />
        <path className="mz-shine" d="M37 52v20" />
        <Face mood={mood} />
      </g>
      <Extras mood={mood} />
    </g>
  );
}

export const MOKA: MascotDef = {
  id: 'moka',
  name: 'Moka',
  tagline: 'La taza de café de las sesiones largas, siempre tibia.',
  Figure: MokaFigure,
  // La cabeza es el borde de la taza (el gorro tapa el café); el cuello, la taza, justo arriba de la franja.
  anchors: (mood) => ({
    head: { x: 58, y: 42, w: 52 },
    eyes: mood === 'pensando' ? { l: [50.2, 62], r: [68.2, 62], size: 7 } : { l: [49, 64], r: [67, 64], size: mood === 'sorprendido' ? 8.2 : 7 },
    neck: { x: 58, y: 80, w: 56 },
  }),
  lines: {
    bienvenida: [
      'Hola, soy Moka, la taza de las sesiones largas. Recién hecha, por cierto.',
      'Soy Moka. Programar sin café se puede, pero conmigo es más tibio.',
      'Hola, soy Moka. Elige una pista y yo me encargo del calorcito.',
    ],
    saludo: [
      'Hola de nuevo. Te guardé el café tibio.',
      'Volviste. Justo me estaban sirviendo.',
      'Qué bueno verte. ¿Un sorbo y seguimos?',
    ],
    celebra: [
      '¡Bien! Esto merece otra taza.',
      '¡Lo lograste! Me salió un corazón en el vapor.',
      '¡Eso! Estoy que hiervo de alegría.',
      '¡Muy bien! Brindo contigo, con cuidado de no derramarme.',
    ],
    anima: [
      'Salió. Hasta el mejor café necesita un par de pruebas.',
      'Bien hecho. Lo amargo de hoy es aroma mañana.',
      'Terminado. Un sorbo, respira y la próxima sale más suave.',
    ],
    sinVidas: [
      'Uy, se acabaron las vidas. Pausa para un sorbo y volvemos.',
      'Se enfrió un poco. Lo calentamos y otra vuelta.',
      'Nada se pierde: lo aprendido queda en la taza. Otra vez.',
    ],
    legendarioFallido: [
      'De memoria es más difícil. Otra taza y otro intento.',
      'Casi. Lo legendario se prepara a fuego lento.',
      'La memoria también se calienta poco a poco. Otra vuelta.',
    ],
    pruebaFallida: [
      'Saltar no resultó. Los niveles se disfrutan sorbo a sorbo.',
      'Sin atajos esta vez. El café de filtro también tarda.',
      'Nada grave. Nivel a nivel sale con mejor sabor.',
    ],
    sesion: [
      'Listo por hoy. Lavo la taza y mañana otra.',
      'Sesión cerrada. Buena jornada, con olor a café.',
      'Fin por hoy. Me mantengo tibia hasta mañana.',
    ],
    repasoVacio: [
      'Nada pendiente. Me siento a enfriarme tranquila.',
      'Cola vacía. Buen momento para un descafeinado.',
      'Sin pendientes. La cafetera también descansa.',
    ],
    sinServidor: [
      'El servidor no contesta. Debe estar en su pausa del café.',
      'Sin servidor no hay tabla. Mientras, me recaliento.',
      'El servidor se durmió. Le haría falta un café.',
    ],
    puzzles: [
      'Aquí no hay vidas ni reloj. Piensa con calma, sorbo a sorbo.',
      'Todos están abiertos. Elige uno y yo te acompaño.',
      'Un buen puzzle se resuelve mejor con algo tibio al lado.',
      'Si uno se resiste, deja que repose y vuelve después.',
    ],
    talleres: [
      'Un programa se prepara como el café: paso a paso y con paciencia.',
      'Lee el paso, escribe poquito y comprueba. Como medir el agua.',
      'Si una prueba falla, su pista dice qué ingrediente falta.',
      'Después del taller viene el lab: la misma receta, sin guía.',
    ],
  },
};
