// Peuco, la mascota de Políglota. El perfil, el hombro castaño y la franja blanca de la cola siguen al peuco
// adulto. El ala tapa parte del pecho al posarse y deja ver las plumas largas cuando se abre.

import { useId, type ReactNode } from 'react';
import type { MascotDef, MascotMood } from './types';
import { Alarm, Spark, Thought, Zs } from './parts';

const L: [number, number] = [66.5, 30.5];
const R: [number, number] = [83.5, 29.5];
const SHOULDER = '47 62';
const FAR = 'translate(115 0) scale(-1 1)';

const SHAPES = {
  body: 'M49 38C46 32 48 25 53 21C59 16 68 15.5 76 18C83 20 88 25 88.5 31C89.5 37 86 42 81.5 46C77 50 75.5 53 76.5 59C79 70 72 83 62.5 90C57 94 49 97 42 93L33.5 88C29 84 30.5 71 34 61C37 52 43 44 49 38Z',
  tail: 'M36 80Q45 85 51 89C43 96 33 103 22.5 110Q16 111 11 104.5C19 96 29 89 36 80Z',
  wing: 'M48 49C38 48 31 56 29 65C26 74 25 83 22 91C21 94 21 97 19.5 100C25.5 100 30 96 32 92.5Q31.5 95 30 97C36.5 95.5 41 91 43 87Q43 90 41.5 92C52 85.5 57 75 58 66C59 57 54.5 50 48 49Z',
  beak: 'M84.5 29.5C91 29 95.5 31.5 97.4 35.5C99 39 96.8 43.5 93.5 45Q94 41.5 91.5 39.7L82.5 38.5Z',
};

const WING_TURN: Record<MascotMood, number> = {
  contento: 0,
  celebrando: 130,
  pensando: 0,
  sorprendido: 35,
  durmiendo: 0,
};

function Turned({ mood, children }: { mood: MascotMood; children: ReactNode }) {
  const turn = WING_TURN[mood];
  return turn === 0 ? <>{children}</> : <g transform={`rotate(${turn} ${SHOULDER})`}>{children}</g>;
}

const FEATHERS = {
  body: ['#795c48', '#4b362a', '#291e19'],
  wing: ['#6a5143', '#483328', '#2b211d'],
  shoulder: ['#a36c4e', '#825237', '#603b2c'],
  beak: ['#adb0ab', '#676c6c', '#393b39'],
} as const;

type Surface = keyof typeof FEATHERS;

function Plumage({ id }: { id: string }) {
  return (
    <defs>
      {Object.entries(FEATHERS).map(([name, [light, mid, dark]]) => (
        <linearGradient key={name} id={`${id}-${name}`} x1="22%" y1="8%" x2="70%" y2="92%">
          <stop stopColor={light} />
          <stop offset="54%" stopColor={mid} />
          <stop offset="100%" stopColor={dark} />
        </linearGradient>
      ))}
    </defs>
  );
}

function shade(id: string, surface: Surface) {
  return `url(#${id}-${surface})`;
}

// Las puntas escalonadas continúan la dirección de las plumas del ala, también cuando gira el hombro.
function Wing({ id }: { id: string }) {
  return (
    <>
      <path fill={shade(id, 'wing')} d={SHAPES.wing} />
      <path fill="#241b18" opacity=".65" d="M49 66C44 82 30 96 19.5 100C25 96 31 86 35 77Q41 70 49 66ZM56 67C54 78 48 88 41.5 92Q49 82 51 73Z" />
      <path fill={shade(id, 'shoulder')} d="M48 49C38 48 31 56 29 65L27.5 73Q31 72 34 68L32.5 74Q39 71 42 66L40.5 71Q47 68 50 63L49 67Q55 63 57 59C55 52.5 52 50 48 49Z" />
      <path className="mz-tube" stroke="#b98662" strokeWidth=".85" opacity=".58" d="M31 64Q37 61 41 55M36 66Q44 63 47 55M44 64Q51 61 53 56" />
      <path className="mz-tube" stroke="#92765f" strokeWidth=".8" opacity=".52" d="M24 92Q31 85 36 74M31 91Q39 82 43 73M40 86Q46 79 50 69" />
    </>
  );
}

