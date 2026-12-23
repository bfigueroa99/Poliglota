// @vitest-environment jsdom
// Las páginas estáticas por pista (issue #168): las que un buscador puede leer sin correr la app. Se prueba lo que arma
// el build, sobre las pistas de verdad; la e2e `estatico/paginas.e2e.ts` las abre en Chromium con JavaScript apagado.

import { readFileSync } from 'node:fs';
import { fileURLToPath, URL as NodeURL } from 'node:url';
import axe from 'axe-core';
import { describe, expect, it } from 'vitest';
import { BUNDLED_TRACKS } from '../content';
import { parseRoute } from '../state';
import { readShareMeta } from '../test/shareMeta';
import { sitePages } from './pages';

const ORIGIN = 'https://poliglota.example';
const FONTS = { text: 'assets/inter-A1.woff2', display: 'assets/bricolage-B2.woff2' };
const ORDER: string[] = JSON.parse(readFileSync(fileURLToPath(new NodeURL('../../../backend/content/seeds/order.json', import.meta.url)), 'utf8'));

const published = sitePages(BUNDLED_TRACKS, { origin: ORIGIN, fonts: FONTS });
const local = sitePages(BUNDLED_TRACKS, { origin: '', fonts: FONTS });
const dom = (html: string) => new DOMParser().parseFromString(html, 'text/html');
const rust = BUNDLED_TRACKS.find((t) => t.id === 'rust')!;

describe('las páginas del build', () => {
  it('son una por pista de order.json, más la lista de todas', () => {
    expect(ORDER.length).toBeGreaterThan(30);
    const pages = Object.keys(published).filter((f) => f.endsWith('.html'));
    expect(pages.sort()).toEqual(['pistas.html', ...ORDER.map((id) => `pistas/${id}.html`)].sort());
  });

  it('cada una trae el nombre, el lema, todos sus mundos y sus niveles, y lleva a la pista en la app', () => {
    for (const track of BUNDLED_TRACKS) {
      const doc = dom(published[`pistas/${track.id}.html`]);
      expect(doc.documentElement.lang).toBe('es');
      expect(doc.querySelectorAll('h1')).toHaveLength(1);
      expect(doc.querySelector('h1')?.textContent).toBe(`Aprende ${track.name} jugando`);
      const text = doc.querySelector('main')!.textContent!;
      expect(text).toContain(track.tagline);
      expect([...doc.querySelectorAll('main h2')].map((h) => h.textContent)).toEqual([...track.worlds.map((w, i) => `Mundo ${i + 1}: ${w.title}`), 'Más pistas']);
      const levels = [...doc.querySelectorAll('main ol li')].map((li) => li.firstChild!.textContent);
      expect(levels, track.id).toEqual(track.worlds.flatMap((w) => w.levels.map((l) => l.title)));
      // El enlace a la app: relativo (sirve en cualquier carpeta) y con el hash de siempre.
      const href = doc.querySelector('main a.start')!.getAttribute('href')!;
      expect(href).toBe(`../#pista-${track.id}`);
      expect(parseRoute(href.slice(3))).toEqual({ name: 'track', trackId: track.id });
    }
  });

  it('el código de una descripción se lee como código, y nada del contenido entra como HTML', () => {
    const doc = dom(published['pistas/rust.html']);
    expect([...doc.querySelectorAll('main code')].map((c) => c.textContent)).toContain('println!');
    const nasty = { ...rust, id: 'mala', name: '<img src=x onerror=alert(1)>', tagline: '</script><script>alert(1)</script>' };
    const html = sitePages([nasty], { origin: ORIGIN, fonts: FONTS })['pistas/mala.html'];
    expect(html).not.toContain('<img');
    expect(html.match(/<script/g)).toHaveLength(1);
    expect(dom(html).querySelector('h1')?.textContent).toContain('<img src=x');
    expect((readShareMeta(html).jsonLd as { description: string }).description).toContain('</script>');
  });

  it('ninguna corre un programa: solo el bloque de datos para el buscador', () => {
    for (const [file, html] of Object.entries(published)) {
      if (!file.endsWith('.html')) continue;
      expect([...dom(html).querySelectorAll('script')].map((s) => s.type), file).toEqual(file === 'pistas.html' ? [] : ['application/ld+json']);
    }
  });

  it('todo enlace entre páginas lleva a una que existe', () => {
    for (const [file, html] of Object.entries(local)) {
      if (!file.endsWith('.html')) continue;
      for (const a of dom(html).querySelectorAll('a[href]')) {
        const target = new URL(a.getAttribute('href')!, `https://x.example/app/${file}`);
        if (target.origin !== 'https://x.example') continue;
        const path = target.pathname.replace('/app/', '');
        expect(path === '' || path in local, `${file} → ${a.getAttribute('href')}`).toBe(true);
      }
    }
  });

  it('pasan axe', async () => {
    for (const file of ['pistas.html', 'pistas/rust.html']) {
      document.documentElement.innerHTML = dom(published[file]).documentElement.innerHTML;
      document.documentElement.lang = 'es';
      const { violations } = await axe.run(document, { rules: { 'color-contrast': { enabled: false } } });
      expect(violations.map((v) => v.id), file).toEqual([]);
    }
  });
});

