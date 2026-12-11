// @vitest-environment jsdom
// La identidad visual: los íconos propios de los logros y la mascota, Peuco (un peuco, la rapaz de Chile), con sus
// frases y los accesorios que le quedan. Las pruebas de «las mascotas» recorren el catálogo entero: una mascota nueva
// pasa por las mismas.

import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ACCESSORIES, MASCOTS, type MascotId } from '../core/cosmetics';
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

// Las listas salen de un registro con todas las claves del tipo: si se agrega un estado o un momento, TypeScript lo
// pide aquí.
const MOODS = Object.keys({ contento: 1, celebrando: 1, pensando: 1, sorprendido: 1, durmiendo: 1 } satisfies Record<MascotMood, 1>) as MascotMood[];
const CATEGORIES = Object.keys({
  bienvenida: 1,
  saludo: 1,
  celebra: 1,
  anima: 1,
  sinVidas: 1,
  legendarioFallido: 1,
  pruebaFallida: 1,
  sesion: 1,
  repasoVacio: 1,
  sinServidor: 1,
  puzzles: 1,
  talleres: 1,
} satisfies Record<LineCategory, 1>) as LineCategory[];

const DEFS = Object.values(MASCOT_DEFS);

/** Lo que dibuja la mascota en una cara: el contenido del <svg>, sin lo que pone la entrada (sus clases). */
function figure(id: MascotId, mood: MascotMood): string {
  const { container, unmount } = render(<Mascot mascot={id} mood={mood} />);
  const svg = container.querySelector('svg')!;
  let html = svg.innerHTML;
  // Los identificadores de los recortes cambian por instancia, aunque el dibujo sea el mismo.
  svg.querySelectorAll('defs [id]').forEach(({ id }, index) => {
    html = html
      .replaceAll(`id="${id}"`, `id="art-${index}"`)
      .replaceAll(`href="#${id}"`, `href="#art-${index}"`)
      .replaceAll(`url(#${id})`, `url(#art-${index})`);
  });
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
    // Por palabra: un nombre dentro de otra palabra no cuenta.
    const others = DEFS.filter((o) => o !== m).map((o) => new RegExp(`\\b${o.name}\\b`));
    expect(Object.values(m.lines).flat().filter((l) => others.some((name) => name.test(l)))).toEqual([]);
  });

  // Español neutro: giros de una región que en otra suenan raros, o peor («corrida»).
  const REGIONAL = [/\bde a (un|una|uno)\b/i, /\baprovech\w* de\b/i, /\bapuro\b/i, /\bcorrida\b/i];

  it.each(DEFS)('$name habla en español neutro: ni «de a uno», ni «aprovecho de», ni «apuro», ni «corrida»', (m) => {
    expect(Object.values(m.lines).flat().filter((l) => REGIONAL.some((re) => re.test(l)))).toEqual([]);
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

  // Un momento se dice en más de una pantalla, así que su frase tiene que valer para todas y no decir lo que la pantalla
  // no dice. `celebra` sale con un nivel de tres estrellas, pero también con la prueba de nivel aprobada con un error
  // (PLACEMENT_MAX_MISTAKES) y con el reto del día cumplido sin el 100 % de precisión. `sesion` cierra un repaso, un
  // repaso por adelantado o una práctica del Dojo, con errores o sin ellos.
  const CLAIMS_NO_MISTAKES = [
    /\bimpecable\b/i,
    /\bperfect[oa]\b/i,
    /\ba la primera\b/i,
    /\bsali[óo] redond[oa]\b/i,
    /\bcero (errores|warnings|bugs|fallos)\b/i,
    /\bsin (errores|warnings|bugs|fallos)\b/i,
    /\b(sin|ni) (un|una|ningún) (solo |sola )?(error|warning|bug|fallo)\b/i,
    /\b(errores|bugs|warnings) no encontrad/i,
    /\btod[oa]s? [^.]*\ben verde\b/i,
  ];

  it.each(DEFS)('$name celebra cualquier victoria: ni celebra ni sesion dicen que no hubo errores', (m) => {
    const lines = [...m.lines.celebra, ...m.lines.sesion];
    expect(lines.filter((l) => CLAIMS_NO_MISTAKES.some((re) => re.test(l)))).toEqual([]);
  });

  // Ni el nombre de un modo (el título de la pantalla ya lo dice) ni lo que vuelve o no al repaso (lo dice el subtítulo).
  const NAMES_THE_SESSION = [/\brepas/i, /\bpráctica\b/i, /\b(no vuelven?|no se olvidan?|se queda)\b/i];

  it.each(DEFS)('$name cierra cualquier sesión: sesion no nombra el repaso ni la práctica, ni promete lo que vuelve', (m) => {
    expect(m.lines.sesion.filter((l) => NAMES_THE_SESSION.some((re) => re.test(l)))).toEqual([]);
  });

  it.each(DEFS)('$name lleva cada accesorio en sus cinco caras, dentro del dibujo y con la figura (salta con ella)', (m) => {
    for (const accessory of ACCESSORIES) {
      for (const mood of MOODS) {
        const { container, unmount } = render(<Mascot mascot={m.id} mood={mood} accessory={accessory.id} />);
        const svg = container.querySelector('svg')!;
        const art = svg.querySelector(`.mascot-accessory.acc-${accessory.id}`);
        expect(art, `${m.id}/${mood}/${accessory.id}`).not.toBeNull();
        expect(art).toHaveClass('mascot-figure');
        expect(svg).toHaveAttribute('aria-hidden', 'true');
        // Los puntos de apoyo caen en el lienzo: un accesorio no queda flotando fuera del dibujo.
        const a = m.anchors(mood);
        const points = [[a.head.x, a.head.y], a.eyes.l, [a.neck.x, a.neck.y]];
        if (a.eyes.r) points.push(a.eyes.r);
        for (const [x, y] of points) {
          expect(x).toBeGreaterThanOrEqual(0);
          expect(x).toBeLessThanOrEqual(120);
          expect(y).toBeGreaterThanOrEqual(0);
          expect(y).toBeLessThanOrEqual(120);
        }
        unmount();
      }
    }
    // Sin accesorio, no hay nada encima.
    const { container } = render(<Mascot mascot={m.id} />);
    expect(container.querySelector('.mascot-accessory')).toBeNull();
  });

  it('lo que dice es texto de la página', () => {
    const { getByText } = render(<MascotSays mascot="peuco" line="Hola" />);
    expect(getByText('Hola').tagName).toBe('P');
  });

  it('la misma semilla elige siempre la misma frase, y semillas distintas reparten', () => {
    const lines = MASCOT_DEFS.peuco.lines.celebra;
    expect(pickLine(lines, 'nivel|120')).toBe(pickLine(lines, 'nivel|120'));
    const seen = new Set(Array.from({ length: 40 }, (_, i) => pickLine(lines, `nivel|${i}`)));
    expect(seen.size).toBe(lines.length);
  });

  it('Peuco abre las alas al celebrar, las abre un poco de sorpresa y las pliega contento', () => {
    const wings = (mood: MascotMood) => {
      const { container, unmount } = render(<Mascot mascot="peuco" mood={mood} />);
      const shape = container.querySelector('.peuco-wings')?.getAttribute('d');
      unmount();
      return shape;
    };
    expect(wings('celebrando')).toBeTruthy();
    expect(wings('sorprendido')).toBeTruthy();
    expect(wings('celebrando')).not.toBe(wings('sorprendido'));
    expect(wings('contento')).toBeUndefined();
  });

  it('Peuco muestra un ojo de perfil y lo cierra al dormir y al celebrar', () => {
    const pupils = (mood: MascotMood) => {
      const { container, unmount } = render(<Mascot mascot="peuco" mood={mood} />);
      const n = container.querySelectorAll('.peuco-pupil').length;
      unmount();
      return n;
    };
    expect(pupils('durmiendo')).toBe(0);
    expect(pupils('celebrando')).toBe(0);
    expect(pupils('contento')).toBe(1);
  });

  it.each(MOODS)('Peuco deja ver el fondo entre las plumas también %s', (mood) => {
    const { container } = render(<><Mascot mascot="peuco" mood={mood} /><Mascot mascot="peuco" /></>);
    const drawings = [...container.querySelectorAll('svg')];
    const masks = drawings.map((svg) => {
      const mask = svg.querySelector('mask')!;
      expect(mask.querySelector('path[fill="black"]')).not.toBeNull();
      expect(svg.querySelector('.mascot-figure [mask]')).toHaveAttribute('mask', `url(#${mask.id})`);
      return mask.id;
    });
    expect(masks[0]).not.toBe(masks[1]);
  });

  it.each([
    ['sin nada puesto', {}],
    // Un look guardado antes de que se quitaran las doce de antes: se lee como Peuco.
    ['con Termi puesta, de antes de Peuco', { look: { theme: 'atlas', mascot: 'termi' as unknown as MascotId, medal: null } }],
  ] as const)('%s, la dice Peuco, la de entrada', (_, patch) => {
    seedProgress({ onboarded: false, ...patch });
    renderWithGame(<Home />);
    expect(document.querySelector('.mascot-peuco')).not.toBeNull();
    expect(MASCOT_DEFS.peuco.lines.bienvenida).toContain(screen.getByText(/\bPeuco\b/).textContent);
  });
});
