// @vitest-environment jsdom
// La identidad visual: los íconos propios de los logros y la mascota (Termi) con sus frases.

import '@testing-library/jest-dom/vitest';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS } from '../core/game';
import { ACHIEVEMENT_ICONS, AchievementIcon, achievementIcon } from './Icons';
import { Mascot, MASCOT_LINES, MascotSays, pickLine, type MascotMood } from './Mascot';

describe('íconos de los logros', () => {
  it('cada logro tiene su ícono propio: uno nuevo sin ícono avisa aquí', () => {
    const missing = ACHIEVEMENTS.map((a) => a.id).filter((id) => !(id in ACHIEVEMENT_ICONS));
    expect(missing).toEqual([]);
  });

  it('un id desconocido cae en el ícono de su familia', () => {
    expect(achievementIcon('racha-1000')).toEqual({ glyph: 'flame', kind: 'constancia' });
    expect(achievementIcon('xp-9000')).toEqual({ glyph: 'bolt', kind: 'xp' });
    expect(achievementIcon('puzzle-1').kind).toBe('reto');
  });

  it('dice su tamaño en --medal-size, para el tema que dibuja el ícono a otra escala', () => {
    const { container } = render(<AchievementIcon id="jefe" size={56} />);
    expect((container.querySelector('.medal') as HTMLElement).style.getPropertyValue('--medal-size')).toBe('56px');
  });

  it('es decorativo y, bloqueado, muestra el candado', () => {
    const { container } = render(<AchievementIcon id="jefe" locked />);
    const medal = container.querySelector('.medal');
    expect(medal).toHaveAttribute('aria-hidden', 'true');
    expect(medal).toHaveClass('is-locked', 'medal-reto');
    expect(container.textContent).toBe('');
  });
});

describe('Termi, la mascota', () => {
  it('es decorativa en todos sus estados', () => {
    const moods: MascotMood[] = ['contento', 'celebrando', 'pensando', 'sorprendido', 'durmiendo'];
    for (const mood of moods) {
      const { container, unmount } = render(<Mascot mood={mood} />);
      const svg = container.querySelector('svg');
      expect(svg).toHaveAttribute('aria-hidden', 'true');
      expect(svg).toHaveClass(`is-${mood}`);
      unmount();
    }
  });

  it('lo que dice es texto de la página', () => {
    const { getByText } = render(<MascotSays line="Hola" />);
    expect(getByText('Hola').tagName).toBe('P');
  });

  it('la misma semilla elige siempre la misma frase, y semillas distintas reparten', () => {
    const lines = MASCOT_LINES.celebra;
    expect(pickLine(lines, 'nivel|120')).toBe(pickLine(lines, 'nivel|120'));
    const seen = new Set(Array.from({ length: 40 }, (_, i) => pickLine(lines, `nivel|${i}`)));
    expect(seen.size).toBe(lines.length);
  });

  it('habla corto: ninguna frase pasa de 90 caracteres', () => {
    const long = Object.values(MASCOT_LINES).flat().filter((l) => l.length > 90);
    expect(long).toEqual([]);
  });

  it('se presenta con su nombre en la bienvenida, y la mascota anterior ya no aparece', () => {
    for (const line of MASCOT_LINES.bienvenida) expect(line).toContain('Termi');
    expect(Object.values(MASCOT_LINES).flat().filter((l) => /Cursi/.test(l))).toEqual([]);
  });

  it('la cara se dibuja en la pantalla: el prompt contento, «…» pensando y la boca abierta al celebrar', () => {
    const face = (mood: MascotMood) => {
      const { container, unmount } = render(<Mascot mood={mood} />);
      const html = container.innerHTML;
      unmount();
      return html;
    };
    expect(face('contento')).toContain('termi-cursor');
    expect(face('pensando').match(/<circle/g)?.length).toBeGreaterThanOrEqual(3);
    expect(new Set((['contento', 'celebrando', 'pensando', 'sorprendido', 'durmiendo'] as MascotMood[]).map(face)).size).toBe(5);
  });
});
