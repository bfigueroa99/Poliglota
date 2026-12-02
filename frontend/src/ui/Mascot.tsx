// La mascota de Políglota: la que el jugador tiene puesta (Prisma, si no eligió otra). Cada una vive en ui/mascots/ con
// su dibujo, sus colores y sus frases; esta es la entrada que usan las pantallas.
//
// Cómo usarla (también desde una sección nueva, como Puzzles):
//   <Mascot mood="contento" />                              sola, 72 px
//   <Mascot mood="pensando" size={56} />                    más chica (una pantalla de carga)
//   <MascotSays mood="celebrando" line={line} />            con un globo de diálogo
//   useMascotLine('celebra', `nivel:${xp}`)                 una frase de su banco, siempre la misma para una semilla
//   <Mascot mascot="termi" />                               una en particular, no la puesta (la vitrina del perfil)
//   <Mascot mascot="rulo" accessory="gorro" />              con un accesorio (la puesta lleva el suyo sola)
//
// Reglas: es decorativa (aria-hidden), así que lo importante nunca lo dice sola; el texto del globo es texto de la
// página. Se mueve poco y por poco tiempo, y nada con «reducir movimiento». Habla en español neutro, tuteando y sin
// adjetivos con género.

import { currentLook, type AccessoryId, type MascotId } from '../core/cosmetics';
import { useGame } from '../state';
import { AccessoryArt } from './accessories';
import { MASCOT_DEFS } from './mascots';
import type { LineCategory, MascotDef, MascotMood } from './mascots/types';

export type { MascotMood } from './mascots/types';

interface MascotProps {
  /** Una mascota en particular; sin esto, la que el jugador tiene puesta. */
  mascot?: MascotId;
  mood?: MascotMood;
  /** El lado en píxeles; el dibujo es cuadrado. */
  size?: number;
  /** Un accesorio para la mascota pedida con `mascot`. La puesta lleva el del jugador. */
  accessory?: AccessoryId | null;
}

/** La mascota con una cara. Fuera de la vitrina, la puesta. */
export function Mascot({ mascot, ...props }: MascotProps) {
  // Dos componentes y no un `if` con el hook: con `mascot`, no hace falta el estado del juego (ni su proveedor).
  return mascot ? <Drawing def={MASCOT_DEFS[mascot]} {...props} /> : <WornMascot {...props} />;
}

function WornMascot(props: Omit<MascotProps, 'mascot' | 'accessory'>) {
  const { progress, tracks } = useGame();
  const look = currentLook(progress, tracks);
  return <Drawing def={MASCOT_DEFS[look.mascot]} accessory={look.accessory} {...props} />;
}

function Drawing({ def, mood = 'contento', size = 72, accessory }: { def: MascotDef } & Omit<MascotProps, 'mascot'>) {
  return (
    <svg className={`mascot mascot-${def.id} is-${mood}`} width={size} height={size} viewBox="0 0 120 120" aria-hidden="true" focusable="false">
      <def.Figure mood={mood} size={size} />
      {accessory && <AccessoryArt id={accessory} anchors={def.anchors(mood)} />}
    </svg>
  );
}

/** La mascota con un globo de diálogo al lado. El globo es texto de la página: un lector de pantalla lo lee. */
export function MascotSays({ line, className, ...props }: MascotProps & { line: string; className?: string }) {
  return (
    <div className={`mascot-says${className ? ` ${className}` : ''}`}>
      <Mascot {...props} />
      <p className="mascot-bubble">{line}</p>
    </div>
  );
}

/** La mascota que el jugador tiene puesta: la de su look, o Prisma si ya no la tiene (ver currentLook). */
export function useMascot(): MascotDef {
  const { progress, tracks } = useGame();
  return MASCOT_DEFS[currentLook(progress, tracks).mascot];
}

/** Una frase de la mascota puesta para ese momento, elegida por la semilla (ver pickLine). */
export function useMascotLine(category: LineCategory, seed: string): string {
  return pickLine(useMascot().lines[category], seed);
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
