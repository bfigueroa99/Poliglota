// El diseño que solo se ve en un navegador: que una pantalla no se desborde a lo ancho y lo que axe encuentra con los
// estilos calculados, el contraste incluido (jsdom no calcula estilos: las pruebas de pantalla lo dejan fuera).

import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { expect, type Page } from '@playwright/test';

/**
 * Que la página no tenga scroll horizontal. Si lo tiene, el mensaje nombra los elementos que se salen por la derecha
 * y no están dentro de algo que se desplaza solo (un bloque de código puede ser más ancho: se desplaza adentro).
 */
export async function sinScrollHorizontal(page: Page, pantalla: string): Promise<void> {
  const { ancho, vista, culpables } = await page.evaluate(() => {
    const vista = document.documentElement.clientWidth;
    // Solo lo que se desplaza adentro (`auto`, `scroll`) se descarta: lo que está bajo `hidden` o `clip` no ensancha la
    // página, pero tampoco es lo que la ensancha, y sin descartarlo la lista se llenaba de lo que solo está recortado.
    const desplazable = (el: Element | null): boolean => {
      for (let p = el?.parentElement; p && p !== document.body; p = p.parentElement) {
        if (/(auto|scroll)/.test(getComputedStyle(p).overflowX)) return true;
      }
      return false;
    };
    // Lo fijo (la barra de abajo) crece con el documento cuando algo lo ensancha: no es culpable, es testigo.
    const fijo = (el: Element): boolean => {
      for (let p: Element | null = el; p; p = p.parentElement) if (getComputedStyle(p).position === 'fixed') return true;
      return false;
    };
    const culpables = [...document.body.querySelectorAll('*')]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && r.right > vista + 0.5 && !desplazable(el) && !fijo(el);
      })
      .slice(0, 6)
      .map((el) => {
        const texto = (el.textContent ?? '').trim().slice(0, 30);
        return `<${el.tagName.toLowerCase()} class="${el.getAttribute('class') ?? ''}">${texto ? ` «${texto}»` : ''} llega a ${Math.round(el.getBoundingClientRect().right)} px`;
      });
    return { ancho: document.documentElement.scrollWidth, vista, culpables };
  });
  expect(ancho, `${pantalla}: la página mide ${ancho} px de ancho en una pantalla de ${vista} px. ${culpables.join('; ')}`).toBeLessThanOrEqual(vista);
}

/** Los controles visibles de la pantalla que miden menos de `minimo` de ancho o de alto, con su tamaño. */
export async function chicos(page: Page, minimo: number): Promise<string[]> {
  return page.locator('main').evaluate((main, min) => {
    const controles = main.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, [tabindex="0"]');
    const fuera: string[] = [];
    for (const el of controles) {
      const caja = el.getBoundingClientRect();
      if (caja.width === 0 && caja.height === 0) continue; // oculto
      if (caja.width < min || caja.height < min) {
        const nombre = el.getAttribute('aria-label') || el.textContent?.trim() || el.getAttribute('type') || el.tagName;
        fuera.push(`${el.tagName.toLowerCase()} «${nombre}» ${Math.round(caja.width)}×${Math.round(caja.height)}`);
      }
    }
    return fuera;
  }, minimo);
}

/**
 * Los controles que otro control tapa en parte: tocarlos cerca del borde aprieta el de al lado. Con el centro de cada uno
 * en la pantalla, mira nueve puntos de su caja. Lo fijo (el pie, la barra) no cuenta: la página se desplaza por debajo.
 */
export async function pisados(page: Page): Promise<string[]> {
  return page.locator('main').evaluate((main) => {
    const CONTROL = 'button, a[href], input, select, textarea, summary';
    const nombre = (el: Element) => (el.getAttribute('aria-label') || el.textContent || el.tagName).trim().slice(0, 40);
    const arriba = window.scrollY;
    const fuera: string[] = [];
    for (const el of main.querySelectorAll<HTMLElement>(CONTROL)) {
      if (el.getBoundingClientRect().width === 0 || el.closest('.feedback')) continue;
      el.scrollIntoView({ block: 'center', behavior: 'instant' });
      const caja = el.getBoundingClientRect();
      const otro = [0.1, 0.5, 0.9]
        .flatMap((x) => [0.1, 0.5, 0.9].map((y) => document.elementFromPoint(caja.left + caja.width * x, caja.top + caja.height * y)))
        .map((encima) => encima?.closest(CONTROL))
        .find((encima) => encima && encima !== el && !encima.closest('.feedback, .topbar, .topnav') && !el.contains(encima) && !encima.contains(el));
      if (otro) fuera.push(`«${nombre(otro)}» tapa parte de «${nombre(el)}»`);
    }
    window.scrollTo({ top: arriba, behavior: 'instant' });
    return fuera;
  });
}

