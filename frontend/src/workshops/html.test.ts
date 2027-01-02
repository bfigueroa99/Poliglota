// @vitest-environment jsdom
// Los talleres de HTML y CSS: el lector de la página y de su CSS (la cascada, los `@media`, la especificidad), que cada
// paso falle con su código de partida y pase con su solución, que cada prueba tenga un error típico que la haga fallar
// (y que las otras formas correctas pasen), y que un `<script>` o un `onerror` del jugador no corran. En jsdom, por su
// `DOMParser`; la e2e (estatico/talleres.e2e.ts) repite los errores típicos en Chromium.

import { describe, expect, it } from 'vitest';
import { HTML_MISTAKES, HTML_VARIANTS } from '../test/html-errores';
import { HTML_WORKSHOPS } from './content/html';
import { gradeStep } from './grade';
import { cascaded, mediaMatches, parseCss, previewDoc, runHtmlStep, specificity, type PageRun } from './html';
import { stepStart } from './index';

const run = (code: string) => runHtmlStep(code, new DOMParser());
const page = (code: string): PageRun => run(code).page!;

describe('el lector de CSS', () => {
  it('lee reglas con varios selectores, comentarios, !important y las que están dentro de un @media', () => {
    const problems: string[] = [];
    const rules = parseCss('/* menú */ nav, .menu { display: flex; gap: 1rem } @media (min-width: 600px) { main { display: grid !important; } } @font-face { font-family: x; }', problems);
    expect(problems).toEqual([]);
    expect(rules).toEqual([
      { selectors: ['nav', '.menu'], decls: [{ prop: 'display', value: 'flex', important: false }, { prop: 'gap', value: '1rem', important: false }], media: null },
      { selectors: ['main'], decls: [{ prop: 'display', value: 'grid', important: true }], media: '(min-width: 600px)' },
    ]);
  });

  it('dice lo que no entiende, con palabras para el jugador', () => {
    const problems: string[] = [];
    parseCss('nav { display flex; } main { color: red;', problems);
    expect(problems).toEqual(['En tu CSS, «display flex» no tiene la forma `propiedad: valor`.', 'En tu CSS falta cerrar una `{` con su `}`.']);
    const more: string[] = [];
    parseCss('p { color: red; } }', more);
    expect(more).toEqual(['En tu CSS sobra una `}`.']);
  });

  it('un @media vale según el ancho: min-width, max-width, rangos, rem y listas con coma', () => {
    expect(mediaMatches('(min-width: 600px)', 600)).toBe(true);
    expect(mediaMatches('(min-width: 600px)', 599)).toBe(false);
    expect(mediaMatches('screen and (max-width: 40rem)', 640)).toBe(true);
    expect(mediaMatches('(width >= 600px)', 390)).toBe(false);
    expect(mediaMatches('(width < 600px)', 390)).toBe(true);
    expect(mediaMatches('print, (min-width: 300px)', 390)).toBe(true);
    expect(mediaMatches('print', 1024)).toBe(false);
    // Lo que no entiende no vale: mejor no aplicar una regla que aplicarla de más.
    expect(mediaMatches('(orientation: landscape)', 1024)).toBe(false);
  });

  it('la especificidad: id, clases y atributos, etiquetas; :where no suma y :not suma su argumento', () => {
    expect(specificity('#total')).toEqual([1, 0, 0]);
    expect(specificity('nav a:hover')).toEqual([0, 1, 2]);
    expect(specificity('.menu > a[href]')).toEqual([0, 2, 1]);
    expect(specificity('*')).toEqual([0, 0, 0]);
    expect(specificity(':where(.a) p')).toEqual([0, 0, 1]);
    expect(specificity('p:not(.a)')).toEqual([0, 1, 1]);
    expect(specificity('p::before')).toEqual([0, 0, 2]);
  });

  it('la cascada: gana la más específica; a igualdad, la última; !important y style le ganan', () => {
    const p = page('<style>.menu { display: grid } nav { display: flex } nav { display: block } #m { color: red } nav { color: blue !important }</style><nav id="m" class="menu"></nav><p style="color: green"></p>');
    const nav = p.doc.querySelector('nav')!;
    expect(cascaded(p, nav, 'display')).toBe('grid');
    expect(cascaded(p, nav, 'color')).toBe('blue');
    expect(cascaded(p, p.doc.querySelector('p')!, 'color')).toBe('green');
    expect(cascaded(p, nav, 'gap')).toBeUndefined();
  });

  it('la cascada mira el @media del ancho que se pide', () => {
    const p = page('<style>main { display: block } @media (min-width: 600px) { main { display: grid } }</style><main></main>');
    const main = p.doc.querySelector('main')!;
    expect(cascaded(p, main, 'display', 390)).toBe('block');
    expect(cascaded(p, main, 'display', 600)).toBe('grid');
  });

  it('un selector que no se entiende no calza con nada, y no corta la lectura', () => {
    const p = page('<style>p:::x { color: red } p { color: blue }</style><p></p>');
    expect(cascaded(p, p.doc.querySelector('p')!, 'color')).toBe('blue');
  });
});

