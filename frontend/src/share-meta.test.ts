// Lo que ve quien recibe un enlace a Políglota o la encuentra en un buscador (issue #167): título, descripción e
// imagen para las tarjetas de las redes (Open Graph y Twitter) y un bloque JSON-LD `WebApplication` que dice que es
// gratis y en español, con el código MIT y el contenido CC BY-SA 4.0. Viven en index.html; esta prueba lee ese archivo
// y la imagen de public/. La e2e `estatico/metadatos.e2e.ts` comprueba lo mismo en el index.html construido y servido.

import { readFileSync } from 'node:fs';
import { fileURLToPath, URL as NodeURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { readShareMeta } from './test/shareMeta';

const path = (p: string) => fileURLToPath(new NodeURL(p, import.meta.url));
const meta = readShareMeta(readFileSync(path('../index.html'), 'utf8'));

/** Ancho y alto de un PNG, de su cabecera IHDR. */
function pngSize(file: string): [number, number] {
  const bytes = readFileSync(file);
  expect(bytes.subarray(1, 4).toString('latin1'), `${file} no es un PNG`).toBe('PNG');
  return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
}

describe('los metadatos para compartir y buscar', () => {
  it('dan título, tipo y lugar en Open Graph', () => {
    expect(meta.og('og:title')).toBe('Políglota');
    expect(meta.og('og:site_name')).toBe('Políglota');
    expect(meta.og('og:type')).toBe('website');
    expect(meta.og('og:locale')).toBe('es_CL');
  });

  it('repiten la misma descripción, que dice qué enseña y que es gratis', () => {
    const description = meta.named('description');
    expect(description).toMatch(/Vim/);
    expect(description).toMatch(/mecanografía/);
    expect(description).toMatch(/gratis/i);
    expect(meta.og('og:description')).toBe(description);
    expect(meta.named('twitter:description')).toBe(description);
  });

  it('muestran a Peuco en una imagen de 1200 × 630 que la app sirve', () => {
    // El build antepone el dominio público (src/publicOrigin.ts); sin él, una ruta relativa.
    const image = meta.og('og:image');
    expect(image).toBe('%POLIGLOTA_PUBLIC_ORIGIN%/og-peuco.png');
    expect(pngSize(path(`../public${image!.replace('%POLIGLOTA_PUBLIC_ORIGIN%', '')}`))).toEqual([1200, 630]);
    expect(meta.og('og:image:width')).toBe('1200');
    expect(meta.og('og:image:height')).toBe('630');
    expect(meta.og('og:image:type')).toBe('image/png');
    expect(meta.og('og:image:alt')).toMatch(/Peuco/);
  });

  it('piden la tarjeta grande de Twitter, con el mismo título e imagen', () => {
    expect(meta.named('twitter:card')).toBe('summary_large_image');
    expect(meta.named('twitter:title')).toBe(meta.og('og:title'));
    expect(meta.named('twitter:image')).toBe(meta.og('og:image'));
    expect(meta.named('twitter:image:alt')).toBe(meta.og('og:image:alt'));
  });

  it('declaran en JSON-LD una aplicación web gratis y en español, MIT, con su contenido CC BY-SA 4.0', () => {
    expect(meta.jsonLd).toMatchObject({
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'Políglota',
      description: meta.named('description'),
      isAccessibleForFree: true,
      inLanguage: 'es',
      license: 'https://opensource.org/license/mit',
      hasPart: {
        '@type': 'LearningResource',
        inLanguage: 'es',
        isAccessibleForFree: true,
        license: 'https://creativecommons.org/licenses/by-sa/4.0/',
      },
    });
  });
});
