import { describe, expect, it } from 'vitest';
import { pythonLoadError } from './errors';

describe('cuando Python no carga', () => {
  it('sin conexión, dice que se baja la primera vez y qué hacer', () => {
    expect(pythonLoadError(new TypeError('Failed to fetch dynamically imported module: https://…'), false)).toBe(
      'Python se baja la primera vez que lo usas, y ahora no hay conexión. Prueba de nuevo cuando vuelva.',
    );
  });

  it('con conexión, dice el motivo', () => {
    expect(pythonLoadError(new Error('sin memoria'), true)).toBe('No pude cargar Python: sin memoria');
    expect(pythonLoadError('raro', true)).toBe('No pude cargar Python: raro');
  });
});
