// Los íconos de la app instalada (public/manifest.webmanifest y el apple-touch-icon de index.html): Peuco sobre el
// violeta suave de Atlas, como en la imagen de los enlaces compartidos. Se dibujan con el Chromium de Playwright y
// quedan en public/icons/, que Vite copia tal cual. No corre en el build ni en la puerta: si cambian el emblema o los
// colores de Atlas, se vuelve a correr y se commitean los PNG.
//
//   cd frontend && node scripts/pwa-icons.mjs
//
// El de recortar (maskable) llena el cuadro y deja a Peuco dentro del círculo del 80 % que ningún sistema corta. El de
// iPhone también va sin transparencia: iOS pinta de negro lo transparente y redondea las esquinas él mismo.
// src/pwa/manifest.test.ts comprueba las medidas.

import { mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const here = (path) => fileURLToPath(new URL(path, import.meta.url));

const emblemSource = readFileSync(here('../src/ui/mascots/peuco-emblem.ts'), 'utf8');
const emblem = [...emblemSource.matchAll(/^\s*'(M[^']+)',$/gm)].map((m) => m[1]).join(' ');
if (!emblem) throw new Error('No encontré el trazado de Peuco en peuco-emblem.ts.');

const ICONS = [
  { file: 'peuco-192.png', size: 192, peuco: 0.8, radius: 0.2 },
  { file: 'peuco-512.png', size: 512, peuco: 0.8, radius: 0.2 },
  { file: 'peuco-maskable-512.png', size: 512, peuco: 0.56, radius: 0 },
  { file: 'apple-touch-icon.png', size: 180, peuco: 0.76, radius: 0 },
];

mkdirSync(here('../public/icons'), { recursive: true });
const browser = await chromium.launch();
try {
  for (const { file, size, peuco, radius } of ICONS) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    // Atlas en claro: --accent-soft #ebe5ff y --text #202043.
    await page.setContent(`<!doctype html><style>
      html, body { margin: 0; background: transparent; }
      div { width: ${size}px; height: ${size}px; border-radius: ${size * radius}px; background: #ebe5ff; display: grid; place-items: center; }
      svg { width: ${size * peuco}px; height: ${size * peuco}px; }
    </style><div><svg viewBox="5 5 110 110"><path fill="#202043" fill-rule="evenodd" d="${emblem}"/></svg></div>`);
    await page.screenshot({ path: here(`../public/icons/${file}`), type: 'png', omitBackground: true });
    await page.close();
    console.log(`public/icons/${file} listo (${size} × ${size}).`);
  }
} finally {
  await browser.close();
}
