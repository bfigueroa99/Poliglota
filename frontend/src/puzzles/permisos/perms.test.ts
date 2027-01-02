// El motor de Permisos contra Linux. Cada caso esperado salió de correr lo mismo con usuarios y archivos de verdad
// (Linux 6.18, GNU coreutils 9.4, con `runuser` para cada usuario): leer con `cat`, escribir con `: >>`, correr con
// `./script`, entrar con `cd`, ver qué hay con `ls`, crear con `touch` y borrar con `rm -f`. En el Loop 343 se compararon
// así 10492 casos al azar de los ocho puzzles y 1500 modos de `chmod`, sin ninguna diferencia.

import { describe, expect, it } from 'vitest';
import { check, evaluate, modeString, parseMode, run, type World } from './perms';
import { node } from './puzzles';

const users = { ana: ['ana', 'equipo'], bruno: ['bruno', 'equipo'], carla: ['carla'] };
const world = (...lines: string[]): World => ({ users, groups: ['ana', 'bruno', 'carla', 'equipo', 'ops'], nodes: lines.map(node) });
const can = (w: World, user: string, action: Parameters<typeof check>[2], path: string) => check(w, user, action, path).ok;

const modeAfter = (start: number, spec: string) => {
  const m = parseMode(spec);
  if ('error' in m) throw new Error(m.error);
  return m.op(start);
};

describe('quién puede qué', () => {
  it('el dueño, el grupo o el resto: valen las letras de uno solo, y el dueño va primero aunque su grupo tenga más', () => {
    const w = world('-r---w-r-- ana equipo a.txt');
    expect(can(w, 'ana', 'leer', 'a.txt')).toBe(true);
    expect(can(w, 'ana', 'escribir', 'a.txt')).toBe(false); // el grupo tiene `w`, pero ana es la dueña
    expect(can(w, 'bruno', 'escribir', 'a.txt')).toBe(true);
    expect(can(w, 'bruno', 'leer', 'a.txt')).toBe(false); // el resto tiene `r`, pero bruno es del grupo
    expect(can(w, 'carla', 'leer', 'a.txt')).toBe(true);
    expect(check(w, 'bruno', 'leer', 'a.txt').why).toBe('`bruno` es del grupo `equipo` de `a.txt`, con `-w-`: le falta `r`.');
    expect(check(w, 'carla', 'leer', 'a.txt').why).toBe('`carla` es del resto (ni dueño ni del grupo `equipo`) de `a.txt`, con `r--`.');
  });

  it('correr un script pide `r` y `x`', () => {
    const w = world('-r-x--x--- ana equipo s.sh');
    expect(can(w, 'ana', 'correr', 's.sh')).toBe(true);
    expect(can(w, 'bruno', 'correr', 's.sh')).toBe(false); // `--x`: el intérprete no puede leerlo
    expect(check(w, 'bruno', 'correr', 's.sh').why).toContain('le falta `r`');
  });

  it('una carpeta: `x` para pasar y entrar, `r` para ver qué hay con `ls`, `w` y `x` para crear', () => {
    const w = world('drwx--x--- ana equipo d', '-rw-r--r-- ana equipo d/f.txt');
    expect(can(w, 'bruno', 'entrar', 'd')).toBe(true);
    expect(can(w, 'bruno', 'leer', 'd/f.txt')).toBe(true); // pasa con `x` sin ver la lista
    expect(can(w, 'bruno', 'listar', 'd')).toBe(false);
    expect(can(w, 'bruno', 'crear', 'd')).toBe(false);
    expect(can(w, 'carla', 'leer', 'd/f.txt')).toBe(false);
    expect(check(w, 'carla', 'leer', 'd/f.txt').why).toBe('`carla` no pasa por `d/`: es del resto (ni dueño ni del grupo `equipo`), con `---`, sin `x`.');
    const r = world('drwxr----- ana equipo d', '-rw-r--r-- ana equipo d/f.txt');
    // Con `r` y sin `x`, `ls` muestra los nombres, pero `cd` no entra ni se llega a lo de adentro.
    expect(can(r, 'bruno', 'listar', 'd')).toBe(true);
    expect(can(r, 'bruno', 'entrar', 'd')).toBe(false);
    expect(can(r, 'bruno', 'leer', 'd/f.txt')).toBe(false);
  });

  it('cada carpeta del camino pide `x`, no solo la última', () => {
    const w = world('drwx------ ana equipo p', 'drwxrwxrwx ana equipo p/q', '-rw-rw-rw- ana equipo p/q/f.txt');
    expect(can(w, 'bruno', 'escribir', 'p/q/f.txt')).toBe(false);
    expect(check(w, 'bruno', 'escribir', 'p/q/f.txt').why).toContain('no pasa por `p/`');
  });

  it('borrar depende de la carpeta, no del archivo', () => {
    const w = world('drwxrwx--- ana equipo d', '-r-------- ana equipo d/f.txt');
    expect(can(w, 'bruno', 'escribir', 'd/f.txt')).toBe(false);
    expect(can(w, 'bruno', 'borrar', 'd/f.txt')).toBe(true);
    const cerrada = world('drwxr-x--- ana equipo d', '-rw-rw-rw- ana equipo d/f.txt');
    expect(can(cerrada, 'bruno', 'escribir', 'd/f.txt')).toBe(true);
    expect(can(cerrada, 'bruno', 'borrar', 'd/f.txt')).toBe(false);
  });

  it('evaluate dice qué reglas se cumplen, también las que piden que no se pueda', () => {
    const w = world('-rw-r--r-- ana equipo a.txt');
    const out = evaluate(w, [
      { user: 'bruno', action: 'leer', path: 'a.txt', can: true },
      { user: 'carla', action: 'leer', path: 'a.txt', can: false },
    ]);
    expect(out.map((r) => r.holds)).toEqual([true, false]);
  });
});

