// La medalla de una pista: el logo del lenguaje (el de su insignia, TrackLogo.tsx) sobre un disco del material del
// grado, con su cinta. Grande y con peso: el estante del perfil, el festejo al ganarla y, en chico, el ranking.
//
// Como las mascotas: la forma y los colores del grado son de la medalla (bronce, plata y oro, iguales en los dos modos;
// la épica, con el color de su pista y un brillo que la recorre). El trazo y los efectos los pone el tema con las
// variables --track-medal-* de su capa (ver «Las medallas de las pistas» en styles.css). Atlas apaga dos que encendían
// temas de antes, el borde de calcomanía y la trama de holograma: quedan en el dibujo para un tema que los quiera.
//
// Es decorativa (aria-hidden): el texto que la nombra va al lado, en la página («Medalla de oro de Rust», medalLabel).

import { useId, type CSSProperties } from 'react';
import type { MedalGrade } from '../core/medals';
import { useGame } from '../state';
import { badgeInk } from './common';
import { Glyph } from './Icons';
import { trackMark } from './TrackLogo';

/** El grado en una frase: «Medalla de oro», «Medalla épica». */
const GRADE_WORDS: Record<MedalGrade, string> = { bronce: 'de bronce', plata: 'de plata', oro: 'de oro', epica: 'épica' };

/** El nombre del grado solo, para lo que falta («Plata: 12 de 28 niveles»). */
export const GRADE_NAMES: Record<MedalGrade, string> = { bronce: 'Bronce', plata: 'Plata', oro: 'Oro', epica: 'Épica' };

/** El texto de una medalla, el mismo en el estante, en el ranking y donde se la nombre: «Medalla de oro de Rust». */
export function medalLabel(trackName: string, grade: MedalGrade): string {
  return `Medalla ${GRADE_WORDS[grade]} de ${trackName}`;
}

/** El título del festejo al ganarla: «¡Medalla de oro en Rust!». */
export function medalCheer(trackName: string, grade: MedalGrade): string {
  return `¡Medalla ${GRADE_WORDS[grade]} en ${trackName}!`;
}

/**
 * El material de cada grado: el canto (rim), la cara (face), su sombra (shade), el reflejo (light) y la tinta del logo
 * (ink). La épica lleva el canto de oro y la cara del color de su pista (ver gradeColors).
 */
const MATERIAL: Record<Exclude<MedalGrade, 'epica'>, Record<'rim' | 'face' | 'shade' | 'light' | 'ink', string>> = {
  bronce: { rim: '#8a5426', face: '#d38c4e', shade: '#b06a2e', light: '#f7d5b0', ink: '#3b1d07' },
  plata: { rim: '#77818e', face: '#d7dde4', shade: '#aab3bf', light: '#ffffff', ink: '#252e39' },
  oro: { rim: '#a87400', face: '#f3c331', shade: '#d39b0b', light: '#fff4bd', ink: '#463000' },
};

/** Lo oscuro sobre la cara de la épica, si la pista es clara (la misma regla que la tinta de las insignias). */
const EPIC_DARK_INK = '#16120a';

function gradeColors(grade: MedalGrade, color: string): CSSProperties {
  const m =
    grade === 'epica'
      ? { rim: '#e0ae1e', face: color, shade: `color-mix(in srgb, ${color} 72%, #000)`, light: '#ffffff', ink: badgeInk(color) ?? EPIC_DARK_INK }
      : MATERIAL[grade];
  return {
    '--track': color,
    '--grade-rim': m.rim,
    '--grade-face': m.face,
    '--grade-shade': m.shade,
    '--grade-light': m.light,
    '--grade-ink': m.ink,
  } as CSSProperties;
}

// El dibujo, en un lienzo de 100 × 100: dos tiras de cinta que bajan en V y se esconden detrás del disco, el disco con
// su canto estriado, la cara con su sombra y su reflejo, y el logo al centro.
const STRAP_LEFT = '14 2 36 2 62 50 40 50';
const STRAP_RIGHT = '86 2 64 2 38 50 60 50';
const STRIPE_LEFT = '22 2 28 2 54 50 48 50';
const STRIPE_RIGHT = '78 2 72 2 46 50 52 50';
const CX = 50;
const CY = 63;
const RIM = 33;
const FACE = 26;
// La sombra de la cara, una media luna abajo a la derecha: de arriba a la derecha a abajo a la izquierda por el borde, y
// de vuelta por un arco más abierto.
const SHADE = 'M69.92 46.29A26 26 0 0 1 30.08 79.71A32 32 0 0 0 69.92 46.29Z';
// Las líneas de la trama del holograma (las muestra solo un tema que las encienda; Atlas no).
const HOLO = Array.from({ length: 18 }, (_, i) => `M20 ${37.5 + i * 3}H80`).join('');

