// Piezas chicas que se repiten en todas las pantallas.

import type { CSSProperties, ReactNode } from 'react';
import type { Track } from '../core/types';
import { Glyph } from './Icons';
import { trackMark } from './TrackLogo';

const KEY_LABELS: Record<string, string> = {
  esc: 'Esc',
  cr: 'Enter',
  enter: 'Enter',
  bs: '⌫',
  tab: 'Tab',
  space: 'Espacio',
  ' ': 'Espacio',
  left: '←',
  right: '→',
  up: '↑',
  down: '↓',
};

/** El nombre que se muestra de una tecla: `Esc`, `C-r` → «Ctrl+r», ` ` → «Espacio» o el mismo carácter. */
export function keyLabel(k: string): string {
  const ctrl = /^(?:C|Ctrl)-(.)$/i.exec(k);
  return ctrl ? `Ctrl+${ctrl[1]}` : (KEY_LABELS[k.toLowerCase()] ?? k);
}

/** Una tecla dibujada. Acepta `Esc`, `C-r` (Ctrl+r) o un carácter. */
export function Keycap({ k }: { k: string }) {
  return <kbd className="keycap">{keyLabel(k)}</kbd>;
}

/** Una secuencia de teclas internas (`['d', 'w', 'Esc']`) como teclas dibujadas. */
export function KeySequence({ keys }: { keys: string[] }) {
  return (
    <span className="key-seq">
      {keys.map((k, i) => <Keycap key={i} k={k} />)}
    </span>
  );
}

