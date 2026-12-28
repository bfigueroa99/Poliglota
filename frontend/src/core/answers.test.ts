import { describe, expect, it } from 'vitest';
import { checkFix, checkInput, normalizeAnswer, optionOrder, turnSeed } from './answers';

describe('respuestas escritas', () => {
  it('acepta la misma respuesta en Unicode compuesto o descompuesto', () => {
    const ex = { kind: 'input', prompt: 'Escribe café', explain: 'Café.', answers: ['café'] } as const;
    expect(checkInput({ ...ex, answers: [...ex.answers] }, 'cafe\u0301')).toBe(true);
    expect(normalizeAnswer('a\u0301 b')).toBe('á b');
  });

  it('en SQL, la línea corregida vale con las palabras en mayúsculas o en minúsculas, y un texto no', () => {
    const ex = { kind: 'fix', prompt: 'Arregla la línea', explain: 'Ana.', code: ['SELECT *', 'WHERE nombre = NULL'], answer: 1, answers: ["WHERE nombre = 'Ana' AND edad IS NULL"] } as const;
    const fix = { ...ex, code: [...ex.code], answers: [...ex.answers] };
    for (const line of ["where nombre = 'Ana' and edad is null", "WHERE nombre='Ana' AND edad is NULL", "Where Nombre = 'Ana' and Edad Is Null"]) {
      expect(checkFix(fix, line, 'sql')).toBe(true);
      expect(checkFix(fix, line, 'python')).toBe(false);
    }
    expect(checkFix(fix, "WHERE nombre = 'ana' AND edad IS NULL", 'sql')).toBe(false);
  });

  it('no borra acentos ni ignora mayúsculas cuando son parte de la respuesta', () => {
    expect(normalizeAnswer('A\u0301  =  1;', true)).toBe('Á=1;');
    expect(normalizeAnswer('Á', true)).not.toBe(normalizeAnswer('á', true));
    expect(normalizeAnswer('café')).not.toBe(normalizeAnswer('cafe'));
  });

  it('acepta el punto final que pone el teclado del teléfono en una respuesta de palabras', () => {
    // El doble espacio de iOS y de Gboard escribe «. »: «negarte» llega como «negarte.».
    const ex = { kind: 'input', prompt: 'Responde con un verbo.', explain: 'Negarte.', answers: ['negarte', 'negarte a participar'] } as const;
    const input = { ...ex, answers: [...ex.answers] };
    expect(checkInput(input, 'negarte.', 'plain')).toBe(true);
    expect(checkInput(input, 'Negarte a participar. ', 'plain')).toBe(true);
    expect(checkInput({ ...input, answers: ['3'] }, '3.', 'plain')).toBe(true);
    // Uno solo, y sin dejar pasar una respuesta que no está.
    expect(checkInput(input, 'negarte..', 'plain')).toBe(false);
    expect(checkInput(input, '.', 'plain')).toBe(false);
    expect(checkInput(input, 'callar.', 'plain')).toBe(false);
  });

  it('en la terminal, una opción de una letra con otra caja es otra opción', () => {
    const bash = (answers: string[], value: string) => checkInput({ kind: 'input', prompt: 'Completa', explain: 'Opción.', answers }, value, 'bash');
    for (const [answer, wrong] of [['+x', '+X'], ['u+x', 'u+X'], ['u=rwx', 'u=rwX'], ['-v', '-V'], ['-d --name web1', '-D --name web1'], ['kubectl get pods -l app=recetas', 'kubectl get pods -L app=recetas'], ['git switch -c buscar', 'git switch -C buscar']]) {
      expect(bash([answer], answer)).toBe(true);
      expect(bash([answer], wrong)).toBe(false);
    }
    // Lo demás sigue sin mirar mayúsculas ni espacios de más, y cada variante vale con las suyas.
    expect(bash(['git commit -m "Corrige el puerto"'], 'Git commit  -m "corrige el puerto"')).toBe(true);
    expect(bash(['cp -r fotos respaldo', 'cp -R fotos respaldo'], 'cp -R fotos respaldo')).toBe(true);
    expect(bash(['ls -a'], 'ls-a')).toBe(false);
    // Fuera de la terminal no es una opción.
    expect(checkInput({ kind: 'input', prompt: 'Completa', explain: 'Resta.', answers: ['-x'] }, '-X', 'sql')).toBe(true);
  });

  it('no ignora el punto final en el código, en una orden ni cuando alguna respuesta lleva punto', () => {
    // En un hueco de código, `5.` es otro valor que `5` (un float en Rust).
    const code = { kind: 'input', prompt: 'Completa', explain: 'Cinco.', code: 'let x = ___;', answers: ['5'] } as const;
    expect(checkInput({ ...code, answers: [...code.answers] }, '5.', 'plain')).toBe(false);
    // Con un punto en alguna respuesta, el punto es parte de lo que se pregunta: van todas las variantes escritas.
    const dots = { kind: 'input', prompt: 'Nombre', explain: 'FQDN.', answers: ['db', 'db.svc'] } as const;
    expect(checkInput({ ...dots, answers: [...dots.answers] }, 'db.', 'plain')).toBe(false);
    // Una orden con símbolos, o una de Vim (`caseSensitive`), no se escribe con punto final.
    const ls = { kind: 'input', prompt: '¿Qué comando?', explain: 'ls.', answers: ['ls -a'] } as const;
    expect(checkInput({ ...ls, answers: [...ls.answers] }, 'ls -a.', 'plain')).toBe(false);
    const vim = { kind: 'input', prompt: '¿Qué tecla?', explain: 'dd.', answers: ['dd'], caseSensitive: true } as const;
    expect(checkInput({ ...vim, answers: [...vim.answers] }, 'dd.', 'plain')).toBe(false);
    // Fuera de una pista de prosa, una respuesta de solo palabras puede ser una orden o un número de código.
    const merge = { kind: 'input', prompt: 'Escribe el comando', explain: 'Fusiona.', answers: ['git merge buscar'] } as const;
    expect(checkInput({ ...merge, answers: [...merge.answers] }, 'git merge buscar.', 'bash')).toBe(false);
    expect(checkInput({ ...merge, answers: [...merge.answers] }, 'git merge buscar.')).toBe(false);
    const u8 = { kind: 'input', prompt: '¿El más grande en un u8?', explain: '255.', answers: ['255'] } as const;
    expect(checkInput({ ...u8, answers: [...u8.answers] }, '255.', 'rust')).toBe(false);
  });
});

