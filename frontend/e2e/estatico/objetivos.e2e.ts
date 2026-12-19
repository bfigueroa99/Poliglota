// El tamaño de lo que se toca en el Perfil (WCAG 2.5.8, issue #108 PG-4): cada botón, enlace, casilla y lista mide al
// menos 24×24 px en escritorio, y los botones del calendario de la racha llegan a 44×44 px con el dedo. El estudio de
// UX midió 23×40 en ‹ y › y 22×22 en la casilla de «Sonidos». jsdom no calcula diseño: esto solo se ve en un navegador.

import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures/prueba';
import { Perfil } from '../paginas/Perfil';

/** Los controles visibles de la pantalla que miden menos de `minimo` de ancho o de alto, con su tamaño. */
async function chicos(page: Page, minimo: number): Promise<string[]> {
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

test.describe('en escritorio', () => {
  test('cada control del Perfil mide al menos 24×24 px', async ({ page }) => {
    const perfil = new Perfil(page);
    await perfil.abrir();
    await expect(page.getByRole('button', { name: 'Mes anterior' })).toBeVisible();
    expect(await chicos(page, 24)).toEqual([]);
  });
});

test.describe('con el dedo', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('los botones del calendario de la racha miden 44×44 px', async ({ page }) => {
    const perfil = new Perfil(page);
    await perfil.abrir();
    for (const nombre of ['Mes anterior', 'Mes siguiente']) {
      const caja = (await page.getByRole('button', { name: nombre }).boundingBox())!;
      expect(caja.width, nombre).toBeGreaterThanOrEqual(44);
      expect(caja.height, nombre).toBeGreaterThanOrEqual(44);
    }
    expect(await chicos(page, 24)).toEqual([]);
  });
});
