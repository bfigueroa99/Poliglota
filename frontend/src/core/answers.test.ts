import { describe, expect, it } from 'vitest';
import { checkFix, checkInput, normalizeAnswer } from './answers';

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