export function ProgressBar({ value, max, color, label, valueText }: { value: number; max: number; color?: string; label?: string; valueText?: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div
      className="progress"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-label={label}
      aria-valuetext={valueText}
      style={color ? ({ '--bar': color } as CSSProperties) : undefined}
    >
      <div className="progress-fill" style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Stars({ count, max = 3, size = 'md' }: { count: number; max?: number; size?: 'sm' | 'md' | 'lg' }) {
  return (
    <span className={`stars stars-${size}`} role="img" aria-label={`${count} de ${max} estrellas`}>
      {Array.from({ length: max }, (_, i) => (
        <svg key={i} aria-hidden="true" viewBox="0 0 24 24" className={i < count ? 'star on' : 'star'} style={{ animationDelay: `${i * 160}ms` }}>
          <path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.5L12 17.3l-5.9 3.2 1.3-6.5-4.9-4.6 6.6-.8z" />
        </svg>
      ))}
    </span>
  );
}

/**
 * El dominio de un nivel: cuántas de sus rondas lleva (core/game.ts, `masteryOf`). Una marca llena por ronda y una hueca
 * por cada una que falta: la forma lo dice, no solo el color.
 */
export function MasteryMeter({ value, max = 3 }: { value: number; max?: number }) {
  return (
    <span className="mastery-meter" role="img" aria-label={`Dominio: ${value} de ${max}`}>
      {Array.from({ length: max }, (_, i) => (
        <span key={i} aria-hidden="true" className={i < value ? 'mastery-pip on' : 'mastery-pip'} />
      ))}
    </span>
  );
}

export function Hearts({ left, max }: { left: number; max: number }) {
  return (
    <span className="hearts" role="img" aria-label={`${left} de ${max} vidas`}>
      {Array.from({ length: max }, (_, i) => (
        <svg key={i} aria-hidden="true" viewBox="0 0 24 24" className={i < left ? 'heart on' : 'heart'}>
          <path d="M12 21s-7.5-4.6-9.6-9.3C.9 8.3 3 4.5 6.6 4.5c2.1 0 3.6 1.2 5.4 3.1 1.8-1.9 3.3-3.1 5.4-3.1 3.6 0 5.7 3.8 4.2 7.2C19.5 16.4 12 21 12 21z" />
        </svg>
      ))}
    </span>
  );
}

/** Luminancia relativa (WCAG 2) de un color en [r, g, b], de 0 a 255. */
function luminance(rgb: number[]): number {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const contrast = (a: number[], b: number[]) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/**
 * La tinta del logo en una insignia rellena del color de la pista (como la dibuja Papel). Por omisión la pone el CSS:
 * un tono casi negro (el 22 % del color de la pista). En los colores de marca oscuros (el azul de Python, el de
 * TypeScript) esa tinta no llega a 4.5:1: entonces, blanco. En los tonos medios, donde ni esa tinta ni el blanco
 * llegan (los violetas de Matemáticas y Algoritmos), negro: siempre contrasta más que la tinta del 22 %. Devuelve
 * undefined para dejar la del CSS.
 */
export function badgeInk(color: string): string | undefined {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(color);
  if (!m) return undefined;
  const rgb = m.slice(1).map((h) => parseInt(h, 16));
  const dark = contrast(rgb, rgb.map((v) => v * 0.22));
  if (dark >= 4.5) return undefined;
  const white = contrast(rgb, [255, 255, 255]);
  if (white >= 4.5) return '#ffffff';
  return contrast(rgb, [0, 0, 0]) > white ? '#000000' : '#ffffff';
}

/**
 * La insignia de una pista: el logo de su lenguaje (ver TrackLogo.tsx); sin `id`, o si la pista no tiene logo ni ícono
 * propio, su `glyph` de texto. Cada tema la dibuja a su manera con el color de la pista (--track) y, si la rellena de
 * ese color, con la tinta que se lee encima (--track-ink, ver badgeInk): ui/badge.test.ts revisa el contraste de cada
 * forma. Decorativa: el nombre de la pista está siempre al lado.
 */
export function TrackBadge({ track, size = 44 }: { track: Pick<Track, 'glyph' | 'color'> & { id?: string }; size?: number }) {
  const mark = trackMark(track.id);
  const inner = Math.round(size * 0.56);
  return (
    <span
      className={mark ? 'track-badge has-mark' : 'track-badge'}
      style={{ '--track': track.color, '--track-ink': badgeInk(track.color), width: size, height: size, fontSize: size * 0.4 } as CSSProperties}
      aria-hidden
    >
      {mark?.kind === 'logo' ? (
        <svg width={inner} height={inner} viewBox="0 0 24 24" focusable="false">
          <path d={mark.path} fill="currentColor" />
        </svg>
      ) : mark?.kind === 'glyph' ? (
        <Glyph name={mark.name} size={inner} />
      ) : (
        track.glyph
      )}
    </span>
  );
}

/** Un anillo de progreso (la meta diaria, el nivel del jugador). */
export function Ring({ value, max, size = 56, stroke = 6, color, children }: {
  value: number;
  max: number;
  size?: number;
  stroke?: number;
  color?: string;
  children?: ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = max > 0 ? Math.min(1, value / max) : 0;
  return (
    // El tamaño va en una variable de CSS (no en width/height en línea), para que una pantalla angosta lo achique.
    <span className="ring" style={{ '--ring': `${size}px` } as CSSProperties}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} className="ring-track" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          className="ring-fill"
          strokeWidth={stroke}
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          style={color ? { stroke: color } : undefined}
        />
      </svg>
      <span className="ring-label">{children}</span>
    </span>
  );
}

export function Flame({ lit }: { lit: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={lit ? 'flame lit' : 'flame'} aria-hidden>
      <path d="M12 2c1 3.5 5 5.5 5 10.5A5 5 0 0 1 7 12.5c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-6 1-9z" />
    </svg>
  );
}

export function Bolt() {
  return (
    <svg viewBox="0 0 24 24" className="bolt" aria-hidden>
      <path d="M13 2L4 14h7l-1 8 9-12h-7z" />
    </svg>
  );
}

/** Confeti al terminar un nivel. Con "reducir movimiento" activado no se dibuja. */
export function Confetti() {
  // Los dos de la app (el cian y el magenta, que siguen al tema), el dorado de las estrellas y el verde del acierto.
  const colors = ['var(--accent)', 'var(--special)', 'var(--gold)', 'var(--good)', 'var(--neon-cyan)', 'var(--neon-magenta)'];
  return (
    <div className="confetti" aria-hidden>
      {Array.from({ length: 48 }, (_, i) => {
        const style = {
          left: `${(i * 37) % 100}%`,
          background: colors[i % colors.length],
          animationDelay: `${(i % 12) * 70}ms`,
          animationDuration: `${1600 + ((i * 53) % 900)}ms`,
          transform: `rotate(${(i * 47) % 360}deg)`,
        } as CSSProperties;
        return <span key={i} style={style} />;
      })}
    </div>
  );
}

/**
 * Lo que Políglota no cobra, dicho donde se decide quedarse (issue #164): en la bienvenida y en el perfil, junto a
 * exportar. La queja que más se repite contra las apps del rubro es el cobro, y aquí no hay ninguno; sin nombres ni
 * cifras de otras apps. Las vidas no se recargan con el tiempo: sin vidas, el nivel sigue al tiro (Player.tsx).
 */
export const FREE_NOTE =
  'Gratis, sin suscripción y sin anuncios. Sin esperar a que vuelvan las vidas: si se te acaban, sigues de inmediato. ' +
  'Tu progreso es tuyo y lo exportas cuando quieras; el contenido es CC BY-SA 4.0.';

/**
 * La misma nota en corto, para la bienvenida (issue #187): va junto a «Empezar», en la columna de la pista sugerida, y
 * así no alarga el héroe; con el texto largo, el héroe pasaba la mitad de la pantalla a 1280×720 y las pistas quedaban
 * bajo el pliegue (e2e/estatico/portada.e2e.ts). Dice lo mismo que la larga, punto por punto.
 */
const FREE_NOTE_LICENSE = 'CC BY-SA 4.0';
const FREE_NOTE_SHORT_LEAD = 'Gratis, sin suscripción ni anuncios, y sin esperar vidas. Tu progreso se exporta y el contenido es ';
export const FREE_NOTE_SHORT = `${FREE_NOTE_SHORT_LEAD}${FREE_NOTE_LICENSE}.`;

export function FreeNote({ short = false }: { short?: boolean }) {
  return (
    <p className="muted small free-note" role="note">
      {short ? (
        <>
          {/* La licencia en un solo trozo: en la columna angosta, el navegador cortaba tras el guion de «BY-SA». */}
          {FREE_NOTE_SHORT_LEAD}
          <span className="nowrap">{FREE_NOTE_LICENSE}</span>.
        </>
      ) : (
        FREE_NOTE
      )}
    </p>
  );
}
