// @vitest-environment jsdom
// Cada pista muestra el logo de su lenguaje (o un ícono propio), no las letras de su `glyph`.

import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BUNDLED_TRACKS } from '../content';
import { TrackBadge } from './common';
import { trackMark } from './TrackLogo';

describe('las insignias de las pistas', () => {
  it('todas las pistas del contenido tienen logo o ícono propio', () => {
    for (const t of BUNDLED_TRACKS) expect(trackMark(t.id), t.id).not.toBeNull();
  });

  it('una pista con logo dibuja el logo en SVG y no sus letras', () => {
    const rust = BUNDLED_TRACKS.find((t) => t.id === 'rust')!;
    const { container } = render(<TrackBadge track={rust} />);
    const badge = container.querySelector('.track-badge')!;
    expect(badge.querySelector('svg path')?.getAttribute('d')).toBeTruthy();
    expect(badge.textContent).toBe('');
    expect(badge.getAttribute('aria-hidden')).not.toBeNull();
  });

  it('lleva la tinta que se lee sobre su color, para los temas que la rellenan: blanca en Python, la del tema en Rust', () => {
    const tinta = (id: string) => {
      const track = BUNDLED_TRACKS.find((t) => t.id === id)!;
      const { container } = render(<TrackBadge track={track} />);
      return (container.querySelector('.track-badge') as HTMLElement).style.getPropertyValue('--track-ink');
    };
    expect(tinta('python')).toBe('#ffffff');
    expect(tinta('rust')).toBe('');
  });

  it('sin id (o con una pista nueva sin logo) muestra su glyph de texto, como antes', () => {
    const { container } = render(<TrackBadge track={{ glyph: 'Zz', color: '#336699' }} />);
    expect(container.querySelector('.track-badge')?.textContent).toBe('Zz');
    const nueva = render(<TrackBadge track={{ id: 'cobol', glyph: 'Cb', color: '#336699' }} />);
    expect(nueva.container.querySelector('.track-badge')?.textContent).toBe('Cb');
  });
});
