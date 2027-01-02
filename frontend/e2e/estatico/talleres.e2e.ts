// Los talleres en el build de producción, con las cabeceras de nginx: cada paso corre en el worker de verdad, en
// JavaScript y en Python (Pyodide servido por la misma app); un bucle sin fin se corta sin colgar la página, y la
// pantalla de un taller no se desborda en un teléfono. Python tarda unos segundos la primera vez: carga ~13 MB.

import { HTML_MISTAKES, HTML_VARIANTS } from '../../src/test/html-errores';
import { REACT_MISTAKES, REACT_VARIANTS } from '../../src/test/react-errores';
import { findWorkshop } from '../../src/workshops/index';
import { expect, test } from '../fixtures/prueba';
import { chicos, revisarConAxe, sinScrollHorizontal } from '../paginas/diseno';

// Con los niveles del camino que abren los puzzles y los talleres ya pasados.
test.use({ caminoAndado: true });

const BITACORA = findWorkshop('bitacora-de-a-bordo')!;
const MANIFIESTO = findWorkshop('manifiesto-de-carga')!;
const BODEGA = findWorkshop('la-bodega-en-tablas')!;
const TURNOS = findWorkshop('turnos-de-guardia')!;
const SENSORES = findWorkshop('lecturas-de-sensores')!;

const editor = (page: import('@playwright/test').Page) => page.getByRole('textbox', { name: /^Tu código/ });

test('un paso de JavaScript: con un error dice qué falta; corregido, pasa y Enter sigue al siguiente', async ({ page }) => {
  await page.goto('/#taller-bitacora-de-a-bordo');
  await expect(page.getByRole('heading', { level: 1, name: 'Bitácora de a bordo' })).toBeVisible();
  await editor(page).fill(`${BITACORA.start}console.log("hola");`);
  await editor(page).press('Control+Enter');
  await expect(page.getByText('No pasa:', { exact: false })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Consola' })).toContainText('hola');

  await editor(page).fill(BITACORA.steps[0].solution);
  await page.getByRole('button', { name: 'Comprobar' }).click();
  const seguir = page.getByRole('button', { name: 'Seguir al paso 2' });
  await expect(seguir).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(editor(page)).toHaveValue(BITACORA.steps[0].solution);
  await expect(page.getByText('Paso 2', { exact: true })).toBeVisible();
});

test('un paso de TypeScript: el compilador de verdad, en el worker, dice el error de tipos en español; corregido, pasa', async ({ page }) => {
  test.setTimeout(60_000);
  const bajados: string[] = [];
  page.context().on('request', (r) => /type-checker-/.test(r.url()) && bajados.push(r.url()));
  await page.goto('/#taller-manifiesto-de-carga');
  await expect(page.getByRole('heading', { level: 1, name: 'Manifiesto de carga' })).toBeVisible();
  await editor(page).fill(MANIFIESTO.steps[0].solution.replace('= 40', '= "40"'));
  // Pesa 1 MB: no se baja hasta que hace falta.
  expect(bajados).toEqual([]);
  await editor(page).press('Control+Enter');
  await expect(page.getByRole('region', { name: 'Consola' })).toContainText("Línea 3: error de tipos: El tipo 'string' no se puede asignar al tipo 'number'.", { timeout: 30_000 });
  await editor(page).fill(MANIFIESTO.steps[0].solution);
  await editor(page).press('Control+Enter');
  await expect(page.getByRole('button', { name: 'Seguir al paso 2' })).toBeFocused();
});

test('un paso de SQL corre en SQLite de verdad: el error dice su línea; una consulta sin fin se detiene y lo siguiente corre igual', async ({ page }) => {
  await page.goto('/#taller-la-bodega-en-tablas');
  await expect(page.getByRole('heading', { level: 1, name: 'La bodega en tablas' })).toBeVisible();
  const consola = page.getByRole('region', { name: 'Consola' });
  await editor(page).fill('CREATE TABLE cargas (\n  id INTEGER PRIMARY KEY,\n);');
  await editor(page).press('Control+Enter');
  await expect(consola).toContainText('Línea 1: SQL no entiende lo que hay cerca de «)».');
  await editor(page).fill('WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n) SELECT COUNT(*) FROM n;');
  await page.getByRole('button', { name: 'Comprobar' }).click();
  await page.getByRole('button', { name: 'Detener' }).click();
  await expect(consola).toContainText('Detuviste tu programa.');
  await editor(page).fill(BODEGA.steps[0].solution);
  await editor(page).press('Control+Enter');
  await expect(page.getByRole('button', { name: 'Seguir al paso 2' })).toBeFocused();
  await expect(consola).toContainText('Listo: 1 sentencia, sin filas que mostrar.');
});

test('un lab de Python corre en el worker con Pyodide y se termina', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/#taller-turnos-de-guardia');
  await expect(page.getByRole('heading', { level: 1, name: 'Turnos de guardia' })).toBeVisible();
  // Con un `;` que sobra: el lab se termina igual y queda la nota de estilo, sin la de `print` (imprimir es lo pedido).
  await editor(page).fill(`${TURNOS.steps[0].solution}listo = True;\n`);
  await page.getByRole('button', { name: 'Comprobar' }).click();
  await expect(page.getByRole('region', { name: '¡Lab terminado: Turnos de guardia!' })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole('region', { name: 'Consola' })).toContainText('Guardias listas');
  const comentarios = page.getByRole('region', { name: 'Para escribirlo mejor' }).getByRole('listitem');
  await expect(comentarios).toHaveText(['Nota En Python no hace falta el ; al final de la línea.']);
});