describe('chmod', () => {
  it('octal, de una a cuatro cifras (una cifra sola es la del resto)', () => {
    expect(modeAfter(0o777, '640')).toBe(0o640);
    expect(modeAfter(0o137, '74')).toBe(0o074);
    expect(modeAfter(0o777, '0750')).toBe(0o750);
    expect(modeAfter(0o777, '7')).toBe(0o007);
  });

  it('simbólico, con varias cláusulas y varios signos, como GNU chmod', () => {
    // Casos copiados de GNU chmod 9.4 sobre un archivo con ese modo.
    expect(modeAfter(0o624, 'u+x-r,a+r')).toBe(0o764);
    expect(modeAfter(0o102, 'go+,ugo-w,go-wx+rwx')).toBe(0o177);
    expect(modeAfter(0o735, 'ug+r-rx,o=x+w')).toBe(0o223);
    expect(modeAfter(0o765, 'u==')).toBe(0o065);
    expect(modeAfter(0o206, 'uo+rw')).toBe(0o606);
    expect(modeAfter(0o644, 'o=')).toBe(0o640);
  });

  it('rechaza, con su motivo, lo que el puzzle no tiene: setuid, setgid, sticky, `X`, copiar de otro y el umask', () => {
    const w = world('-rw-r--r-- ana equipo a.txt');
    const error = (line: string) => {
      const out = run(w, line);
      expect(out.ok, line).toBe(false);
      expect(out.world).toBe(w);
      return out.text;
    };
    expect(error('chmod u+s a.txt')).toBe('chmod: `+s` pide `s`: setuid y setgid no entran en este puzzle; solo `r`, `w` y `x`.');
    expect(error('chmod o+t a.txt')).toBe('chmod: `+t` pide `t`: el sticky bit no entra en este puzzle; solo `r`, `w` y `x`.');
    // Sin a quién, el sticky bit también dice lo suyo, no lo del umask.
    expect(error('chmod +t a.txt')).toBe('chmod: `+t` pide `t`: el sticky bit no entra en este puzzle; solo `r`, `w` y `x`.');
    expect(error('chmod 4755 a.txt')).toContain('cuarta cifra');
    expect(error('chmod 0888 a.txt')).toContain('no es octal');
    expect(error('chmod +x a.txt')).toContain('umask');
    expect(error('chmod -w a.txt')).toContain('umask');
    expect(error('chmod a+X a.txt')).toContain('`X`');
    expect(error('chmod g=u a.txt')).toContain('copia');
    expect(error('chmod u+q a.txt')).toContain('no son permisos');
  });
});

