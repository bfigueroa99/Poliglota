import { readFileSync } from 'node:fs';
import { expect } from 'vitest';

/** Ancho y alto de un PNG, de su cabecera IHDR. */
export function pngSize(file: string): [number, number] {
  const bytes = readFileSync(file);
  expect(bytes.subarray(1, 4).toString('latin1'), `${file} no es un PNG`).toBe('PNG');
  return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
}
