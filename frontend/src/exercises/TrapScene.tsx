// Las escenas de las trampas: Peuco frente a un peligro de la nave, dibujado como una simulación en una pantalla
// oscura (igual en los dos temas, como el editor Vim). Cada escena tiene tres estados: `idle` (antes de correr el
// código), `safe` (el código lo salvó) y `fail` (la trampa se activó).
//
// Cómo se anima: el estado final de cada pieza está escrito como estilo fijo (`.is-fail .trap-bridge { transform… }`) y
// la animación solo recorre el camino hasta ahí. Así, con «reducir movimiento» (que apaga toda animación en
// styles.css) se ve directo cómo terminó, y nada queda a medio camino. Peuco siempre termina a la vista.
//
// El dibujo es decorativo (aria-hidden): lo que pasó lo dice el texto de la consola (`TRAP_OUTCOME`), que es texto de
// la página. Los escenarios y sus dibujos son propios de Políglota. Pisos y techos siguen más allá del cuadro (de -200 a
// 520): en una pantalla ancha la escena queda al centro y los costados muestran su continuación, no bandas vacías.
//
// Peuco, la mascota, es también el personaje de las trampas: el contenido lo nombra en la historia (las consignas, los
// comentarios del código y lo que imprime la consola, como «Peuco avanza sin puente»), así que la escena lo dibuja a
// él (sin el accesorio del jugador, para que nada tape la escena) y la interfaz lo llama por su nombre.

import type { ReactElement } from 'react';
import type { TrapScene } from '../core/types';
import { Mascot, type MascotMood } from '../ui/Mascot';

export type TrapOutcome = 'idle' | 'safe' | 'fail';

/** Qué le pasó a Peuco en cada escena, en una frase. Es lo que dice la consola después de correr el código. */
export const TRAP_OUTCOME: Record<TrapScene, { safe: string; fail: string }> = {
  puente: {
    safe: 'El puente llegó al otro lado y Peuco cruzó.',
    fail: 'El puente no llegó al otro lado y Peuco cayó al fondo.',
  },
  laser: {
    safe: 'Los láseres se apagaron y Peuco pasó.',
    fail: 'Los láseres seguían encendidos: Peuco recibió la descarga.',
  },
  esclusa: {
    safe: 'Se abrió la puerta de la nave y Peuco entró.',
    fail: 'Se abrió la compuerta exterior: Peuco salió flotando al espacio.',
  },
  reactor: {
    safe: 'El reactor se enfrió a tiempo.',
    fail: 'El reactor se recalentó y Peuco quedó cubierto de hollín.',
  },
  compactadora: {
    safe: 'La escotilla se abrió y Peuco salió por arriba.',
    fail: 'La escotilla no se abrió y las paredes dejaron a Peuco delgado como una tarjeta.',
  },
  teletransporte: {
    safe: 'Peuco apareció en la plataforma de destino.',
    fail: 'El salto salió mal: Peuco apareció de cabeza en el techo.',
  },
};

/** El nombre de cada escena, para quien no la ve: va en la descripción de la consola. */
export const TRAP_SCENE_NAME: Record<TrapScene, string> = {
  puente: 'un abismo con un puente de luz',
  laser: 'un pasillo cortado por láseres',
  esclusa: 'una esclusa entre la nave y el espacio',
  reactor: 'un reactor que se calienta',
  compactadora: 'una compactadora con las paredes cerrándose',
  teletransporte: 'un teletransportador con dos plataformas',
};

/** El lado de Peuco en la escena, en unidades del dibujo (la escena mide 320 × 160). */
const SIZE = 44;
/** Dónde quedan las patas de Peuco dentro de su cuadro (los dedos apoyan en y = 109 de 120, sobre su sombra). */
const FOOT = Math.round((SIZE * 109) / 120);

/** Peuco parado con la base en (cx, ground). La clase `trap-actor` es la que mueve cada escena. */
function Actor({ cx, ground, mood }: { cx: number; ground: number; mood: MascotMood }) {
  return (
    <g transform={`translate(${cx - SIZE / 2} ${ground - FOOT})`}>
      <g className="trap-actor">
        <Mascot mascot="peuco" mood={mood} size={SIZE} />
      </g>
    </g>
  );
}

