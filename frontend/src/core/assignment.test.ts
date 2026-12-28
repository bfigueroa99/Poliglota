import { describe, expect, it } from 'vitest';
import {
  ASSIGNMENT_MAX_LEVELS,
  ASSIGNMENT_TITLE_MAX,
  assignmentHash,
  assignmentStatus,
  assignmentSummary,
  cleanTitle,
  parseAssignment,
} from './assignment';
import { emptyProgress, levelKey, type Progress } from './game';

const track = {
  id: 'python',
  name: 'Python',
  worlds: [
    { levels: [{ id: 'hola', title: 'Hola' }, { id: 'variables', title: 'Variables' }] },
    { levels: [{ id: 'bucles', title: 'Bucles' }, { id: 'jefe', title: 'Jefe', boss: true }] },
  ],
};

const played = (stars: number, mastery = 2) => ({ stars, completions: 1, mastery, firstAt: '2026-12-01T10:00:00.000Z', lastAt: '2026-12-01T10:00:00.000Z' });

function progressWith(levels: Record<string, ReturnType<typeof played>>): Progress {
  return { ...emptyProgress(), levels };
}

describe('leer una tarea del enlace', () => {
  it('lee la lista de niveles y el título que va después de `--`', () => {
    expect(parseAssignment('python/hola,python/bucles--Bucles para el lunes')).toEqual({
      title: 'Bucles para el lunes',
      levels: [
        { trackId: 'python', levelId: 'hola' },
        { trackId: 'python', levelId: 'bucles' },
      ],
    });
  });

  it('sin título, la tarea no lleva título', () => {
    expect(parseAssignment('vim/primeros-pasos')).toEqual({ title: '', levels: [{ trackId: 'vim', levelId: 'primeros-pasos' }] });
  });

  it('el título puede traer guiones dobles, comas y barras: es todo lo que sigue al primer `--`', () => {
    expect(parseAssignment('vim/a--Unidad 2 -- repaso, 1/2').title).toBe('Unidad 2 -- repaso, 1/2');
  });

  it('lo que no es `pista/nivel` con ids kebab-case se descarta, sin ejecutar ni mostrar nada', () => {
    const a = parseAssignment('vim/ok,,<img src=x onerror=alert(1)>,vim/,/nivel,vim/a/b,Vim/Mayus,vim/con--doble');
    // `vim/con` queda: el `--` empieza el título.
    expect(a.levels).toEqual([
      { trackId: 'vim', levelId: 'ok' },
      { trackId: 'vim', levelId: 'con' },
    ]);
    expect(a.title).toBe('doble');
  });

  it('un nivel repetido cuenta una vez', () => {
    expect(parseAssignment('vim/a,vim/b,vim/a').levels).toHaveLength(2);
  });

  it(`lleva como mucho ${ASSIGNMENT_MAX_LEVELS} niveles: los de más se ignoran`, () => {
    const list = Array.from({ length: 30 }, (_, i) => `vim/n${i}`).join(',');
    const a = parseAssignment(list);
    expect(a.levels).toHaveLength(ASSIGNMENT_MAX_LEVELS);
    expect(a.levels[ASSIGNMENT_MAX_LEVELS - 1].levelId).toBe(`n${ASSIGNMENT_MAX_LEVELS - 1}`);
  });

  it('vacío o roto no falla: es una tarea sin niveles', () => {
    expect(parseAssignment('')).toEqual({ title: '', levels: [] });
    expect(parseAssignment('--')).toEqual({ title: '', levels: [] });
    expect(parseAssignment('%%%')).toEqual({ title: '', levels: [] });
  });
});