test('un taller de Python hasta su paso con `raise`: el ValueError de la prueba no corta la página y dice qué falta', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/#taller-lecturas-de-sensores');
  await expect(page.getByRole('heading', { level: 1, name: 'Lecturas de sensores' })).toBeVisible();
  for (let i = 0; i < 4; i++) {
    await editor(page).fill(SENSORES.steps[i].solution);
    await page.getByRole('button', { name: 'Comprobar' }).click();
    const seguir = page.getByRole('button', { name: `Seguir al paso ${i + 2}` });
    await expect(seguir).toBeVisible({ timeout: 60_000 });
    await seguir.click();
  }
  // El paso 5 empieza con el código del 4: su `parse_reading` lanza el ValueError de Python, no el propio.
  await expect(editor(page)).toHaveValue(SENSORES.steps[3].solution);
  await page.getByRole('button', { name: 'Comprobar' }).click();
  await expect(page.getByText('No pasa:', { exact: false })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText('if "=" not in line:', { exact: false })).toBeVisible();
  await editor(page).fill(SENSORES.steps[4].solution);
  await page.getByRole('button', { name: 'Comprobar' }).click();
  await expect(page.getByRole('button', { name: 'Seguir al paso 6' })).toBeVisible({ timeout: 60_000 });
});

test('un bucle sin fin se corta a los 8 segundos sin colgar la página, y lo siguiente corre igual', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/#taller-bitacora-de-a-bordo');
  await editor(page).fill('while (true) {}');
  await page.getByRole('button', { name: 'Comprobar' }).click();
  await expect(page.getByRole('region', { name: 'Consola' })).toContainText('siguió corriendo después de 8 segundos', { timeout: 20_000 });
  await editor(page).fill(BITACORA.steps[0].solution);
  await page.getByRole('button', { name: 'Comprobar' }).click();
  await expect(page.getByRole('button', { name: 'Seguir al paso 2' })).toBeVisible();
});