const REAR_LEG = 'M56 86Q58 94 59.5 100M59.5 100Q63 101 66.5 102.5M59.5 100Q61.5 101.5 61 104M59.5 100Q56 100 53.5 102';
const FRONT_LEG = 'M65 85Q66 94 66.5 101.5M66.5 101.5Q71 101.5 74 104M66.5 101.5Q70 104 69.5 107M66.5 101.5Q63 101.5 61 104';
const CLAWS = 'M65.5 102Q67.5 102.5 67.3 104M60.5 103.5L60.1 105M73 103Q75 103.5 75 105.5M69.5 106Q69.8 107.2 68.8 108M61.7 103Q60 103.5 59.8 105.5';

function Outline({ mood }: { mood: MascotMood }) {
  const wing = (
    <Turned mood={mood}>
      <path d={SHAPES.wing} />
    </Turned>
  );
  return (
    <g className="mz-outline" style={{ strokeWidth: 1.8, opacity: 0.68 }}>
      {WING_TURN[mood] !== 0 && <g transform={FAR}>{wing}</g>}
      <path d={SHAPES.tail} />
      <path className="mz-edge" strokeWidth="4.2" d={`${REAR_LEG}${FRONT_LEG}`} />
      <path d={SHAPES.body} />
      {wing}
      <path d={SHAPES.beak} />
    </g>
  );
}

function Eyes({ mood }: { mood: MascotMood }) {
  if (mood === 'celebrando' || mood === 'durmiendo') {
    const lid = mood === 'celebrando'
      ? 'M62.5 31.5Q66.2 27.5 70.4 30.4M81.2 29.7Q83.5 27 85.8 29.1'
      : 'M62.5 30.6Q66.6 34.1 70.3 30.4M81.2 29.4Q83.4 31.6 85.8 29';
    return <path className="mz-tube" stroke="#d3a679" strokeWidth="1.55" d={lid} />;
  }

  const startled = mood === 'sorprendido';
  const look = mood === 'pensando' ? 0.75 : 0;
  return (
    <g className={mood === 'contento' ? 'mascot-eyes' : undefined}>
      {[L, R].map(([x, y], i) => {
        const rx = i === 0 ? 4.1 : 2.25;
        const ry = (i === 0 ? 3.05 : 1.8) + (startled ? 0.9 : 0);
        return (
          <g key={x}>
            <ellipse cx={x} cy={y} rx={rx + .65} ry={ry + .55} fill="#35241c" />
            <ellipse cx={x} cy={y} rx={rx} ry={ry} fill={startled ? '#d3a376' : '#a66c42'} />
            <ellipse className="mz-ink" cx={x + look * .5} cy={y - look} rx={rx * .65} ry={ry * (startled ? .53 : .72)} />
            <circle cx={x + .85 + look * .5} cy={y - .85 - look} r={i === 0 ? .9 : .5} fill="#f2dfc0" />
          </g>
        );
      })}
    </g>
  );
}