describe('el lugar de la correcta en una pregunta de opciones (#447)', () => {
  // Una partida muestra el ejercicio t en el turno t + inicio (inicio: los turnos que ya pasaron, por errores o
  // reintentos). Se miran 200 partidas de 20 turnos, cada ejercicio con su clave, con la semilla del reproductor.
  const keyOf = (session: number, t: number) => `pista/nivel/${session}-${t}`;
  const sessions = Array.from({ length: 200 }, (_, start) => Array.from({ length: 20 }, (_, t) => ({ t, start, key: keyOf(start, t) })));
  const seedOf = ({ t, start, key }: { t: number; start: number; key: string }, retry = 0) => turnSeed(t, t + start + retry, key);
  const place = (n: number, answer: number, seed: number) => optionOrder(n, seed).indexOf(answer);

  it('cae en cada lugar cerca de 1/n, sea cual sea su índice en la semilla', () => {
    // El 92 % de los `choice` de las semillas tiene la correcta en el índice 0, y el único `trap` de dos opciones
    // también: excluir el orden original la alejaba de ese lugar (con dos opciones, nunca arriba).
    const seeds = sessions.flat().map((turn) => seedOf(turn));
    for (let n = 2; n <= 5; n++) {
      for (let answer = 0; answer < n; answer++) {
        const counts = Array<number>(n).fill(0);
        for (const seed of seeds) counts[place(n, answer, seed)]++;
        const worst = Math.max(...counts.map((c) => Math.abs(c / seeds.length - 1 / n)));
        expect([n, answer, worst < 0.03]).toEqual([n, answer, true]);
      }
    }
  });

  it('en el mismo turno de partidas distintas, no cae siempre en el mismo lugar', () => {
    // Una partida sin errores muestra el ejercicio t en el turno t. Sin la clave del ejercicio en la semilla, la
    // primera pregunta de cualquier nivel, examen o repaso tenía la correcta siempre abajo.
    for (let n = 2; n <= 5; n++) {
      for (let t = 0; t < 20; t++) {
        const counts = Array<number>(n).fill(0);
        for (let session = 0; session < 1000; session++) counts[place(n, 0, turnSeed(t, t, keyOf(session, t)))]++;
        const worst = Math.max(...counts.map((c) => Math.abs(c / 1000 - 1 / n)));
        expect([n, t, worst < 0.06]).toEqual([n, t, true]);
      }
    }
  });

  it('no se repite ni se evita de un turno al siguiente, ni al reintentar el mismo ejercicio, más que por azar', () => {
    // Con las semillas sin mezclar, si la correcta estaba abajo, en el turno siguiente casi nunca volvía abajo.
    for (let n = 2; n <= 5; n++) {
      const same = Array<number>(n).fill(0);
      const from = Array<number>(n).fill(0);
      const retrySame = Array<number>(n).fill(0);
      const retryFrom = Array<number>(n).fill(0);
      for (const turns of sessions) {
        for (let t = 0; t < turns.length; t++) {
          const here = place(n, 0, seedOf(turns[t]));
          // El mismo ejercicio, que vuelve en el turno siguiente tras un error.
          retryFrom[here]++;
          if (place(n, 0, seedOf(turns[t], 1)) === here) retrySame[here]++;
          if (t === 0) continue;
          const before = place(n, 0, seedOf(turns[t - 1]));
          from[before]++;
          if (here === before) same[before]++;
        }
      }
      const rates = [...same.map((s, i) => s / from[i]), ...retrySame.map((s, i) => s / retryFrom[i])];
      expect([n, rates.every((r) => Math.abs(r - 1 / n) < 0.07)]).toEqual([n, true]);
    }
  });
});