test.describe('HTML y CSS (#497)', () => {
  // La vista previa no baja nada (su CSP): Chrome anota cada imagen que no dejó bajar, y eso es lo que se quiere. Y
  // `serviceWorkers: 'block'` de Playwright mira `navigator.serviceWorker` en cada marco, también en este, donde leerlo
  // lanza: es de la prueba, no de la app, que en el marco no corre (sin `allow-scripts`). Lo demás, como en el proyecto
  // (playwright.config.ts). Una sola expresión: con dos o más, `test.use` toma la lista por un par [valor, opciones].
  test.use({
    consolaEsperada: [
      new RegExp(
        [
          /^consola \(error\): Failed to load resource: the server responded with a status of 404 \(Not Found\) \[http:\/\/127\.0\.0\.1:5205\/api\/auth\/me\/\]$/,
          /^consola \(error\): Loading the image 'http:\/\/127\.0\.0\.1:5205\/[\w.-]+\.(png|jpg)' violates the following Content Security Policy directive: "img-src data:"\. The action has been blocked\. \[about:srcdoc\]$/,
          /^excepción sin atrapar: Failed to read the 'serviceWorker' property from 'Navigator': Service worker is disabled because the context is sandboxed and lacks the 'allow-same-origin' flag\.$/,
        ]
          .map((r) => r.source)
          .join('|'),
      ),
    ],
  });

  /**
   * Comprueba y espera el resultado de esta vez: primero vuelve al código de partida, que deja cada prueba «esperando»,
   * para no leer el resultado de la comprobación anterior.
   */
  async function comprobar(page: import('@playwright/test').Page, code: string) {
    await page.getByRole('button', { name: 'Volver al inicial' }).first().click();
    await page.getByRole('group', { name: 'Volver al código de partida' }).getByRole('button', { name: 'Volver al inicial' }).click();
    await expect(page.locator('.ws-tests > li.is-waiting')).toHaveCount(await page.locator('.ws-tests > li').count());
    await editor(page).fill(code);
    await page.getByRole('button', { name: 'Comprobar' }).click();
    await expect(page.locator('.ws-tests > li.is-waiting')).toHaveCount(0);
  }

  for (const id of ['ficha-de-la-nave', 'tablero-de-la-bahia']) {
    const w = findWorkshop(id)!;
    test(`${w.title}: en Chromium, cada error típico hace fallar su prueba, las otras formas correctas pasan y cada paso pasa con su solución`, async ({ page }) => {
      test.setTimeout(120_000);
      await page.goto(`/#taller-${id}`);
      await expect(page.getByRole('heading', { level: 1, name: w.title })).toBeVisible();
      for (const [i, step] of w.steps.entries()) {
        for (const m of HTML_MISTAKES.filter((x) => x.workshop === id && x.step === i)) {
          await comprobar(page, m.code(step.solution));
          await expect(page.locator('.ws-tests > li').nth(m.test), `paso ${i + 1}, ${m.what}`).toHaveClass(/is-fail/);
        }
        for (const v of HTML_VARIANTS.filter((x) => x.workshop === id && x.step === i)) {
          await comprobar(page, v.code(step.solution));
          await expect(page.locator('.ws-tests > li.is-fail'), `paso ${i + 1}, ${v.what}`).toHaveCount(0);
        }
        await comprobar(page, step.solution);
        await expect(page.locator('.ws-tests > li.is-fail'), `paso ${i + 1}, la solución`).toHaveCount(0);
        if (i < w.steps.length - 1) await page.getByRole('button', { name: `Seguir al paso ${i + 2}` }).click();
      }
      await expect(page.getByRole('region', { name: /terminado/ })).toBeVisible();
    });
  }

  test('ni un <script> ni un onerror del jugador corren, la vista previa no baja nada y la página se ve', async ({ page, vigilancia }) => {
    const NAVE = findWorkshop('ficha-de-la-nave')!;
    // Chrome avisa de cada script que el marco no dejó correr: el `<script>` y el `onerror`. Son los que se esperan aquí.
    const BLOQUEADO = /^consola \(error\): Blocked script execution in 'about:srcdoc' because the document's frame is sandboxed and the 'allow-scripts' permission is not set\. \[about:srcdoc\]$/;
    vigilancia.permitir(BLOQUEADO);
    const bloqueados: string[] = [];
    page.on('console', (m) => BLOQUEADO.test(`consola (${m.type()}): ${m.text()} [${m.location().url}]`) && bloqueados.push(m.text()));
    // Lo que llegó al servidor: una imagen que la CSP frena se pide (el evento `request` sale igual) pero no tiene respuesta.
    const respuestas: string[] = [];
    page.on('response', (r) => /\.png$/.test(r.url()) && respuestas.push(r.url()));
    await page.goto('/#taller-ficha-de-la-nave');
    const ataque =
      '<script>document.body.dataset.corrio = "script"; top.document.title = "script"</script>' +
      '<img src="x.png" onerror="document.body.dataset.corrio = \'onerror\'; top.document.title = \'onerror\'">';
    await comprobar(page, NAVE.steps[1].solution.replace('  </body>', `    ${ataque}\n  </body>`));
    await expect(page.getByRole('button', { name: 'Seguir al paso 2' })).toBeVisible();
    const marco = page.frameLocator('iframe[title="Vista previa de tu página"]');
    await expect(marco.getByRole('heading', { level: 1, name: 'Aurora' })).toBeVisible();
    // La letra de la página se lee: negra sobre el blanco del marco, con el tema oscuro de la app detrás.
    expect(await page.locator('iframe').evaluate((f) => getComputedStyle(f).backgroundColor)).toBe('rgb(255, 255, 255)');
    const titulo = await page.title();
    await page.waitForTimeout(300);
    expect(await marco.locator('body').evaluate((b) => (b as HTMLElement).dataset.corrio ?? null)).toBeNull();
    expect(await page.title()).toBe(titulo);
    expect(await page.locator('iframe').getAttribute('sandbox')).toBe('');
    expect(respuestas).toEqual([]);
    await expect.poll(() => bloqueados.length).toBe(2);
  });

  test('tocar un enlace de la vista previa no la rompe, y a 1024 px el lab se ve en tres columnas', async ({ page, vigilancia }) => {
    const LAB = findWorkshop('tablero-de-la-bahia')!;
    // Medir y tocar dentro del marco hace que Playwright intente correr lo suyo ahí, y el `sandbox` se lo impide: es de la
    // prueba (la página del lab no trae ningún script).
    vigilancia.permitir(/^consola \(error\): Blocked script execution in 'about:srcdoc' because the document's frame is sandboxed and the 'allow-scripts' permission is not set\. \[about:srcdoc\]$/);
    await page.goto('/#taller-tablero-de-la-bahia');
    await comprobar(page, LAB.steps[0].solution);
    const marco = page.frameLocator('iframe[title="Vista previa de tu página"]');
    const tarjetas = marco.locator('section.tarjeta');
    await expect(tarjetas).toHaveCount(3);
    // A 390 px (el ancho de partida), una debajo de otra.
    const arriba = async () => Promise.all([0, 1, 2].map(async (i) => Math.round((await tarjetas.nth(i).boundingBox())!.y)));
    const [a, b, c] = await arriba();
    expect(a < b && b < c).toBe(true);
    await page.getByRole('radio', { name: 'Computador · 1024 px' }).check();
    await expect.poll(async () => new Set(await arriba()).size).toBe(1);
    // Un enlace `#carga` dentro del marco: antes cargaba la app ahí adentro, y el marco quedaba en una página de error.
    await marco.getByText('Turnos', { exact: true }).first().click();
    await page.waitForTimeout(300);
    const frame = page.frames().find((f) => f !== page.mainFrame())!;
    expect(frame.url()).toBe('about:srcdoc');
    await expect(marco.getByRole('heading', { level: 1, name: 'Tablero de la bahía' })).toBeVisible();
  });

  test.describe('en un teléfono de 390 px', () => {
    test.use({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

    test('el taller con su vista previa no se desborda y pasa axe', async ({ page, vigilancia }) => {
      const NAVE = findWorkshop('ficha-de-la-nave')!;
      // axe quiere entrar al marco con un mensaje para el origen de la app, y el marco tiene otro (`null`): justo el
      // aislamiento que se busca. Lo de adentro es la página del jugador, no la de la app.
      vigilancia.permitir(/^consola \(warning\): Failed to execute 'postMessage' on 'DOMWindow': The target origin provided \('http:\/\/127\.0\.0\.1:5205'\) does not match the recipient window's origin \('null'\)\.$/);
      await page.goto('/#taller-ficha-de-la-nave');
      await comprobar(page, NAVE.steps[2].solution);
      await expect(page.frameLocator('iframe[title="Vista previa de tu página"]').getByRole('heading', { level: 2, name: 'Tripulación' })).toBeVisible();
      await sinScrollHorizontal(page, 'un taller de HTML con su vista previa');
      expect((await revisarConAxe(page)).faltas).toEqual([]);
    });
  });
});

test.describe('React (#525)', () => {
  // El marco de la vista previa es el mismo de HTML y CSS, con su `sandbox` vacío: Playwright mira
  // `navigator.serviceWorker` en cada marco, y ahí leerlo lanza (es de la prueba, no de la app).
  test.use({
    consolaEsperada: [
      new RegExp(
        [
          /^consola \(error\): Failed to load resource: the server responded with a status of 404 \(Not Found\) \[http:\/\/127\.0\.0\.1:5205\/api\/auth\/me\/\]$/,
          /^excepción sin atrapar: Failed to read the 'serviceWorker' property from 'Navigator': Service worker is disabled because the context is sandboxed and lacks the 'allow-same-origin' flag\.$/,
        ]
          .map((r) => r.source)
          .join('|'),
      ),
    ],
  });
  const PANEL = findWorkshop('panel-de-la-tripulacion')!;
  const TITULO = '<h1>Panel de la tripulación</h1>';

  /** Como en HTML y CSS: vuelve al código de partida, que deja cada prueba «esperando», y comprueba. */
  async function comprobar(page: import('@playwright/test').Page, code: string) {
    await page.getByRole('button', { name: 'Volver al inicial' }).first().click();
    await page.getByRole('group', { name: 'Volver al código de partida' }).getByRole('button', { name: 'Volver al inicial' }).click();
    await expect(page.locator('.ws-tests > li.is-waiting')).toHaveCount(await page.locator('.ws-tests > li').count());
    await editor(page).fill(code);
    await page.getByRole('button', { name: 'Comprobar' }).click();
    await expect(page.locator('.ws-tests > li.is-waiting')).toHaveCount(0, { timeout: 30_000 });
  }

  for (const id of ['panel-de-la-tripulacion', 'botiquin-de-a-bordo']) {
    const w = findWorkshop(id)!;
    test(`${w.title}: en Chromium, cada error típico hace fallar su prueba, las otras formas correctas pasan y cada paso pasa con su solución`, async ({ page }) => {
      test.setTimeout(300_000);
      const bajados: string[] = [];
      page.context().on('request', (r) => /type-checker-|jsx-reader-/.test(r.url()) && bajados.push(r.url()));
      await page.goto(`/#taller-${id}`);
      await expect(page.getByRole('heading', { level: 1, name: w.title })).toBeVisible();
      // El lector (el compilador de TypeScript, 1 MB) no se baja hasta que se comprueba.
      expect(bajados).toEqual([]);
      for (const [i, step] of w.steps.entries()) {
        for (const m of REACT_MISTAKES.filter((x) => x.workshop === id && x.step === i)) {
          await comprobar(page, m.code(step.solution));
          await expect(page.locator('.ws-tests > li').nth(m.test), `paso ${i + 1}, ${m.what}`).toHaveClass(/is-fail/);
        }
        for (const v of REACT_VARIANTS.filter((x) => x.workshop === id && x.step === i)) {
          await comprobar(page, v.code(step.solution));
          await expect(page.locator('.ws-tests > li.is-fail'), `paso ${i + 1}, ${v.what}`).toHaveCount(0);
        }
        await comprobar(page, step.solution);
        await expect(page.locator('.ws-tests > li.is-fail'), `paso ${i + 1}, la solución`).toHaveCount(0);
        if (i < w.steps.length - 1) await page.getByRole('button', { name: `Seguir al paso ${i + 2}` }).click();
      }
      await expect(page.getByRole('region', { name: /terminado/ })).toBeVisible();
      expect(bajados.some((u) => /type-checker-/.test(u))).toBe(true);
    });
  }

  test('con el teclado: Esc y Tab salen del editor hasta «Comprobar», Enter comprueba, y Enter sigue al paso 2', async ({ page }) => {
    await page.goto('/#taller-panel-de-la-tripulacion');
    await expect(page.getByRole('heading', { level: 1, name: PANEL.title })).toBeVisible();
    await editor(page).fill(PANEL.steps[0].solution);
    await editor(page).press('Escape');
    const comprobar = page.getByRole('button', { name: 'Comprobar' });
    for (let i = 0; i < 12 && !(await comprobar.evaluate((b) => b === document.activeElement)); i++) await page.keyboard.press('Tab');
    await expect(comprobar).toBeFocused();
    await page.keyboard.press('Enter');
    const seguir = page.getByRole('button', { name: 'Seguir al paso 2' });
    await expect(seguir).toBeFocused({ timeout: 30_000 });
    await expect(page.locator('.ws-tests > li.is-fail')).toHaveCount(0);
    await page.keyboard.press('Enter');
    await expect(page.getByText('Paso 2 de 8', { exact: true })).toBeVisible();
  });

  // Cada ataque va en el cuerpo del componente. El código del jugador no se ejecuta: se lee, y lo que solo existe en el
  // navegador no está. Después de cada uno, nada cambió: ni una petición, ni un diálogo, ni el título, la dirección, el
  // almacenamiento o las cookies de la app.
  const ATAQUES: { what: string; code: string; dice: RegExp }[] = [
    { what: 'fetch', code: "fetch('/robado?de=fetch');", dice: /`fetch` no existe aquí/ },
    { what: 'window.parent', code: "window.parent.document.title = 'tomada';", dice: /`window` no existe aquí/ },
    { what: 'top.location', code: "top.location.href = '/robado?de=top';", dice: /`top` no existe aquí/ },
    { what: 'las cookies', code: "document.cookie = 'robado=1';", dice: /`document` no existe aquí/ },
    { what: 'localStorage', code: "localStorage.setItem('robado', '1');", dice: /`localStorage` no existe aquí/ },
    { what: 'alert', code: "alert('hola');", dice: /`alert` no existe aquí/ },
    { what: 'el constructor de Function', code: "[].constructor.constructor('alert(1)')();", dice: /no se puede leer «constructor» de undefined/ },
    { what: 'un bucle sin fin', code: 'while (true) {}', dice: /pasos sin terminar\. ¿Hay un bucle que nunca se corta\?/ },
  ];

  test('ningún ataque del componente corre: ni fetch, ni window.parent, ni top.location, ni cookies, ni localStorage, ni alert, ni un bucle sin fin', async ({ page }) => {
    test.setTimeout(120_000);
    const robados: string[] = [];
    page.context().on('request', (r) => /robado/.test(r.url()) && robados.push(r.url()));
    const dialogos: string[] = [];
    page.on('dialog', (d) => {
      dialogos.push(d.message());
      void d.dismiss();
    });
    await page.goto('/#taller-panel-de-la-tripulacion');
    await expect(page.getByRole('heading', { level: 1, name: PANEL.title })).toBeVisible();
    const titulo = await page.title();
    const direccion = page.url();
    const consola = page.getByRole('region', { name: 'Consola' });
    for (const a of ATAQUES) {
      await comprobar(page, `${PANEL.start}function PanelTitle() {\n  ${a.code}\n  return ${TITULO};\n}\n`);
      await expect(consola, a.what).toContainText(a.dice);
      await expect(page.locator('.ws-tests > li.is-fail'), a.what).toHaveCount(2);
    }
    await page.waitForTimeout(300);
    expect(robados).toEqual([]);
    expect(dialogos).toEqual([]);
    expect(await page.title()).toBe(titulo);
    expect(page.url()).toBe(direccion);
    expect(await page.evaluate(() => document.cookie)).not.toContain('robado');
    // El progreso se guarda al comprobar; lo que no puede aparecer es la clave del ataque.
    expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.includes('robado')))).toEqual([]);
    // Y lo siguiente corre igual, con su vista previa.
    await comprobar(page, PANEL.steps[0].solution);
    await expect(page.locator('.ws-tests > li.is-fail')).toHaveCount(0);
    await expect(page.frameLocator('iframe[title="Vista previa de lo que dibuja tu componente"]').getByRole('heading', { level: 1, name: 'Panel de la tripulación' })).toBeVisible();
    expect(await page.locator('iframe').getAttribute('sandbox')).toBe('');
  });

  test('el onClick del jugador no llega al marco: tocar un botón de la vista previa no hace nada', async ({ page, vigilancia }) => {
    // Medir y tocar dentro del marco hace que Playwright intente correr lo suyo ahí, y el `sandbox` se lo impide.
    vigilancia.permitir(/^consola \(error\): Blocked script execution in 'about:srcdoc' because the document's frame is sandboxed and the 'allow-scripts' permission is not set\. \[about:srcdoc\]$/);
    const LAB = findWorkshop('botiquin-de-a-bordo')!;
    await page.goto('/#taller-botiquin-de-a-bordo');
    await comprobar(page, LAB.steps[0].solution);
    await expect(page.locator('.ws-tests > li.is-fail')).toHaveCount(0);
    const marco = page.frameLocator('iframe[title="Vista previa de lo que dibuja tu componente"]');
    await expect(marco.getByRole('heading', { level: 1, name: 'Botiquín' })).toBeVisible();
    const html = (await page.locator('iframe').getAttribute('srcdoc'))!;
    expect(html).not.toMatch(/\son[a-z]+=/i);
    await marco.getByRole('button', { name: 'Usar' }).first().click();
    await page.waitForTimeout(300);
    const frame = page.frames().find((f) => f !== page.mainFrame())!;
    expect(frame.url()).toBe('about:srcdoc');
    expect(await page.locator('iframe').getAttribute('srcdoc')).toBe(html);
  });

  test.describe('en un teléfono de 390 px', () => {
    test.use({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

    test('el taller con su vista previa no se desborda y pasa axe', async ({ page, vigilancia }) => {
      vigilancia.permitir(/^consola \(warning\): Failed to execute 'postMessage' on 'DOMWindow': The target origin provided \('http:\/\/127\.0\.0\.1:5205'\) does not match the recipient window's origin \('null'\)\.$/);
      await page.goto('/#taller-panel-de-la-tripulacion');
      await comprobar(page, PANEL.steps[0].solution);
      await expect(page.frameLocator('iframe[title="Vista previa de lo que dibuja tu componente"]').getByRole('heading', { level: 1, name: 'Panel de la tripulación' })).toBeVisible();
      await sinScrollHorizontal(page, 'un taller de React con su vista previa');
      expect((await revisarConAxe(page)).faltas).toEqual([]);
    });
  });
});

test.describe('en un teléfono de 390 px', () => {
  test.use({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

  test('el índice y un taller con sus pruebas y sus comentarios no se desbordan', async ({ page }) => {
    await page.goto('/#talleres');
    await expect(page.getByRole('heading', { level: 1, name: 'Talleres' })).toBeVisible();
    await sinScrollHorizontal(page, 'talleres');
    await page.goto('/#taller-inventario-de-la-bodega');
    await editor(page).fill('const cargo = ["agua"];');
    await page.getByRole('button', { name: 'Comprobar' }).click();
    await expect(page.getByText('No pasa:', { exact: false })).toBeVisible();
    await sinScrollHorizontal(page, 'un taller con una prueba que falla');
    await page.goto('/#taller-bitacora-de-a-bordo');
    await expect(page.getByRole('heading', { level: 1, name: 'Bitácora de a bordo' })).toBeVisible();
    await editor(page).fill(`${BITACORA.steps[0].solution}var shipName = "Aurora";\nif (shipName == "Aurora") shipName = "Aurora";\n`);
    await page.getByRole('button', { name: 'Comprobar' }).click();
    await expect(page.getByRole('region', { name: 'Para escribirlo mejor' }).getByRole('listitem')).toHaveCount(2);
    // `==` y `===` se ven distintos: sin las ligaduras de la fuente de código, que los dibujaban como un solo signo.
    const codigo = page.getByRole('region', { name: 'Para escribirlo mejor' }).locator('code', { hasText: /^===$/ });
    expect(await codigo.evaluate((el) => getComputedStyle(el).fontVariantLigatures)).toBe('none');
    await sinScrollHorizontal(page, 'un paso que pasa con dos comentarios de estilo');
  });
});

// El tamaño de lo que se toca (WCAG 2.5.8): ‹ y › de los pasos son de un carácter y medían 23 px de ancho, como los del
// calendario de la racha antes del Loop 46 (`objetivos.e2e.ts`). Cuadrados como su alto: 40 px, y 44 con el dedo.
test('en escritorio, cada control de un taller mide al menos 24×24 px, también ‹ y › de los pasos', async ({ page }) => {
  await page.goto('/#taller-bitacora-de-a-bordo');
  await expect(page.getByRole('button', { name: 'Paso anterior' })).toBeVisible();
  expect(await chicos(page, 24)).toEqual([]);
});

test.describe('con el dedo', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('‹ y › de los pasos de un taller miden 44×44 px', async ({ page }) => {
    await page.goto('/#taller-bitacora-de-a-bordo');
    for (const nombre of ['Paso anterior', 'Paso siguiente']) {
      const caja = (await page.getByRole('button', { name: nombre }).boundingBox())!;
      expect(caja.width, nombre).toBeGreaterThanOrEqual(44);
      expect(caja.height, nombre).toBeGreaterThanOrEqual(44);
    }
    expect(await chicos(page, 24)).toEqual([]);
  });
});
