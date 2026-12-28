import { describe, expect, it } from 'vitest';
import { publicOrigin } from './publicOrigin';

describe('publicOrigin', () => {
  it('sin valor queda vacío: la imagen sale con ruta relativa', () => {
    expect(publicOrigin(undefined)).toBe('');
    expect(publicOrigin('  ')).toBe('');
  });

  it('deja el origen sin barra final', () => {
    expect(publicOrigin('https://poliglota.example')).toBe('https://poliglota.example');
    expect(publicOrigin('https://poliglota.example/')).toBe('https://poliglota.example');
    expect(publicOrigin('http://localhost:8080')).toBe('http://localhost:8080');
  });

  it('corta el build con lo que no es solo esquema y dominio', () => {
    for (const bad of ['poliglota.example', 'ftp://poliglota.example', 'https://poliglota.example/app',
      'https://poliglota.example/?a=1', 'https://poliglota.example/#x', 'https://u:p@poliglota.example',
      'javascript:alert(1)', 'https://poliglota.example"><script>']) {
      expect(() => publicOrigin(bad), bad).toThrow(/POLIGLOTA_PUBLIC_ORIGIN/);
    }
  });
});