/** Los controles que, al recibir el foco, quedan debajo de una barra o de un pie fijos (WCAG 2.4.11). */
export async function tapadosConFoco(page: Page): Promise<string[]> {
  return page.locator('main').evaluate((main) => {
    const fuera: string[] = [];
    window.scrollTo({ top: 0, behavior: 'instant' });
    for (const el of main.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, summary, [tabindex="0"]')) {
      if (el.getBoundingClientRect().width === 0) continue;
      el.focus();
      if (document.activeElement !== el) continue; // deshabilitado
      const caja = el.getBoundingClientRect();
      const encima = document.elementFromPoint(caja.left + caja.width / 2, caja.top + caja.height / 2);
      const fijo = encima?.closest('.feedback, .topbar, .topnav');
      if (!encima || (fijo && !fijo.contains(el))) fuera.push((el.getAttribute('aria-label') || el.textContent || el.tagName).trim().slice(0, 40));
    }
    return fuera;
  });
}

/** axe-core, el de node_modules: nada se trae de afuera. */
const AXE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

/** Un texto cuyo contraste axe no pudo decidir: su selector y el motivo que da axe (`pseudoContent`, `bgGradient`…). */
export interface SinDecidir {
  target: string;
  motivo: string;
}

export interface RevisionAxe {
  /** Las faltas: `regla (ayuda): elementos`. */
  faltas: string[];
  /** Los textos cuyo contraste axe no pudo decidir (ver paginas/contraste.ts). */
  contrasteSinDecidir: SinDecidir[];
}

/**
 * Pasa axe por la página entera, con todas sus reglas de siempre (las mismas que `axeViolations` en las pruebas de
 * pantalla) más el contraste. Se inyecta evaluándolo, como lo haría la consola: la CSP de la app no deja cargar un
 * script en línea, y así no hay que apagarla para la prueba.
 */
export async function revisarConAxe(page: Page, { alto = false } = {}): Promise<RevisionAxe> {
  if (!(await page.evaluate(() => 'axe' in window))) await page.evaluate(AXE);
  return page.evaluate(async (alto) => {
    // La pantalla en reposo: las animaciones y transiciones que están corriendo (la entrada de cada pantalla, el
    // parpadeo del cursor) se llevan a su final. axe mide el color con su opacidad, y a mitad de un fundido un texto
    // se ve más claro de lo que queda. Todas terminan solas; si alguna no terminara, se deja como está.
    for (const a of document.getAnimations()) if (Number.isFinite(a.effect?.getComputedTiming().endTime)) a.finish();
    // Y lo que la página mide de sí misma, asentado: si un bloque no cabe, la app le da `tabindex` desde un
    // ResizeObserver o un efecto de React (ui/Code.tsx, el pie de Player.tsx), y eso llega en el cuadro siguiente al que
    // lo mostró. Sin esperar dos cuadros, axe veía a veces la región que se desplaza sin su parada al tabular
    // (scrollable-region-focusable en `pre > code` o en `#resultado`, arreglar.e2e.ts, 3 de 24 vueltas).
    await new Promise((listo) => requestAnimationFrame(() => requestAnimationFrame(listo)));
    type Nodo = { target: unknown[]; any: { data?: { messageKey?: string } | null }[] };
    type Resultado = { id: string; help: string; nodes: Nodo[] };
    const axe = (window as unknown as { axe: { run: (c: Document, o: object) => Promise<{ violations: Resultado[]; incomplete: Resultado[] }> } }).axe;
    const { violations, incomplete } = await axe.run(document, alto ? { rules: { 'color-contrast-enhanced': { enabled: true } } } : {});
    return {
      faltas: violations.map((v) => `${v.id} (${v.help}): ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
      contrasteSinDecidir: incomplete
        .filter((r) => r.id === 'color-contrast')
        .flatMap((r) => r.nodes.map((n) => ({ target: n.target.join(' '), motivo: n.any[0]?.data?.messageKey ?? '' }))),
    };
  }, alto);
}
