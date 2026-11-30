// Cursi, la mascota de Políglota: el cursor de bloque del editor, que se escapó con ojos y patas. Un personaje
// propio, dibujado en SVG: el cuerpo es el resaltador amarillo (el mismo color que el cursor del editor Vim) con el
// borde a mano, como un garabato en el margen del cuaderno.
//
// Cómo usarla (también desde una sección nueva, como Puzzles):
//   <Mascot mood="contento" />                              sola, 72 px
//   <Mascot mood="pensando" size={56} />                    más chica (una pantalla de carga)
//   <MascotSays mood="celebrando" line="¡Eso!" />           con un globo de diálogo
//   pickLine(MASCOT_LINES.celebra, `nivel:${xp}`)           una frase de un banco, siempre la misma para una semilla
//
// Reglas: es decorativa (aria-hidden), así que lo importante nunca lo dice solo ella; el texto del globo es texto de
// la página. Se mueve poco (parpadea dos veces, salta una vez al celebrar, sus «z» suben dos veces) y nada con
// «reducir movimiento». Habla en español neutro, tuteando y sin adjetivos con género.

export type MascotMood = 'contento' | 'celebrando' | 'pensando' | 'sorprendido' | 'durmiendo';

// El cuerpo: un bloque de cursor con el borde apenas torcido, como dibujado a mano.
const BODY =
  'M44 24.5C56 23.6 68 23.8 78.5 24.6Q87 25.2 87 33.5C87.6 50 87.2 69 86.6 87Q86.4 96 78 96.2C66 97 54 96.6 43.5 96Q35.2 95.6 35.5 87C35 69 35.4 49.5 36 33Q36.4 24.8 44 24.5Z';

function Eyes({ mood }: { mood: MascotMood }) {
  switch (mood) {
    case 'celebrando':
      return (
        <g className="mascot-face">
          <path d="M46.5 54Q52 45.5 57.5 54" />
          <path d="M64.5 54Q70 45.5 75.5 54" />
        </g>
      );
    case 'durmiendo':
      return (
        <g className="mascot-face">
          <path d="M46.5 51Q52 56 57.5 51" />
          <path d="M64.5 51Q70 56 75.5 51" />
        </g>
      );
    case 'sorprendido':
      return (
        <g className="mascot-eyes">
          <path className="mascot-face" d="M45 40Q51 35.5 57 39.5M65 39.5Q71 35.5 77 40" />
          <circle className="mascot-white mascot-face" cx="52" cy="51" r="7.2" />
          <circle className="mascot-white mascot-face" cx="70" cy="51" r="7.2" />
          <circle className="mascot-ink" cx="52" cy="51.5" r="3.2" />
          <circle className="mascot-ink" cx="70" cy="51.5" r="3.2" />
        </g>
      );
    case 'pensando':
      return (
        <g className="mascot-eyes">
          <path className="mascot-face" d="M66 41Q71 37.5 76.5 40.5" />
          <ellipse className="mascot-ink" cx="54.5" cy="49.5" rx="4.2" ry="5.6" />
          <ellipse className="mascot-ink" cx="72.5" cy="49.5" rx="4.2" ry="5.6" />
          <circle className="mascot-white" cx="55.9" cy="47.2" r="1.5" />
          <circle className="mascot-white" cx="73.9" cy="47.2" r="1.5" />
        </g>
      );
    default:
      return (
        <g className="mascot-eyes">
          <ellipse className="mascot-ink" cx="52" cy="52" rx="4.6" ry="6.2" />
          <ellipse className="mascot-ink" cx="70" cy="52" rx="4.6" ry="6.2" />
          <circle className="mascot-white" cx="53.6" cy="49.4" r="1.7" />
          <circle className="mascot-white" cx="71.6" cy="49.4" r="1.7" />
        </g>
      );
  }
}

function Mouth({ mood }: { mood: MascotMood }) {
  switch (mood) {
    case 'celebrando':
      return (
        <>
          <path className="mascot-ink" d="M51.5 63.5Q61 79 70.5 63.5Z" />
          <path className="mascot-tongue" d="M56.5 70.8Q61 67.8 65.5 70.8 61 74.6 56.5 70.8Z" />
        </>
      );
    case 'sorprendido':
      return <ellipse className="mascot-ink" cx="61" cy="68.5" rx="4.2" ry="5.2" />;
    case 'pensando':
      return <path className="mascot-face" d="M55 68.5Q60 66.8 66.5 67.5" />;
    case 'durmiendo':
      return <path className="mascot-face" d="M57 68Q61 70.5 65 68" />;
    default:
      return <path className="mascot-face" d="M53 65Q61 72.5 69 65" />;
  }
}

const ARMS: Record<MascotMood, string> = {
  contento: 'M36 64Q28 68 27 77M86 64Q94 68 95 77',
  celebrando: 'M36 56Q26 47 25 36M86 56Q96 47 97 36',
  pensando: 'M36 66Q29 72 29 80M86 62Q99 57 96 42',
  sorprendido: 'M36 60Q28 58 22 51M86 60Q94 58 100 51',
  durmiendo: 'M36 66Q31 74 32 82M86 66Q91 74 90 82',
};

