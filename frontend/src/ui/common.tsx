// Piezas chicas que se repiten en todas las pantallas.

import type { CSSProperties, ReactNode } from 'react';
import type { Track } from '../core/types';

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

/** Una tecla dibujada. Acepta `Esc`, `C-r` (Ctrl+r) o un carácter. */
export function Keycap({ k }: { k: string }) {
  const ctrl = /^(?:C|Ctrl)-(.)$/i.exec(k);
  const label = ctrl ? `Ctrl+${ctrl[1]}` : (KEY_LABELS[k.toLowerCase()] ?? k);
  return <kbd className="keycap">{label}</kbd>;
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

export function TrackBadge({ track, size = 44 }: { track: Pick<Track, 'glyph' | 'color'>; size?: number }) {
  return (
    <span
      className="track-badge"
      style={{ '--track': track.color, width: size, height: size, fontSize: size * 0.4 } as CSSProperties}
      aria-hidden
    >
      {track.glyph}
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
  const colors = ['#7c5cff', '#3fb950', '#f0b429', '#f85149', '#38bdf8', '#f472b6'];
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
