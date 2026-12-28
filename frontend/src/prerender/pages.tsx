// Las páginas que un buscador puede leer sin correr la app (issue #168): una por pista, con su nombre, su lema, sus
// mundos y sus niveles, más la lista de todas, `robots.txt` y, si hay dominio, `sitemap.xml`. Las arma el build
// (plugin.ts) y se publican junto a la app. La navegación de la app no cambia: cada página lleva a su `#pista-<id>`.
//
// - Son archivos planos (`pistas/rust.html`), no carpetas: así sirven en cualquier servidor y desde cualquier carpeta,
//   sin reglas nuevas. Todos los enlaces son relativos.
// - Las direcciones completas (la canónica, el sitemap, la imagen al compartir) salen solo de POLIGLOTA_PUBLIC_ORIGIN
//   (src/publicOrigin.ts). Sin ella no se inventa un dominio: esas líneas no están y el sitemap no se escribe.
// - El contenido se dibuja con React, como en la app: nada de una pista entra como HTML.

import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { groupByArea } from '../content/areas';
import type { TrackSummary } from '../core/types';
import { Inline } from '../ui/Markdown';
import { plural } from '../ui/plural';
import { PAGE_STYLE } from './style';

export interface SiteOptions {
  /** El dominio público (`https://…`, sin barra final), o vacío. */
  origin: string;
  /** Los archivos de las letras de Atlas en el build, relativos a la raíz. Sin ellos, las del sistema. */
  fonts: { text?: string; display?: string };
}

const CONTENT_LICENSE = 'https://creativecommons.org/licenses/by-sa/4.0/';
const CODE = 'https://github.com/bfigueroa99/Poliglota';
const LIST_PAGE = 'pistas.html';
const trackPage = (id: string) => `pistas/${id}.html`;

/** Un bloque de datos dentro de `<script>`: sin `<`, el contenido no puede cerrar la etiqueta. */
const json = (data: unknown) => ({ __html: JSON.stringify(data).replace(/</g, '\\u003c') });

interface PageProps extends SiteOptions {
  /** La ruta de la página desde la raíz de la app. */
  file: string;
  title: string;
  description: string;
  data?: object;
  children: ReactNode;
}

function Page({ origin, fonts, file, title, description, data, children }: PageProps) {
  // Lo que lleva de esta página a la raíz de la app: `../` desde `pistas/`.
  const root = '../'.repeat(file.split('/').length - 1) || './';
  const url = origin && `${origin}/${file}`;
  const image = origin ? `${origin}/og-peuco.png` : `${root}og-peuco.png`;
  const face = (family: string, weight: string, src?: string) =>
    src ? `@font-face { font-family: ${family}; font-weight: ${weight}; font-display: swap; src: url('${root}${src}') format('woff2'); }\n` : '';
  const css = face('Inter', '100 900', fonts.text) + face("'Bricolage Grotesque'", '200 800', fonts.display) + PAGE_STYLE;
  return (
    <html lang="es">
      <head>
        <meta charSet="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>{title}</title>
        <meta name="description" content={description} />
        {url && <link rel="canonical" href={url} />}
        <meta property="og:title" content={title} />
        <meta property="og:site_name" content="Políglota" />
        <meta property="og:description" content={description} />
        <meta property="og:type" content="website" />
        <meta property="og:locale" content="es_CL" />
        {url && <meta property="og:url" content={url} />}
        <meta property="og:image" content={image} />
        <meta property="og:image:alt" content="Peuco, la mascota de Políglota, junto al nombre de la app y lo que enseña." />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="theme-color" media="(prefers-color-scheme: light)" content="#f5f5fc" />
        <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#111225" />
        <style dangerouslySetInnerHTML={{ __html: css }} />
        {data && <script type="application/ld+json" dangerouslySetInnerHTML={json(data)} />}
      </head>
      <body>
        <header>
          <a className="brand" href={root}>Políglota</a>
          {file !== LIST_PAGE && <a href={`${root}${LIST_PAGE}`}>Todas las pistas</a>}
        </header>
        <main>{children}</main>
        <footer>
          <p>
            Contenido bajo <a href={CONTENT_LICENSE}>Creative Commons BY-SA 4.0</a>. Código abierto en <a href={CODE}>GitHub</a>.
          </p>
        </footer>
      </body>
    </html>
  );
}

const countLevels = (t: TrackSummary) => t.worlds.reduce((n, w) => n + w.levels.length, 0);
const countExercises = (t: TrackSummary) => t.worlds.reduce((n, w) => n + w.levels.reduce((m, l) => m + l.exerciseCount, 0), 0);