function Extras({ mood }: { mood: MascotMood }) {
  switch (mood) {
    case 'celebrando':
      return (
        <>
          <path className="mascot-spark" d="M17 13C17.5 17.5 19.5 19.5 24 20 19.5 20.5 17.5 22.5 17 27 16.5 22.5 14.5 20.5 10 20 14.5 19.5 16.5 17.5 17 13Z" />
          <path className="mascot-spark" d="M104 8C104.4 11.6 106.4 13.6 110 14 106.4 14.4 104.4 16.4 104 20 103.6 16.4 101.6 14.4 98 14 101.6 13.6 103.6 11.6 104 8Z" />
        </>
      );
    case 'pensando':
      return (
        <g className="mascot-thought">
          <circle cx="95" cy="25" r="2.6" />
          <circle cx="102.5" cy="16" r="3.6" />
          <circle cx="111" cy="7" r="4.6" />
        </g>
      );
    case 'sorprendido':
      return <path className="mascot-line" d="M27 24l-6-6M95 24l6-6M61 15V7" />;
    case 'durmiendo':
      return (
        <g className="mascot-zz">
          <path className="mascot-line mascot-z" d="M92 32h8l-8 9h8" />
          <path className="mascot-line mascot-z mascot-z2" d="M101 9h11l-11 12.5h11" />
        </g>
      );
    default:
      return null;
  }
}

/** Cursi. `size` es el lado en píxeles; el dibujo es cuadrado. */
export function Mascot({ mood = 'contento', size = 72, className }: { mood?: MascotMood; size?: number; className?: string }) {
  return (
    <svg
      className={`mascot is-${mood}${className ? ` ${className}` : ''}`}
      width={size}
      height={size}
      viewBox="0 0 120 120"
      aria-hidden="true"
      focusable="false"
    >
      <ellipse className="mascot-shadow" cx="61" cy="109" rx="25" ry="3.5" />
      <g className="mascot-figure">
        <path className="mascot-line" d="M51 96v8h-4M71 96v8h4" />
        <path className="mascot-body" d={BODY} />
        <path className="mascot-shine" d="M43.5 34v17" />
        {(mood === 'contento' || mood === 'celebrando' || mood === 'durmiendo') && (
          <g className="mascot-cheek">
            <ellipse cx="45" cy="62" rx="4.2" ry="2.6" />
            <ellipse cx="77" cy="62" rx="4.2" ry="2.6" />
          </g>
        )}
        <Eyes mood={mood} />
        <Mouth mood={mood} />
        <path className="mascot-line" d={ARMS[mood]} />
      </g>
      <Extras mood={mood} />
    </svg>
  );
}

/** Cursi con un globo de diálogo al lado. El globo es texto de la página: un lector de pantalla lo lee. */
export function MascotSays({ mood = 'contento', line, size = 72, className }: { mood?: MascotMood; line: string; size?: number; className?: string }) {
  return (
    <div className={`mascot-says${className ? ` ${className}` : ''}`}>
      <Mascot mood={mood} size={size} />
      <p className="mascot-bubble">{line}</p>
    </div>
  );
}

/** FNV-1a de 32 bits: la misma semilla da siempre el mismo número. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Una frase del banco, elegida por la semilla: cambia entre partidas o días, pero no en cada render. */
export function pickLine(lines: readonly string[], seed: string): string {
  return lines[hash(seed) % lines.length];
}

/**
 * Lo que dice Cursi, por situación. Frases cortas, con humor y amables: nunca se ríen de quien juega ni lo apuran
 * (ver las no-metas de docs/DISEÑO.md). Ninguna dice algo que no esté también dicho en la pantalla.
 */
export const MASCOT_LINES = {
  bienvenida: [
    'Hola, soy Cursi, el cursor de la casa (sí, el nombre es cursi).',
    'Soy Cursi. Llevo toda la vida esperando a que escribas algo.',
    'Hola, soy Cursi. Prometo no parpadear cuando te equivoques.',
  ],
  celebra: [
    '¡Impecable! Ni el linter encontró algo que decir.',
    'Compiló a la primera. Esto merece un :wq triunfal.',
    '¡Eso! Voy a enmarcar este commit.',
    'Sin un solo warning. Me emociono y todo.',
  ],
  anima: [
    'Salió. Todo buen código tuvo antes un par de versiones peores.',
    'Terminado es mejor que perfecto. Lo perfecto queda para la revancha.',
    '¡Bien hecho! Cada tropiezo de hoy es un bug menos mañana.',
    'Paso a paso, como un buen depurador.',
  ],
  sinVidas: [
    'Ups. Hasta el mejor programa necesita un segundo intento.',
    'No es un fallo: es un punto de interrupción. Respira y sigue.',
    'Lo aprendido no se pierde. Otra vuelta y sale.',
  ],
  legendarioFallido: [
    'De memoria es otra cosa, ¿no? A la próxima sale.',
    'La memoria también se entrena. Otra vuelta cuando quieras.',
  ],
  pruebaFallida: [
    'Saltar está sobrevalorado. Los niveles te esperan.',
    'Mejor jugarlos: así nada te toma por sorpresa después.',
  ],
  sesion: [
    'Tu yo del futuro te lo agradece.',
    'Lo que se practica no se oxida.',
    'Commit hecho. Mañana, otro.',
  ],
  repasoVacio: [
    'Nada pendiente. Aprovecho para dormir una siesta.',
    'Cola vacía. Me voy a hibernar un rato.',
    'Sin pendientes: modo de suspensión activado.',
  ],
  sinServidor: [
    'El servidor no contesta. Debe estar en una reunión.',
    'Sin servidor no hay tabla. Mientras tanto, descanso.',
    'El servidor duerme. Lo entiendo perfectamente.',
  ],
  puzzles: [
    'Aquí no hay vidas ni reloj: se piensa con calma.',
    'Todos están abiertos. Empieza por el que te llame.',
    'Un buen puzzle es un bug que alguien dejó a propósito.',
    'Si uno se resiste, prueba otro y vuelve después.',
  ],
} as const satisfies Record<string, readonly string[]>;
