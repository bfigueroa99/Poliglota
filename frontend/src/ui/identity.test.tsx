// @vitest-environment jsdom
// La identidad visual: los íconos propios de los logros y las mascotas (Cursi, la de por defecto, y Termi) con sus
// frases.

import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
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

// Cada mascota una vez: mientras una no tiene su dibujo (Tilde, Patito, Bichi y Michi, hasta la Tarea 13), su entrada
// es la misma definición de Cursi y no se prueba dos veces.
const DEFS = [...new Set(Object.values(MASCOT_DEFS))];

describe('las mascotas', () => {
  it.each(DEFS)('$name es decorativa en sus cinco caras', (m) => {
    for (const mood of MOODS) {
      const { container, unmount } = render(<Mascot mascot={m.id} mood={mood} />);
      expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
      expect(container.querySelector('svg')).toHaveClass(`is-${mood}`, `mascot-${m.id}`);
      unmount();
    }
  });

  it.each(DEFS)('$name tiene cinco caras distintas', (m) => {
    const face = (mood: MascotMood) => {
      const { container, unmount } = render(<Mascot mascot={m.id} mood={mood} />);
      const html = container.innerHTML.replace(/ class="[^"]*is-\w+[^"]*"/, '');
      unmount();
      return html;
    };
    expect(new Set(MOODS.map(face)).size).toBe(MOODS.length);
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
    // DEFS ya junta las entradas que son la misma definición (las que todavía caen en Cursi): se comparan mascotas.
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

  it('la bienvenida la dice la mascota puesta', async () => {
    seedProgress({ onboarded: false, look: { theme: 'papel', mascot: 'termi', medal: null }, achievements: { termi: NOW } });
    renderWithGame(<Home />);
    expect(document.querySelector('.mascot-termi')).not.toBeNull();
    expect(MASCOT_DEFS.termi.lines.bienvenida).toContain(screen.getByText(/Termi/).textContent);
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
