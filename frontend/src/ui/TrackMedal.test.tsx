// @vitest-environment jsdom
// La medalla de una pista (ui/TrackMedal.tsx) y su texto: un dibujo decorativo con el logo del lenguaje sobre el
// disco del grado, y al lado, en la página, el texto que la nombra («Medalla de oro de Rust»).

import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BUNDLED_TRACKS } from '../content';
import { levelKey, type Progress } from '../core/game';
import { MedalShelf } from '../screens/profile/MedalShelf';
import { renderWithGame, seedProgress } from '../test/utils';
import { medalLabel, TrackMedal } from './TrackMedal';

const RUST = BUNDLED_TRACKS.find((t) => t.id === 'rust')!;

/** Todos los niveles de Rust jugados con 3 estrellas, sin legendarios: la medalla de oro. */
function goldInRust(): Partial<Progress> {
  const levels: Progress['levels'] = {};
  for (const l of RUST.worlds.flatMap((w) => w.levels)) levels[levelKey('rust', l.id)] = { stars: 3, completions: 1, firstAt: 'x', lastAt: 'x' };
  return { levels };
}

describe('la medalla de una pista', () => {
  it('se nombra con su grado y su pista', () => {
    expect(medalLabel('Rust', 'bronce')).toBe('Medalla de bronce de Rust');
    expect(medalLabel('Rust', 'plata')).toBe('Medalla de plata de Rust');
    expect(medalLabel('Rust', 'oro')).toBe('Medalla de oro de Rust');
    expect(medalLabel('Rust', 'epica')).toBe('Medalla épica de Rust');
  });

  it('las medallas son decorativas y su texto está al lado', () => {
    seedProgress(goldInRust());
    renderWithGame(<MedalShelf />);
    const text = screen.getByText('Medalla de oro de Rust');
    expect(text).toBeVisible();
    // El texto es de la página, no del dibujo; y el dibujo, de la misma tarjeta, no se lee.
    expect(text.closest('svg')).toBeNull();
    const card = text.closest('li')!;
    const medal = card.querySelector('svg.track-medal')!;
    expect(medal).toHaveAttribute('aria-hidden', 'true');
    expect(medal).toHaveAttribute('focusable', 'false');
    expect(medal.querySelector('title, desc')).toBeNull();
  });

  it('dibuja el logo del lenguaje sobre el disco del grado', () => {
    seedProgress();
    const { container } = renderWithGame(<TrackMedal trackId="rust" grade="oro" size={64} />);
    const medal = container.querySelector('svg.track-medal')!;
    expect(medal).toHaveClass('is-oro');
    expect(medal).toHaveAttribute('width', '64');
    // El logo de Rust (simple-icons), no sus letras.
    expect([...medal.querySelectorAll('path')].some((p) => (p.getAttribute('d') ?? '').length > 200)).toBe(true);
    expect(medal.textContent).toBe('');
  });

  it('en chico (la fila del ranking) la decide el tamaño: se acerca al disco; en grande va entera', () => {
    seedProgress();
    const small = renderWithGame(<TrackMedal trackId="rust" grade="oro" size={28} />).container.querySelector('svg.track-medal')!;
    expect(small).toHaveClass('is-small');
    expect(small.getAttribute('viewBox')).not.toBe('0 0 100 100');
    const big = renderWithGame(<TrackMedal trackId="rust" grade="oro" size={72} />).container.querySelector('svg.track-medal')!;
    expect(big).not.toHaveClass('is-small');
    expect(big).toHaveAttribute('viewBox', '0 0 100 100');
  });

  it('la épica lleva el color de la pista y su brillo; la que falta, solo la silueta', () => {
    seedProgress();
    const epic = renderWithGame(<TrackMedal trackId="rust" grade="epica" size={64} />).container.querySelector<SVGElement>('svg.track-medal')!;
    expect(epic.style.getPropertyValue('--track')).toBe(RUST.color);
    expect(epic.querySelector('.track-medal-sheen')).not.toBeNull();
    const gold = renderWithGame(<TrackMedal trackId="rust" grade="oro" size={64} />).container.querySelector('svg.track-medal')!;
    expect(gold.querySelector('.track-medal-sheen')).toBeNull();
    const locked = renderWithGame(<TrackMedal trackId="rust" grade="bronce" size={64} locked />).container.querySelector('svg.track-medal')!;
    expect(locked).toHaveClass('is-locked');
    expect(locked).not.toHaveClass('is-bronce');
  });
});
