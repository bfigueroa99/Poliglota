// La imagen que muestra un enlace compartido (og:image y twitter:image de index.html): Peuco, el nombre y de qué se
// trata, en 1200 × 630, la medida que piden las tarjetas grandes de las redes. Se dibuja con el Chromium de Playwright
// y queda en public/og-peuco.png, que Vite copia tal cual a la raíz del build. No corre en el build ni en la puerta: si
// cambian el emblema, los colores de Atlas o el texto, se vuelve a correr y se commitea el PNG.
//
//   cd frontend && node scripts/og-image.mjs
//
// El emblema sale de src/ui/mascots/peuco-emblem.ts (el mismo trazado del ícono y de la app) y los colores, del modo
// claro de Atlas (src/themes/atlas.css); src/share-meta.test.ts comprueba la medida y que index.html apunte aquí.

import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

const here = (path) => fileURLToPath(new URL(path, import.meta.url));

const emblemSource = readFileSync(here('../src/ui/mascots/peuco-emblem.ts'), 'utf8');
const emblem = [...emblemSource.matchAll(/^\s*'(M[^']+)',$/gm)].map((m) => m[1]).join(' ');
if (!emblem) throw new Error('No encontré el trazado de Peuco en peuco-emblem.ts.');

const font = (pkg, file) => pathToFileURL(here(`../node_modules/@fontsource-variable/${pkg}/files/${file}`)).href;

// Atlas en claro: --bg #f5f5fc, --text #202043, --accent #5438cd, --accent-soft #ebe5ff.
const html = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><style>
@font-face { font-family: 'Bricolage Grotesque'; font-weight: 200 800;
  src: url('${font('bricolage-grotesque', 'bricolage-grotesque-latin-wght-normal.woff2')}') format('woff2'); }
@font-face { font-family: Inter; font-weight: 100 900;
  src: url('${font('inter', 'inter-latin-wght-normal.woff2')}') format('woff2'); }
html, body { margin: 0; }
body { width: 1200px; height: 630px; background: #f5f5fc; color: #202043; font-family: Inter, sans-serif;
  display: flex; align-items: center; gap: 56px; padding: 0 80px; box-sizing: border-box; }
.emblem { flex: none; width: 380px; height: 380px; border-radius: 48px; background: #ebe5ff;
  display: grid; place-items: center; }
.emblem svg { width: 320px; height: 320px; }
h1 { font-family: 'Bricolage Grotesque', sans-serif; font-weight: 750; font-size: 112px; letter-spacing: -2px;
  line-height: 1; margin: 0 0 24px; }
p { font-size: 38px; line-height: 1.3; margin: 0 0 28px; }
.free { display: inline-block; font-size: 28px; font-weight: 600; color: #fff; background: #5438cd;
  border-radius: 999px; padding: 10px 26px; }
</style></head><body>
<div class="emblem"><svg viewBox="5 5 110 110" aria-hidden="true">
  <path fill="#202043" fill-rule="evenodd" d="${emblem}"/></svg></div>
<div>
  <h1>Políglota</h1>
  <p>Aprende Vim, mecanografía, IA y lenguajes de programación jugando.</p>
  <span class="free">Gratis y en español</span>
</div>
</body></html>`;

const dir = mkdtempSync(join(tmpdir(), 'og-'));
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  // Desde un archivo y no con setContent: una página about:blank no puede cargar las fuentes de file://.
  writeFileSync(join(dir, 'og.html'), html);
  await page.goto(pathToFileURL(join(dir, 'og.html')).href, { waitUntil: 'load' });
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready;
    return document.fonts.check("750 112px 'Bricolage Grotesque'") && document.fonts.check('38px Inter');
  });
  if (!loaded) throw new Error('No cargaron las fuentes de la app.');
  await page.screenshot({ path: here('../public/og-peuco.png'), type: 'png' });
} finally {
  await browser.close();
  rmSync(dir, { recursive: true, force: true });
}
console.log('public/og-peuco.png listo (1200 × 630).');
