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
  it('lee reglas con varios selectores, comentarios, !important y las que están dentro de un @media, con los atajos abiertos', () => {
    const problems: string[] = [];
    const rules = parseCss('/* menú */ nav, .menu { display: flex; gap: 1rem } @media (min-width: 600px) { main { display: grid !important; } } @font-face { font-family: x; }', problems);
    expect(problems).toEqual([]);
    const d = (prop: string, value: string, important = false) => ({ prop, value, important });
    expect(rules).toEqual([
      { selectors: ['nav', '.menu'], decls: [d('display', 'flex'), d('row-gap', '1rem'), d('column-gap', '1rem')], media: null },
      { selectors: ['main'], decls: [d('display', 'grid', true)], media: '(min-width: 600px)' },
    ]);
  });

  it('los atajos: padding por lados y lógico, border, border-style, font y display en dos palabras', () => {
    const decls = (css: string) => parseCss(`p { ${css} }`)[0].decls.map((x) => `${x.prop}=${x.value}`);
    expect(decls('padding: 1px 2px')).toEqual(['padding-top=1px', 'padding-right=2px', 'padding-bottom=1px', 'padding-left=2px']);
    expect(decls('padding-block: 3px; padding-inline-start: 4px')).toEqual(['padding-top=3px', 'padding-bottom=3px', 'padding-left=4px']);
    expect(decls('border: solid 2px red')).toEqual(['top', 'right', 'bottom', 'left'].flatMap((s) => [`border-${s}-width=2px`, `border-${s}-style=solid`, `border-${s}-color=red`]));
    expect(decls('border-top: 1px')).toEqual(['border-top-width=1px', 'border-top-style=none', 'border-top-color=currentcolor']);
    expect(decls('border-style: none dashed')).toEqual(['border-top-style=none', 'border-right-style=dashed', 'border-bottom-style=none', 'border-left-style=dashed']);
    expect(decls('font: bold 1.25rem/1.5 system-ui, sans-serif')).toEqual(['font-size=1.25rem']);
    expect(decls('display: inline flex')).toEqual(['display=inline-flex']);
  });

  it('un valor que no vale se ignora, como en el navegador: no le gana al anterior', () => {
    const problems: string[] = [];
    const p = page('<style>main { display: grid; display: gird; box-sizing: border-bx; padding: 1rem 2rem 3rem 4rem 5rem; }</style><main></main>');
    const main = p.doc.querySelector('main')!;
    expect(cascaded(p, main, 'display')).toBe('grid');
    expect(cascaded(p, main, 'box-sizing')).toBeUndefined();
    expect(cascaded(p, main, 'padding-top')).toBeUndefined();
    parseCss('main { display: gird }', problems);
    expect(problems).toEqual(['En tu CSS, `display: gird` no es un valor que el navegador entienda: la ignora, y aquí tampoco cuenta.']);
  });

  it('un selector roto deja sin efecto la regla entera, y lo dice', () => {
    const r = run('<style>p, p:::x { color: red } p { margin: 0 }</style><p></p>');
    expect(r.page!.rules.map((x) => x.selectors)).toEqual([['p']]);
    expect(r.output.map((l) => l.text)).toContain('En tu CSS, el selector «p:::x» no se entiende, y el navegador ignora la regla entera.');
  });

  it('el CSS anidado y @supports no se leen, y lo dicen; las declaraciones de antes del bloque anidado siguen contando', () => {
    const problems: string[] = [];
    const rules = parseCss('nav { display: flex; a { color: red } gap: 1rem } @supports (display: grid) { main { display: grid } }', problems);
    expect(rules).toEqual([{ selectors: ['nav'], decls: [{ prop: 'display', value: 'flex', important: false }, { prop: 'row-gap', value: '1rem', important: false }, { prop: 'column-gap', value: '1rem', important: false }], media: null }]);
    expect(problems).toEqual(['En tu CSS hay una regla dentro de otra: aquí no se lee. Escríbela aparte, con su selector completo.', 'En tu CSS, `@supports` no se lee aquí: las reglas de adentro no cuentan.']);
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
    expect(mediaMatches('not print', 390)).toBe(true);
    expect(mediaMatches('not screen and (min-width: 600px)', 390)).toBe(true);
    expect(mediaMatches('not screen and (min-width: 600px)', 700)).toBe(false);
    expect(mediaMatches('(600px <= width)', 600)).toBe(true);
    expect(mediaMatches('(600px <= width)', 599)).toBe(false);
    expect(mediaMatches('(400px <= width < 800px)', 600)).toBe(true);
    expect(mediaMatches('(400px <= width < 800px)', 800)).toBe(false);
    expect(mediaMatches('(400px <= width < 800px)', 390)).toBe(false);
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

  it('la vista previa lleva su CSP primera en <head>, conserva el doctype y deja los enlaces sin navegar', () => {
    const out = previewDoc('<!doctype html>\n<html lang="es"><head><base href="/x/"><meta http-equiv="refresh" content="0; url=/"><title>x</title></head><body><a href="#ruta">Ruta</a><a href="/otra">Otra</a></body></html>');
    expect(out).toMatch(/^<!doctype html><html lang="es"><head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:"><style>/);
    const doc = new DOMParser().parseFromString(out, 'text/html');
    expect(doc.compatMode).toBe('CSS1Compat');
    expect(doc.querySelectorAll('[href], base, meta[http-equiv="refresh"]')).toHaveLength(0);
    expect([...doc.querySelectorAll('a')].map((a) => a.getAttribute('data-href'))).toEqual(['#ruta', '/otra']);
    // Sin doctype, tampoco se lo pone: la página se ve como la escribió el jugador.
    expect(previewDoc('<p>hola</p>')).toMatch(/^<html><head><meta http-equiv="Content-Security-Policy"/);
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