describe('lo que lee el buscador', () => {
  it('título y descripción propios de cada pista, de un largo que cabe en el resultado', () => {
    const titles = new Set<string>();
    const descriptions = new Set<string>();
    for (const { id } of BUNDLED_TRACKS) {
      const html = published[`pistas/${id}.html`];
      const title = dom(html).title;
      const description = readShareMeta(html).named('description')!;
      expect(title.length, title).toBeLessThanOrEqual(70);
      expect(description.length, description).toBeLessThanOrEqual(170);
      expect(description.length, description).toBeGreaterThan(70);
      titles.add(title);
      descriptions.add(description);
    }
    expect(titles.size).toBe(BUNDLED_TRACKS.length);
    expect(descriptions.size).toBe(BUNDLED_TRACKS.length);
  });

  it('con dominio: dirección canónica, la imagen completa y el curso en JSON-LD', () => {
    const html = published['pistas/rust.html'];
    const meta = readShareMeta(html);
    const url = `${ORIGIN}/pistas/rust.html`;
    expect(dom(html).querySelector('link[rel=canonical]')?.getAttribute('href')).toBe(url);
    expect(meta.og('og:url')).toBe(url);
    expect(meta.og('og:image')).toBe(`${ORIGIN}/og-peuco.png`);
    expect(meta.jsonLd).toMatchObject({
      '@context': 'https://schema.org', '@type': 'Course', name: 'Rust', url, inLanguage: 'es', isAccessibleForFree: true,
      license: 'https://creativecommons.org/licenses/by-sa/4.0/', provider: { '@type': 'Organization', name: 'Políglota', url: `${ORIGIN}/` },
    });
  });

  it('con dominio, el sitemap nombra la portada, la lista y cada pista, y robots.txt lo anuncia', () => {
    const doc = new DOMParser().parseFromString(published['sitemap.xml'], 'application/xml');
    expect(doc.querySelector('parsererror')).toBeNull();
    expect([...doc.querySelectorAll('url > loc')].map((l) => l.textContent)).toEqual([`${ORIGIN}/`, `${ORIGIN}/pistas.html`, ...ORDER.map((id) => `${ORIGIN}/pistas/${id}.html`)]);
    expect(published['robots.txt']).toContain(`Sitemap: ${ORIGIN}/sitemap.xml`);
  });

  it('sin dominio no se inventa ninguno: ni sitemap, ni canónica, ni direcciones completas propias', () => {
    expect(local['sitemap.xml']).toBeUndefined();
    expect(local['robots.txt']).not.toMatch(/Sitemap/i);
    expect(Object.keys(local)).toHaveLength(ORDER.length + 2);
    for (const [file, html] of Object.entries(local)) {
      const others = [...html.matchAll(/https?:\/\/[^\s"'<)]+/g)].map((m) => new URL(m[0]).host);
      expect(others.filter((h) => !['schema.org', 'creativecommons.org', 'github.com'].includes(h)), file).toEqual([]);
      expect(html, file).not.toMatch(/rel="canonical"|og:url|example/);
    }
    expect(readShareMeta(local['pistas/rust.html']).og('og:image')).toBe('../og-peuco.png');
  });

  it('robots.txt deja pasar a todos, menos a lo que es del servidor', () => {
    for (const site of [published, local]) {
      expect(site['robots.txt']).toMatch(/^User-agent: \*\nDisallow: \/api\/\nDisallow: \/admin\/\n/);
      expect(site['robots.txt']).not.toMatch(/^Disallow: \/$/m);
    }
  });
});

it('los colores son los de Atlas, en claro y en oscuro', () => {
  const atlas = readFileSync(fileURLToPath(new NodeURL('../themes/atlas.css', import.meta.url)), 'utf8');
  const [darkLayer, lightLayer] = atlas.split('@media (prefers-color-scheme: light)');
  const token = (layer: string, name: string) => new RegExp(`--${name}: (#[0-9a-f]{6});`).exec(layer)?.[1];
  const style = dom(local['pistas/rust.html']).querySelector('style')!.textContent!;
  const [light, dark] = style.split('@media (prefers-color-scheme: dark)');
  for (const name of ['bg', 'surface', 'border', 'text', 'muted', 'accent-fill', 'accent-ink', 'accent-text', 'accent-soft']) {
    expect(token(light, name), `${name} en claro`).toBe(token(lightLayer, name));
    expect(token(dark, name), `${name} en oscuro`).toBe(token(darkLayer, name));
  }
});