/** Un abismo: Peuco en el borde izquierdo, la baliza en el derecho y un puente de luz que sale del emisor. */
function Puente({ mood }: { mood: MascotMood }) {
  return (
    <>
      <path className="ts-dim" d="M108 134h18M150 142h22M196 128h16M118 152h30M178 156h26" />
      <path className="ts-rock" d="M-200 118H96V160H-200Z" />
      <path className="ts-rock" d="M224 118H520V160H224Z" />
      <path className="ts-dim" d="M12 130l14 8M40 146l18-6M250 134l16 10M286 128l20 6" />
      <rect className="ts-metal" x="84" y="107" width="12" height="11" rx="2" />
      <rect className="ts-bridge trap-bridge" x="96" y="114" width="128" height="4" rx="1" />
      <path className="ts-goal" d="M292 118V90" />
      <circle className="ts-goal-light" cx="292" cy="86" r="4.5" />
      <Actor cx={52} ground={118} mood={mood} />
    </>
  );
}

/** Un pasillo: dos postes con cuatro láseres entre ellos y la puerta de salida al fondo. */
function Laser({ mood }: { mood: MascotMood }) {
  return (
    <>
      <path className="ts-line" d="M-200 24H520M-200 124H520" />
      <path className="ts-dim" d="M-70 24v100M20 24v100M110 24v100M240 24v100M340 24v100" />
      <rect className="ts-door-ok" x="268" y="62" width="36" height="62" rx="2" />
      <circle className="ts-goal-light" cx="286" cy="54" r="3.5" />
      <rect className="ts-metal" x="148" y="40" width="8" height="84" rx="2" />
      <rect className="ts-metal" x="200" y="40" width="8" height="84" rx="2" />
      <g className="trap-lasers">
        <path className="ts-laser" d="M156 52H200M156 70H200M156 88H200M156 106H200" />
      </g>
      <path className="ts-zap trap-zap" d="M150 78l-10-8 3 10-12 2 11 5-7 9 11-6 2 11 3-11" />
      <Actor cx={56} ground={124} mood={mood} />
      <g className="ts-smoke trap-smoke">
        <circle cx="84" cy="70" r="5" />
        <circle cx="94" cy="62" r="6.5" />
        <circle cx="104" cy="56" r="4" />
      </g>
    </>
  );
}

/** Una esclusa: la nave a la izquierda, el espacio a la derecha y una compuerta a cada lado de Peuco. */
function Esclusa({ mood }: { mood: MascotMood }) {
  return (
    <>
      <g className="ts-star">
        <circle cx="258" cy="30" r="1.2" />
        <circle cx="300" cy="22" r="1.6" />
        <circle cx="284" cy="64" r="1" />
        <circle cx="310" cy="96" r="1.3" />
        <circle cx="252" cy="118" r="1" />
        <circle cx="296" cy="140" r="1.5" />
        <circle cx="340" cy="44" r="1.3" />
        <circle cx="372" cy="104" r="1" />
        <circle cx="410" cy="26" r="1.5" />
      </g>
      <path className="ts-dim" d="M320 128a70 70 0 0 0-46 32" />
      <path className="ts-line" d="M-200 30H238M-200 128H238" />
      <rect className="ts-dim" x="14" y="52" width="30" height="22" rx="3" />
      <g className="ts-wind trap-wind">
        <path d="M100 72h40M90 96h56M112 112h36" />
      </g>
      <rect className="ts-door trap-door-in" x="62" y="30" width="10" height="98" />
      <rect className="ts-door is-danger trap-door-out" x="228" y="30" width="10" height="98" />
      <Actor cx={150} ground={128} mood={mood} />
    </>
  );
}

