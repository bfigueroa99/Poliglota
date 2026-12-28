// El manifest web: lo que pide un navegador para ofrecer «Instalar» (issue #169). Vive en public/, que Vite copia tal
// cual, y los íconos los dibuja scripts/pwa-icons.mjs.

import { readFileSync } from 'node:fs';
import { fileURLToPath, URL as NodeURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { pngSize } from '../test/png';
import { readShareMeta } from '../test/shareMeta';

const path = (p: string) => fileURLToPath(new NodeURL(`../../${p}`, import.meta.url));
const manifest = JSON.parse(readFileSync(path('public/manifest.webmanifest'), 'utf8'));
const html = readFileSync(path('index.html'), 'utf8');

describe('el manifest web', () => {
  it('nombra la app como index.html, en español', () => {
    const meta = readShareMeta(html);
    expect(manifest.name).toBe('Políglota');
    expect(manifest.short_name).toBe('Políglota');
    expect(manifest.lang).toBe('es');
    expect(manifest.description).toBe(meta.named('description'));
  });

  it('se abre en su propia ventana y desde la carpeta en que esté publicada', () => {
    expect(manifest.display).toBe('standalone');
    // Relativas al manifest: la app funciona en cualquier carpeta.
    expect(manifest.start_url).toBe('./');
    expect(manifest.scope).toBe('./');
  });

  it('usa los colores de Atlas, los mismos de theme-color', () => {
    const light = /<meta name="theme-color" media="\(prefers-color-scheme: light\)" content="(#[0-9a-f]{6})"/.exec(html)?.[1];
    expect(light).toBeTruthy();
    expect(manifest.theme_color).toBe(light);
    expect(manifest.background_color).toBe(light);
  });

  it('trae los íconos que pide Chrome (192 y 512) y uno para recortar, cada uno de su medida', () => {
    const icons = manifest.icons as { src: string; sizes: string; type: string; purpose?: string }[];
    expect(icons.map((i) => `${i.sizes} ${i.purpose ?? 'any'}`)).toEqual(['192x192 any', '512x512 any', '512x512 maskable']);
    for (const icon of icons) {
      expect(icon.type).toBe('image/png');
      const [w, h] = pngSize(path(`public/${icon.src}`));
      expect(`${w}x${h}`).toBe(icon.sizes);
    }
  });

  it('está enlazado en index.html, con el ícono de iPhone y iPad', () => {
    expect(html).toContain('<link rel="manifest" href="/manifest.webmanifest" />');
    expect(html).toContain('<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />');
    expect(pngSize(path('public/icons/apple-touch-icon.png'))).toEqual([180, 180]);
  });
});