function Head({ id, mood }: { id: string; mood: MascotMood }) {
  const open = mood === 'celebrando' || mood === 'sorprendido';
  return (
    <>
      <path fill="#9a785c" opacity=".34" d="M49 36C49 26 57 20 67 19C74 18 82 22 85 27C76 23 69 23 64 25Q55 25 49 36Z" />
      <path fill="#36271e" opacity=".72" d="M53 32C57 37 65 38 72 34Q77 31 82 33C77 42 67 45 57 42Q53 44 48 46L54 40Q52 40 49 41Z" />
      <path className="mz-tube" stroke="#a37b5b" opacity=".45" strokeWidth=".9" d="M53 28Q57 25 61 25M53 36Q56 39 60 39M56 43Q62 43 66 41" />
      <Eyes mood={mood} />
      <path fill="#352a25" d={open ? 'M82 37L94 38Q91 46 85 45L81.5 43.5Z' : 'M82 37L94 38.5Q90 42 85 41.5L81.5 40Z'} />
      {open && <path className="mz-tube" stroke="#9e7963" strokeWidth="1.15" d="M84 43.5Q87 44.5 90.5 42" />}
      <path fill={shade(id, 'beak')} d={SHAPES.beak} />
      <path fill="#383c3b" d="M92.5 34Q97 35 97.8 37.4Q97.5 43 93.5 45Q94 41.6 91.5 39.7L88.5 39Z" />
      <path fill="#b58b48" d="M82.8 30.8Q86.3 28.5 90 30Q91.6 33 88.5 36.7Q86.4 39.3 82 38.7Q82.9 34.6 82.8 30.8Z" />
      <path fill="#553b25" d="M85.9 33.3Q86.4 32.1 88.3 32.3Q87.8 33.2 85.9 33.3Z" />
    </>
  );
}

function Extras({ mood }: { mood: MascotMood }) {
  switch (mood) {
    case 'celebrando':
      return (
        <>
          <Spark x={17} y={20} s={0.66} />
          <Spark x={100} y={14} s={0.85} />
          <Spark x={108} y={56} s={0.6} />
        </>
      );
    case 'pensando':
      return <Thought x={94} y={25} />;
    case 'sorprendido':
      return <Alarm l={[43, 22]} r={[93, 21]} top={[69, 12]} />;
    case 'durmiendo':
      return <Zs x={93} y={22} />;
    default:
      return null;
  }
}

function PeucoFigure({ mood }: { mood: MascotMood }) {
  const id = useId();
  return (
    <g>
      <Plumage id={id} />
      <path className="mascot-beam" d="M29 110L42 99H74L87 110Z" />
      <ellipse className="mascot-ground" cx="58" cy="109" rx="29" ry="3" />
      <g className="mascot-figure">
        <Outline mood={mood} />
        {WING_TURN[mood] !== 0 && (
          <g transform={FAR} opacity=".88">
            <Turned mood={mood}><Wing id={id} /></Turned>
          </g>
        )}
        <path fill="#342a25" d={SHAPES.tail} />
        <path fill="#dbd0bf" d="M18 98Q24 102 28.5 105.8L22.5 110Q16 111 11 104.5Z" />
        <path className="mz-tube" stroke="#716053" opacity=".52" strokeWidth=".9" d="M16 108Q31 95 42 90M21 109Q35 98 44.5 90" />
        <path className="mz-tube" stroke="#a77739" strokeWidth="2.5" d={REAR_LEG} />
        <path className="mz-tube" stroke="#c49a57" strokeWidth="2.65" d={FRONT_LEG} />
        <path className="mz-tube" stroke="#3d3027" strokeWidth="1.3" d={CLAWS} />
        <path fill={shade(id, 'body')} d={SHAPES.body} />
        <path fill="#aa7353" opacity=".72" d="M54 84Q61 85 68 77Q66 86 61 90L56 93L55 90L51 91Z" />
        <path fill="#b6977b" opacity=".2" d="M74 48C70 57 75 64 68 73Q64 79 58 82C65 71 63 62 67 54Z" />
        <path className="mz-tube" stroke="#ac8c72" strokeWidth=".85" opacity=".42" d="M70 55Q69 60 66 63M73 61Q72 66 69 69M66 67Q64 72 61 74M69 73Q67 77 63 80" />
        <Turned mood={mood}><Wing id={id} /></Turned>
        <Head id={id} mood={mood} />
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
    head: { x: 68, y: 24.7, w: 34 },
    eyes: { l: L, r: R, size: 5.8 },
    neck: { x: 63.5, y: 47, w: 32 },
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