function TrackPage({ track, tracks, options }: { track: TrackSummary; tracks: readonly TrackSummary[]; options: SiteOptions }) {
  const file = trackPage(track.id);
  const { origin } = options;
  const description = `${track.tagline} ${countLevels(track)} niveles para aprender jugando, gratis y en español.`;
  const data = {
    '@context': 'https://schema.org',
    '@type': 'Course',
    name: track.name,
    description,
    inLanguage: 'es',
    isAccessibleForFree: true,
    license: CONTENT_LICENSE,
    ...(origin ? { url: `${origin}/${file}` } : {}),
    provider: { '@type': 'Organization', name: 'Políglota', ...(origin ? { url: `${origin}/` } : {}) },
  };
  const group = groupByArea(tracks).find((g) => g.tracks.includes(track));
  return (
    <Page {...options} file={file} title={`Aprende ${track.name} jugando y gratis · Políglota`} description={description} data={data}>
      <h1>Aprende {track.name} jugando</h1>
      <p className="lead">{track.tagline}</p>
      <p className="muted">
        {plural(track.worlds.length, 'mundo')}, {plural(countLevels(track), 'nivel', 'niveles')} y {plural(countExercises(track), 'ejercicio')}. Gratis, en
        español y sin anuncios; no hace falta crear una cuenta.
      </p>
      <a className="start" href={`../#pista-${track.id}`}>Empezar {track.name}</a>
      {track.worlds.map((w, i) => (
        <section className="card" key={w.id}>
          <h2>{`Mundo ${i + 1}: ${w.title}`}</h2>
          <p><Inline text={w.description} /></p>
          <ol>
            {w.levels.map((l) => (
              <li key={l.id}>
                {l.title}
                {l.boss && <span className="boss">repasa el mundo</span>}
              </li>
            ))}
          </ol>
        </section>
      ))}
      <nav aria-labelledby="mas">
        <h2 id="mas">Más pistas</h2>
        <ul className="inline">
          {(group?.tracks ?? tracks).filter((t) => t !== track).map((t) => (
            <li key={t.id}><a href={`${t.id}.html`}>{t.name}</a></li>
          ))}
        </ul>
      </nav>
    </Page>
  );
}

function ListPage({ tracks, options }: { tracks: readonly TrackSummary[]; options: SiteOptions }) {
  const levels = tracks.reduce((n, t) => n + countLevels(t), 0);
  return (
    <Page
      {...options}
      file={LIST_PAGE}
      title="Todas las pistas: Vim, lenguajes y computación · Políglota"
      description={`${tracks.length} pistas y ${levels} niveles para aprender Vim, mecanografía, IA, lenguajes y ciencias de la computación jugando, gratis y en español.`}
    >
      <h1>Todas las pistas</h1>
      <p className="lead">
        {tracks.length} pistas y {levels} niveles para aprender jugando, gratis y en español.
      </p>
      {groupByArea(tracks).map((g) => (
        <section className="card" key={g.area}>
          <h2>{g.title}</h2>
          <ul className="list">
            {g.tracks.map((t) => (
              <li key={t.id}>
                <a href={trackPage(t.id)}>{t.name}</a>
                <br />
                {t.tagline}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Page>
  );
}

const html = (page: ReactNode) => `<!doctype html>\n${renderToStaticMarkup(page)}\n`;

function sitemap(origin: string, files: readonly string[]): string {
  // Sin `lastmod`: el build no sabe cuándo cambió cada pista, y una fecha inventada hace que el buscador las ignore todas.
  const urls = files.map((file) => `  <url><loc>${origin}/${file}</loc></url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

/** Los archivos que se publican junto a la app: su ruta desde la raíz y su contenido. */
export function sitePages(tracks: readonly TrackSummary[], options: SiteOptions): Record<string, string> {
  const { origin } = options;
  const out: Record<string, string> = { [LIST_PAGE]: html(<ListPage tracks={tracks} options={options} />) };
  for (const track of tracks) out[trackPage(track.id)] = html(<TrackPage track={track} tracks={tracks} options={options} />);
  // La API y el admin no son páginas para un buscador (y sin la API, la app se dibuja igual).
  out['robots.txt'] = `User-agent: *\nDisallow: /api/\nDisallow: /admin/\n${origin ? `\nSitemap: ${origin}/sitemap.xml\n` : ''}`;
  if (origin) out['sitemap.xml'] = sitemap(origin, ['', LIST_PAGE, ...tracks.map((t) => trackPage(t.id))]);
  return out;
}