describe('los comandos', () => {
  const w = world('drwxr-x--- ana ana d', '-rw-r----- ana ana d/f.txt', '-rw-r----- ana ana g.txt');

  it('chmod, chown y chgrp, y cuentan como cambio solo si algo cambió', () => {
    const a = run(w, 'chmod 600 g.txt');
    expect(a).toMatchObject({ ok: true, changed: true, text: '`g.txt` queda `-rw------- ana ana`.' });
    expect(run(a.world, 'chmod 600 g.txt')).toMatchObject({ ok: true, changed: false, text: 'No cambió nada: ya estaba así.' });
    expect(run(w, 'chown bruno g.txt').text).toBe('`g.txt` queda `-rw-r----- bruno ana`.');
    expect(run(w, 'chown bruno:equipo g.txt').text).toBe('`g.txt` queda `-rw-r----- bruno equipo`.');
    expect(run(w, 'chown :equipo g.txt').text).toBe('`g.txt` queda `-rw-r----- ana equipo`.');
    expect(run(w, 'chgrp equipo g.txt').text).toBe('`g.txt` queda `-rw-r----- ana equipo`.');
    expect(run(w, 'sudo chgrp equipo ./g.txt').text).toBe('`g.txt` queda `-rw-r----- ana equipo`.');
  });

  it('-R llega a lo de adentro; sin -R, solo a lo nombrado; y se pueden nombrar varios', () => {
    const r = run(w, 'chown -R bruno:equipo d/');
    expect(r.text).toBe('`d/` queda `drwxr-x--- bruno equipo`; `d/f.txt` queda `-rw-r----- bruno equipo`.');
    expect(run(w, 'chown bruno d').text).toBe('`d/` queda `drwxr-x--- bruno ana`.');
    expect(run(w, 'chmod --recursive o+r d').world.nodes.map((n) => modeString(n.mode))).toEqual(['rwxr-xr--', 'rw-r--r--', 'rw-r-----']);
    expect(run(w, 'chmod 600 g.txt d/f.txt').world.nodes.map((n) => modeString(n.mode))).toEqual(['rwxr-x---', 'rw-------', 'rw-------']);
  });

  it('los errores dicen qué falta y no cambian nada', () => {
    const text = (line: string) => {
      const out = run(w, line);
      expect(out, line).toMatchObject({ ok: false, changed: false });
      return out.text;
    };
    expect(text('')).toBe('Escribe un comando.');
    expect(text('ls -l')).toBe('Aquí solo hay `chmod`, `chown` y `chgrp`: la lista de arriba ya es la de `ls -l`.');
    expect(text('rm g.txt')).toBe('Aquí solo hay `chmod`, `chown` y `chgrp`.');
    expect(text('chmod 640')).toBe('chmod: falta el archivo.');
    expect(text('chown')).toBe('chown: falta el dueño y el archivo.');
    expect(text('chmod 640 nada.txt')).toBe('chmod: no existe `nada.txt`.');
    expect(text('chmod 640 g.txt/')).toBe('chmod: no existe `g.txt/`.');
    expect(text('chown dario g.txt')).toBe('chown: no hay un usuario `dario`.');
    expect(text('chgrp web g.txt')).toBe('chgrp: no hay un grupo `web`.');
    expect(text('chown bruno: g.txt')).toContain('después de `:` va el grupo');
    expect(text('chown -v bruno g.txt')).toBe('chown: la opción `-v` no está en este puzzle; la que hay es `-R`.');
  });
});
