// El diseño que solo se ve en un navegador: que una pantalla no se desborde a lo ancho.

import { expect, type Page } from '@playwright/test';

/**
 * Que la página no tenga scroll horizontal. Si lo tiene, el mensaje nombra los elementos que se salen por la derecha
 * y no están dentro de algo que se desplaza solo (un bloque de código puede ser más ancho: se desplaza adentro).
 */
export async function sinScrollHorizontal(page: Page, pantalla: string): Promise<void> {
  const { ancho, vista, culpables } = await page.evaluate(() => {
    const vista = document.documentElement.clientWidth;
    const desplazable = (el: Element | null): boolean => {
      for (let p = el?.parentElement; p && p !== document.body; p = p.parentElement) {
        if (/(auto|scroll|hidden|clip)/.test(getComputedStyle(p).overflowX)) return true;
      }
      return false;
    };
    const culpables = [...document.body.querySelectorAll('*')]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && r.right > vista + 0.5 && !desplazable(el);
      })
      .slice(0, 6)
      .map((el) => `<${el.tagName.toLowerCase()} class="${el.className}"> llega a ${Math.round(el.getBoundingClientRect().right)} px`);
    return { ancho: document.documentElement.scrollWidth, vista, culpables };
  });
  expect(ancho, `${pantalla}: la página mide ${ancho} px de ancho en una pantalla de ${vista} px. ${culpables.join('; ')}`).toBeLessThanOrEqual(vista);
}
