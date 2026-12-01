// @vitest-environment jsdom
// La identidad visual: los íconos propios de los logros y las seis mascotas (Cursi, la de por defecto, Termi, Tilde,
// Patito, Bichi y Michi) con sus frases.

import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MASCOTS, type MascotId } from '../core/cosmetics';
import { ACHIEVEMENTS } from '../core/game';
import { ACHIEVEMENT_ICONS, AchievementIcon, achievementIcon } from './Icons';
import { Home } from '../screens/Home';
import { renderWithGame, seedProgress } from '../test/utils';
import { Mascot, MascotSays, pickLine } from './Mascot';
import { MASCOT_DEFS } from './mascots';
import type { LineCategory, MascotMood } from './mascots/types';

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

const NOW = '2026-12-01T12:00:00.000Z';

// Las listas salen de un registro con todas las claves del tipo: si se agrega un estado o un momento, TypeScript lo
// pide aquí.
const MOODS = Object.keys({ contento: 1, celebrando: 1, pensando: 1, sorprendido: 1, durmiendo: 1 } satisfies Record<MascotMood, 1>) as MascotMood[];
const CATEGORIES = Object.keys({
  bienvenida: 1,
  celebra: 1,
  anima: 1,
  sinVidas: 1,
  legendarioFallido: 1,
  pruebaFallida: 1,
  sesion: 1,
  repasoVacio: 1,
  sinServidor: 1,
  puzzles: 1,
} satisfies Record<LineCategory, 1>) as LineCategory[];

const DEFS = Object.values(MASCOT_DEFS);

/** Lo que dibuja la mascota en una cara: el contenido del <svg>, sin lo que pone la entrada (sus clases). */
function figure(id: MascotId, mood: MascotMood): string {
  const { container, unmount } = render(<Mascot mascot={id} mood={mood} />);
  const html = container.querySelector('svg')!.innerHTML;
  unmount();
  return html;
}

describe('las mascotas', () => {
  it.each(MASCOTS)('$name tiene su definición, con su id y el nombre del catálogo', (m) => {
    expect(MASCOT_DEFS[m.id].id).toBe(m.id);
    expect(MASCOT_DEFS[m.id].name).toBe(m.name);
  });

  it.each(MOODS)('cada una tiene su dibujo: ninguna repite la cara %s de otra', (mood) => {
    expect(new Set(DEFS.map((m) => figure(m.id, mood))).size).toBe(DEFS.length);
  });

  it.each(DEFS)('$name es decorativa en sus cinco caras', (m) => {
    for (const mood of MOODS) {
      const { container, unmount } = render(<Mascot mascot={m.id} mood={mood} />);
      expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
      expect(container.querySelector('svg')).toHaveClass(`is-${mood}`, `mascot-${m.id}`);
      unmount();
    }
  });

  it.each(DEFS)('$name tiene cinco caras distintas', (m) => {
    expect(new Set(MOODS.map((mood) => figure(m.id, mood))).size).toBe(MOODS.length);
  });

  it.each(DEFS)('$name tiene al menos tres frases en cada momento', (m) => {
    for (const c of CATEGORIES) expect(m.lines[c].length, `${m.id}/${c}`).toBeGreaterThanOrEqual(3);
  });

  it.each(DEFS)('$name habla corto: ninguna frase pasa de 90 caracteres', (m) => {
    expect(Object.values(m.lines).flat().filter((l) => l.length > 90)).toEqual([]);
  });

  it.each(DEFS)('$name se presenta con su nombre en la bienvenida y no habla con la voz de otra', (m) => {
    for (const line of m.lines.bienvenida) expect(line).toContain(m.name);
    // Por palabra: «Terminado» no nombra a Termi.
    const others = DEFS.filter((o) => o !== m).map((o) => new RegExp(`\\b${o.name}\\b`));
    expect(Object.values(m.lines).flat().filter((l) => others.some((name) => name.test(l)))).toEqual([]);
  });

  it('ninguna frase se repite entre dos mascotas distintas: cada una tiene su banco', () => {
    const owner = new Map<string, string>();
    const repeated: string[] = [];
    for (const m of DEFS) {
      for (const line of new Set(Object.values(m.lines).flat())) {
        const first = owner.get(line);
        if (first === undefined) owner.set(line, m.id);
        else repeated.push(`${first} y ${m.id}: ${line}`);
      }
    }
    expect(repeated).toEqual([]);
  });

  it('lo que dice es texto de la página', () => {
    const { getByText } = render(<MascotSays mascot="cursi" line="Hola" />);
    expect(getByText('Hola').tagName).toBe('P');
  });

  it('la misma semilla elige siempre la misma frase, y semillas distintas reparten', () => {
    const lines = MASCOT_DEFS.cursi.lines.celebra;
    expect(pickLine(lines, 'nivel|120')).toBe(pickLine(lines, 'nivel|120'));
    const seen = new Set(Array.from({ length: 40 }, (_, i) => pickLine(lines, `nivel|${i}`)));
    expect(seen.size).toBe(lines.length);
  });

  it('Termi dibuja la cara en la pantalla: el prompt contento, «…» pensando', () => {
    const face = (mood: MascotMood) => render(<Mascot mascot="termi" mood={mood} />).container.innerHTML;
    expect(face('contento')).toContain('termi-cursor');
    expect(face('pensando').match(/<circle/g)?.length).toBeGreaterThanOrEqual(3);
  });

  // Las que se abren con un logro: puesta y con su logro, la bienvenida es suya, con su dibujo y una frase de su banco.
  const EARNED = MASCOTS.flatMap((m) => (m.unlock.by === 'achievement' ? [{ ...m, achievement: m.unlock.id }] : []));

  it.each(EARNED)('la bienvenida la dice la mascota puesta: $name', (m) => {
    seedProgress({ onboarded: false, look: { theme: 'papel', mascot: m.id, medal: null }, achievements: { [m.achievement]: NOW } });
    renderWithGame(<Home />);
    expect(document.querySelector(`.mascot-${m.id}`)).not.toBeNull();
    expect(MASCOT_DEFS[m.id].lines.bienvenida).toContain(screen.getByText(new RegExp(`\\b${m.name}\\b`)).textContent);
  });

  it.each([
    ['sin nada puesto', {}],
    ['con Termi puesta sin su logro', { look: { theme: 'papel', mascot: 'termi', medal: null } }],
  ] as const)('%s, la dice Cursi', (_, patch) => {
    seedProgress({ onboarded: false, ...patch });
    renderWithGame(<Home />);
    expect(document.querySelector('.mascot-cursi')).not.toBeNull();
    expect(document.querySelector('.mascot-termi')).toBeNull();
    expect(MASCOT_DEFS.cursi.lines.bienvenida).toContain(screen.getByText(/Cursi/).textContent);
  });
});
