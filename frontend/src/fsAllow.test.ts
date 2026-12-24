import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { fsAllow } from './fsAllow';

describe('fsAllow', () => {
  let dir = '';
  const tree = () => {
    dir = realpathSync(mkdtempSync(join(tmpdir(), 'fs-allow-')));
    const frontend = join(dir, 'worktree', 'frontend');
    mkdirSync(frontend, { recursive: true });
    return frontend;
  };
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it('en un checkout normal deja solo la raíz del repo: node_modules ya está adentro', () => {
    const frontend = tree();
    mkdirSync(join(frontend, 'node_modules'));
    expect(fsAllow(frontend)).toEqual([resolve(frontend, '..')]);
  });

  it('con node_modules enlazado (el modo paralelo) suma su destino real, y nada más de ese checkout', () => {
    const frontend = tree();
    const real = join(dir, 'principal', 'frontend', 'node_modules');
    mkdirSync(real, { recursive: true });
    symlinkSync(real, join(frontend, 'node_modules'), 'junction');
    const allowed = fsAllow(frontend);
    expect(allowed).toEqual([resolve(frontend, '..'), real]);
    // El resto del checkout principal (sus fuentes, su .git) sigue negado.
    expect(allowed).not.toContain(join(dir, 'principal'));
    expect(allowed).not.toContain(join(dir, 'principal', 'frontend'));
  });

  it('con node_modules enlazado a una carpeta dentro del repo, la raíz ya basta', () => {
    const frontend = tree();
    const inside = join(frontend, '..', 'deps');
    mkdirSync(inside);
    symlinkSync(inside, join(frontend, 'node_modules'), 'junction');
    expect(fsAllow(frontend)).toEqual([resolve(frontend, '..')]);
  });

  it('devuelve la raíz real aunque el checkout cuelgue de un enlace', () => {
    const frontend = tree();
    const alias = join(dir, 'alias');
    symlinkSync(join(dir, 'worktree'), alias, 'junction');
    expect(fsAllow(join(alias, 'frontend'))).toEqual([resolve(frontend, '..')]);
  });

  it('sin node_modules (antes de instalar) no falla', () => {
    const frontend = tree();
    expect(fsAllow(frontend)).toEqual([resolve(frontend, '..')]);
  });
});