describe('el título', () => {
  it(`se corta en ${ASSIGNMENT_TITLE_MAX} caracteres, con puntos suspensivos`, () => {
    const long = 'á'.repeat(ASSIGNMENT_TITLE_MAX + 20);
    const t = cleanTitle(long);
    expect([...t]).toHaveLength(ASSIGNMENT_TITLE_MAX);
    expect(t.endsWith('…')).toBe(true);
  });

  it('pierde los caracteres de control y los que invierten la dirección del texto, y junta los espacios', () => {
    expect(cleanTitle('  Bucles\n\t para\u202E el\u0000 lunes  ')).toBe('Bucles para el lunes');
  });

  it('pierde los de ancho cero y el guion blando, sin dejar espacio, y se queda con la unión de los emoji compuestos', () => {
    expect(cleanTitle('ev\u200bil\u200c.co\u2060m\ufeff le\u00adtras')).toBe('evil.com letras');
    expect(cleanTitle('👩\u200d💻')).toBe('👩\u200d💻');
  });

  it('al cortar no parte una bandera ni un emoji compuesto', () => {
    const t = cleanTitle(`${'a'.repeat(ASSIGNMENT_TITLE_MAX - 2)}🇨🇱👩\u200d💻zzz`);
    expect(t).toBe(`${'a'.repeat(ASSIGNMENT_TITLE_MAX - 2)}🇨🇱…`);
  });

  it('se queda con los emojis y los acentos', () => {
    expect(cleanTitle('Ñandú 🐍')).toBe('Ñandú 🐍');
  });
});

describe('escribir el enlace', () => {
  it('ida y vuelta: lo que se escribe se lee igual, también con un título raro', () => {
    const a = { title: 'Unidad #2: ¿100% listo? -- sí', levels: [{ trackId: 'python', levelId: 'hola' }, { trackId: 'vim', levelId: 'primeros-pasos' }] };
    const hash = assignmentHash(a);
    expect(hash.startsWith('#tarea-python/hola,vim/primeros-pasos--')).toBe(true);
    // El título va codificado: el `#` y el `%` no rompen la dirección.
    expect(hash.slice(1).includes('#')).toBe(false);
    expect(parseAssignment(decodeURIComponent(hash.slice('#tarea-'.length)))).toEqual(a);
  });

  it('sin título no lleva `--`', () => {
    expect(assignmentHash({ title: '', levels: [{ trackId: 'vim', levelId: 'a' }] })).toBe('#tarea-vim/a');
  });

  it('el título que se escribe también se limpia y se corta', () => {
    const hash = assignmentHash({ title: '  hola\u202E  ', levels: [{ trackId: 'vim', levelId: 'a' }] });
    expect(hash).toBe('#tarea-vim/a--hola');
  });
});

describe('el avance de quien la abre', () => {
  it('cada nivel con su estado, sus estrellas y el siguiente para jugar', () => {
    const p = progressWith({ [levelKey('python', 'hola')]: played(3) });
    const s = assignmentStatus(p, [track], parseAssignment('python/hola,python/variables,python/bucles,python/no-existe,rust/hola'));
    expect(s.items.map((i) => i.state)).toEqual(['done', 'open', 'locked', 'missing', 'missing']);
    expect(s.items[0].stars).toBe(3);
    expect(s.items[2].previousTitle).toBe('Variables');
    expect(s.done).toBe(1);
    expect(s.total).toBe(3);
    expect(s.stars).toBe(3);
    expect(s.next?.levelId).toBe('variables');
    expect(s.finished).toBe(false);
  });

  it('si lo que falta está bloqueado, no hay siguiente que jugar, pero dice cuál falta primero', () => {
    const s = assignmentStatus(emptyProgress(), [track], parseAssignment('python/bucles'));
    expect(s.next).toBeUndefined();
    expect(s.blocked?.levelId).toBe('bucles');
  });

  it('terminada cuando cada nivel que existe tiene registro; los que ya no están no cuentan', () => {
    const p = progressWith({ [levelKey('python', 'hola')]: played(3), [levelKey('python', 'variables')]: played(2, 1) });
    const s = assignmentStatus(p, [track], parseAssignment('python/hola,python/variables,python/borrado--Inicio'));
    expect(s.finished).toBe(true);
    expect(s.next).toBeUndefined();
    expect(assignmentSummary('Inicio', s)).toBe('Tarea «Inicio»: 2 de 2, 5 estrellas');
  });

  it('sin niveles que existan, no está terminada', () => {
    expect(assignmentStatus(emptyProgress(), [track], parseAssignment('rust/x')).finished).toBe(false);
  });
});

describe('el resumen para copiar', () => {
  it('sin título ni nombre de nadie, con el singular de una estrella', () => {
    expect(assignmentSummary('', { done: 1, total: 1, stars: 1 })).toBe('Tarea: 1 de 1, 1 estrella');
  });
});
