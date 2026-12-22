// Lee de un index.html los metadatos para compartir y buscar: las etiquetas <meta> y el bloque JSON-LD. Lo usan
// share-meta.test.ts (sobre el index.html del repo) y la e2e estatico/metadatos.e2e.ts (sobre el construido). Con
// expresiones regulares y no con un DOM: así sirve igual en Node y en Playwright, y el archivo es nuestro.

export interface ShareMeta {
  /** El `content` de `<meta property="…">` (Open Graph). */
  og(property: string): string | undefined;
  /** El `content` de `<meta name="…">` (description, twitter:*). */
  named(name: string): string | undefined;
  /** El bloque `<script type="application/ld+json">`, ya leído. */
  jsonLd: unknown;
}

const decode = (s: string) =>
  s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

export function readShareMeta(html: string): ShareMeta {
  const props = new Map<string, string>();
  const names = new Map<string, string>();
  for (const [tag] of html.matchAll(/<meta\b[^>]*>/g)) {
    const attr = (a: string) => new RegExp(`\\b${a}="([^"]*)"`).exec(tag)?.[1];
    const content = attr('content');
    if (content === undefined) continue;
    const property = attr('property');
    const name = attr('name');
    // Una etiqueta repetida es un error: las redes toman la primera o la última, según cuál.
    if (property) {
      if (props.has(property)) throw new Error(`<meta property="${property}"> está dos veces`);
      props.set(property, decode(content));
    }
    if (name && name !== 'theme-color') {
      if (names.has(name)) throw new Error(`<meta name="${name}"> está dos veces`);
      names.set(name, decode(content));
    }
  }
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  if (blocks.length > 1) throw new Error('hay más de un bloque JSON-LD');
  return {
    og: (p) => props.get(p),
    named: (n) => names.get(n),
    jsonLd: blocks[0] ? JSON.parse(blocks[0][1]) : undefined,
  };
}