describe('la página del jugador no corre', () => {
  it('ni un <script> ni un onerror del jugador se ejecutan al leerla', async () => {
    const g = globalThis as { ranByPlayer?: number };
    const r = run('<img src="no-existe.png" onerror="globalThis.ranByPlayer = 1"><script>globalThis.ranByPlayer = 2</script><p onclick="globalThis.ranByPlayer = 3">hola</p>');
    r.page!.doc.querySelector('p')!.dispatchEvent(new Event('click'));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(g.ranByPlayer).toBeUndefined();
    expect(r.output.map((l) => l.text)).toContain('Aquí no corre JavaScript: los <script> y los atributos como onclick se quedan sin correr.');
  });

  it('la vista previa lleva su CSP justo después del doctype, sin cambiar el modo de la página', () => {
    expect(previewDoc('<!doctype html>\n<html>')).toBe(`<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:">\n<html>`);
    expect(previewDoc('<p>hola</p>')).toMatch(/^<meta http-equiv="Content-Security-Policy"[^>]*><p>hola<\/p>$/);
    const doc = new DOMParser().parseFromString(previewDoc('<!doctype html>\n<html lang="es"><head><title>x</title></head><body></body></html>'), 'text/html');
    expect(doc.compatMode).toBe('CSS1Compat');
    expect(doc.documentElement.lang).toBe('es');
    expect(doc.head.firstElementChild?.getAttribute('http-equiv')).toBe('Content-Security-Policy');
  });

  it('un <link> a otra hoja se dice en la consola', () => {
    expect(run('<link rel="stylesheet" href="estilos.css"><p>hola</p>').output.map((l) => l.text)).toContain(
      'Un <link> a otra hoja no se baja aquí: la página es un solo archivo, así que el CSS va en un <style>.',
    );
  });
});

for (const w of HTML_WORKSHOPS) {
  describe(w.title, () => {
    w.steps.forEach((step, i) => {
      it(`paso ${i + 1}: falla con su código de partida y pasa con su solución`, () => {
        const start = stepStart(w, i);
        expect(gradeStep(step, run(start), start).some((r) => !r.passed), 'el código de partida ya pasa todo: el paso no pide nada').toBe(true);
        const r = run(step.solution);
        expect(r.output.filter((l) => l.kind === 'err')).toEqual([]);
        expect(gradeStep(step, r, step.solution).filter((x) => !x.passed).map((x) => x.text)).toEqual([]);
      });

      it(`paso ${i + 1}: cada prueba tiene un error típico que la hace fallar`, () => {
        const mistakes = HTML_MISTAKES.filter((m) => m.workshop === w.id && m.step === i);
        expect(new Set(mistakes.map((m) => m.test))).toEqual(new Set(step.tests.map((_, j) => j)));
        for (const m of mistakes) {
          const code = m.code(step.solution);
          expect(gradeStep(step, run(code), code)[m.test].passed, `${m.what}: la prueba ${m.test + 1} tendría que fallar`).toBe(false);
        }
      });

      const variants = HTML_VARIANTS.filter((v) => v.workshop === w.id && v.step === i);
      if (variants.length > 0) {
        it(`paso ${i + 1}: las otras formas correctas pasan`, () => {
          for (const v of variants) {
            const code = v.code(step.solution);
            expect(gradeStep(step, run(code), code).filter((x) => !x.passed).map((x) => x.text), v.what).toEqual([]);
          }
        });
      }
    });
  });
}

it('los errores típicos y las variantes nombran talleres y pasos que existen', () => {
  for (const m of [...HTML_MISTAKES, ...HTML_VARIANTS]) {
    const w = HTML_WORKSHOPS.find((x) => x.id === m.workshop);
    expect(w?.steps[m.step], `${m.workshop} · ${m.step}`).toBeDefined();
  }
});