/** Un reactor: el núcleo brilla según la temperatura, y el indicador de la izquierda va del frío al peligro. */
function Reactor({ mood }: { mood: MascotMood }) {
  return (
    <>
      <path className="ts-line" d="M-200 132H520" />
      <path className="ts-ok-arc" d="M48 52A30 30 0 0 1 63 26" />
      <path className="ts-dim-arc" d="M63 26A30 30 0 0 1 93 26" />
      <path className="ts-danger-arc" d="M93 26A30 30 0 0 1 108 52" />
      <path className="ts-needle trap-needle" d="M78 52V27" />
      <circle className="ts-metal" cx="78" cy="52" r="3.5" />
      <path className="ts-dim" d="M240 112h40v20M176 112h-14v20" />
      <rect className="ts-metal" x="176" y="28" width="64" height="104" rx="24" />
      <rect className="ts-core trap-core" x="192" y="44" width="32" height="72" rx="14" />
      <path className="ts-dim" d="M180 62h56M180 98h56" />
      <g className="ts-smoke trap-smoke">
        <circle cx="200" cy="18" r="6" />
        <circle cx="214" cy="10" r="7.5" />
        <circle cx="228" cy="16" r="5" />
      </g>
      <g className="trap-soot">
        <Actor cx={128} ground={132} mood={mood} />
      </g>
    </>
  );
}

/** Una compactadora: Peuco al medio, las paredes con franjas a los lados y la escotilla en el techo. */
function Compactadora({ mood }: { mood: MascotMood }) {
  const stripes = (x: number) => `M${x} 62l18-10M${x} 82l18-10M${x} 102l18-10M${x} 122l18-10M${x} 142l18-10`;
  return (
    <>
      <path className="ts-dim" d="M-200 150H60M260 150H520" />
      <path className="ts-line" d="M60 46H136M184 46H260M60 150H260M60 46V150M260 46V150" />
      <rect className="ts-metal trap-hatch" x="136" y="43" width="48" height="6" rx="1" />
      <path className="ts-danger-dim" d="M96 94l7 5-7 5M224 94l-7 5 7 5" />
      <Actor cx={160} ground={150} mood={mood} />
      <g className="trap-wall-l">
        <rect className="ts-wall" x="62" y="48" width="22" height="100" />
        <path className="ts-stripe" d={stripes(64)} />
      </g>
      <g className="trap-wall-r">
        <rect className="ts-wall" x="236" y="48" width="22" height="100" />
        <path className="ts-stripe" d={stripes(238)} />
      </g>
    </>
  );
}

/** Un teletransportador: la plataforma de salida a la izquierda y la de llegada a la derecha. */
function Teletransporte({ mood }: { mood: MascotMood }) {
  return (
    <>
      <path className="ts-line" d="M-200 16H520M-200 134H520" />
      <path className="ts-dim" d="M40 16v8M120 16v8M200 16v8M280 16v8" />
      <rect className="ts-beam" x="34" y="40" width="52" height="94" />
      <rect className="ts-beam is-goal" x="236" y="40" width="52" height="94" />
      <ellipse className="ts-pad" cx="60" cy="134" rx="30" ry="5" />
      <ellipse className="ts-pad is-goal" cx="262" cy="134" rx="30" ry="5" />
      <g className="ts-glitch trap-glitch">
        <path d="M146 30h14M176 40h18M150 58h10M180 66h12" />
      </g>
      <Actor cx={60} ground={134} mood={mood} />
    </>
  );
}

const SCENES: Record<TrapScene, (props: { mood: MascotMood }) => ReactElement> = {
  puente: Puente,
  laser: Laser,
  esclusa: Esclusa,
  reactor: Reactor,
  compactadora: Compactadora,
  teletransporte: Teletransporte,
};

const MOOD: Record<TrapOutcome, MascotMood> = { idle: 'pensando', safe: 'celebrando', fail: 'sorprendido' };

/** La escena dibujada, en el estado que toca. */
export function TrapStage({ scene, outcome }: { scene: TrapScene; outcome: TrapOutcome }) {
  const Scene = SCENES[scene];
  return (
    <svg className={`trap-svg scene-${scene} is-${outcome}`} viewBox="0 0 320 160" aria-hidden="true" focusable="false">
      <Scene mood={MOOD[outcome]} />
    </svg>
  );
}