// En chico (la fila del ranking, unos 28 px), el dibujo entero dejaba el logo en 7 px: hasta este lado la medalla se
// acerca al disco, con la cinta asomada arriba, y el logo crece un 28 %. El encuadre deja lugar al borde de
// calcomanía. Qué más cambia en chico (sin inclinación, menos borde, sin lo que a ese tamaño es ruido) lo dice el CSS
// de `.is-small`: lo decide el tamaño, no el tema.
const SMALL_MAX = 40;
const SMALL_VIEW = '11 24 78 78';

interface TrackMedalProps {
  trackId: string;
  /** El grado ganado; con `locked`, el que sigue (se dibuja en silueta, sin su material). */
  grade: MedalGrade;
  /** El lado en píxeles; el dibujo es cuadrado. */
  size: number;
  /** Todavía no ganada: la silueta, apagada. */
  locked?: boolean;
}

export function TrackMedal({ trackId, grade, size, locked = false }: TrackMedalProps) {
  const { tracks } = useGame();
  const track = tracks.find((t) => t.id === trackId);
  const mark = trackMark(trackId);
  // El recorte de la cara (para el brillo y la trama) necesita un id propio por medalla: hay varias en la página.
  const clip = `medalla${useId().replace(/[^\w-]/g, '')}`;
  const epic = grade === 'epica' && !locked;
  const small = size <= SMALL_MAX;
  const shape = (
    <>
      <polygon points={STRAP_LEFT} />
      <polygon points={STRAP_RIGHT} />
      <circle cx={CX} cy={CY} r={RIM} />
    </>
  );
  return (
    <svg
      className={`track-medal ${locked ? 'is-locked' : `is-${grade}`}${small ? ' is-small' : ''}`}
      style={gradeColors(grade, track?.color ?? 'var(--accent)')}
      width={size}
      height={size}
      viewBox={small ? SMALL_VIEW : '0 0 100 100'}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <clipPath id={clip}>
          <circle cx={CX} cy={CY} r={FACE} />
        </clipPath>
      </defs>
      {/* El borde de calcomanía: la misma forma, más gruesa, detrás (Atlas no lo muestra). */}
      <g className="track-medal-backing">{shape}</g>
      <polygon className="track-medal-strap" points={STRAP_LEFT} />
      <polygon className="track-medal-stripe" points={STRIPE_LEFT} />
      <polygon className="track-medal-strap" points={STRAP_RIGHT} />
      <polygon className="track-medal-stripe" points={STRIPE_RIGHT} />
      <circle className="track-medal-rim" cx={CX} cy={CY} r={RIM} />
      <circle className="track-medal-ridge" cx={CX} cy={CY} r={29.5} />
      <circle className="track-medal-face" cx={CX} cy={CY} r={FACE} />
      <path className="track-medal-shade" d={SHADE} />
      <g clipPath={`url(#${clip})`}>
        <path className="track-medal-holo" d={HOLO} />
        {epic && (
          <g transform={`rotate(24 ${CX} ${CY})`}>
            <rect className="track-medal-sheen" x={39} y={20} width={11} height={86} />
          </g>
        )}
      </g>
      <ellipse className="track-medal-shine" cx={39} cy={49} rx={11} ry={5.5} transform="rotate(-38 39 49)" />
      <g className="track-medal-mark">
        {mark?.kind === 'logo' ? (
          <svg x={37} y={50} width={26} height={26} viewBox="0 0 24 24">
            <path d={mark.path} />
          </svg>
        ) : mark?.kind === 'glyph' ? (
          <g transform="translate(37 50)">
            <Glyph name={mark.name} size={26} />
          </g>
        ) : (
          <text x={CX} y={CY} textAnchor="middle" dominantBaseline="central">
            {track?.glyph}
          </text>
        )}
      </g>
    </svg>
  );
}
