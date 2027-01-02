// @vitest-environment jsdom
// La sección Talleres desde el lado del jugador: el índice por lenguaje, un paso que falla con su pista, el mismo paso
// que pasa, seguir al siguiente con Enter (y con Ctrl+Enter), el borrador que no se pierde y un lab terminado. Sin
// workers (jsdom), JavaScript corre en el mismo hilo, como en las pruebas de los otros juegos de programar.

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { dayOf, type Progress } from '../core/game';
import { WORKSHOP_STEP_XP, WORKSHOP_DONE_XP } from '../core/workshops';
import { pathWalked } from '../test/camino';
import { axeViolations, renderApp, savedProgress, seedProgress } from '../test/utils';
import { findWorkshop } from '../workshops/index';

// En jsdom no hay workers: SQLite corre en el mismo hilo.
vi.mock('../puzzles/misterio/client', async () => (await import('../test/sql')).clientHere);

const BITACORA = findWorkshop('bitacora-de-a-bordo')!;
const BODEGA = findWorkshop('la-bodega-en-tablas')!;
const MANIFIESTO = findWorkshop('manifiesto-de-carga')!;
const FICHA = findWorkshop('ficha-de-tripulante')!;

const editor = () => screen.getByRole('textbox', { name: /Tu código/ });
/** «Paso 3 de 8», el contador de la cabecera. */
const stepLine = () => screen.getByText((_, el) => el?.tagName === 'P' && /^Paso \d+ de \d+$/.test(el.textContent ?? '')).textContent;
const tests = () => within(screen.getByRole('heading', { name: 'Pruebas' }).closest('section')!).getAllByRole('listitem');

/** Con el camino andado, todos los talleres están abiertos; cómo se abren tiene su prueba en el índice. */
const seed = (patch: Partial<Progress> = {}) => seedProgress({ levels: pathWalked(), ...patch });

/** Reemplaza el código del editor pegándolo, como alguien que copia de otro lado. */
async function replaceCode(user: ReturnType<typeof userEvent.setup>, code: string) {
  await user.clear(editor());
  await user.click(editor());
  await user.paste(code);
}

describe('el índice de los talleres', () => {
  it('agrupa los talleres y labs por lenguaje, con su avance y el enlace a la certificación', async () => {
    seed({ workshops: { 'bitacora-de-a-bordo': { steps: 3, at: '2026-12-01T10:00:00.000Z' } } });
    renderApp('#talleres');
    expect(await screen.findByRole('heading', { level: 1, name: 'Talleres' })).toBeInTheDocument();
    const js = screen.getByRole('region', { name: 'JavaScript' });
    expect(within(js).getByRole('link', { name: /Taller Bitácora de a bordo .*Paso 4 de 8/ })).toHaveAttribute('href', '#taller-bitacora-de-a-bordo');
    expect(within(js).getByRole('link', { name: /Lab Ficha de tripulante .*Sin empezar/ })).toBeInTheDocument();
    expect(within(js).getByRole('link', { name: 'certificación de JavaScript' })).toHaveAttribute('href', '#certificacion-javascript');
    expect(within(screen.getByRole('region', { name: 'TypeScript' })).getByRole('link', { name: /Lab Control de acoplamiento/ })).toHaveAttribute('href', '#taller-control-de-acoplamiento');
    expect(screen.getByRole('region', { name: 'Python' })).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'SQL' })).getByRole('link', { name: 'certificación de SQL' })).toHaveAttribute('href', '#certificacion-sql');
    const html = screen.getByRole('region', { name: 'HTML y CSS' });
    expect(within(html).getByRole('link', { name: /Taller Ficha de la nave .*Sin empezar · 8 pasos/ })).toHaveAttribute('href', '#taller-ficha-de-la-nave');
    expect(within(html).getByRole('link', { name: /Lab Tablero de la bahía/ })).toHaveAttribute('href', '#taller-tablero-de-la-bahia');
    expect(within(html).getByRole('link', { name: 'certificación de HTML y CSS' })).toHaveAttribute('href', '#certificacion-html-css');
    const react = screen.getByRole('region', { name: 'React' });
    expect(within(react).getByRole('link', { name: /Taller El panel de la tripulación .*Sin empezar · 8 pasos/ })).toHaveAttribute('href', '#taller-panel-de-la-tripulacion');
    expect(within(react).getByRole('link', { name: /Lab Botiquín de a bordo/ })).toHaveAttribute('href', '#taller-botiquin-de-a-bordo');
    expect(await axeViolations()).toEqual([]);
  });
});

describe('los talleres se abren en el camino', () => {
  it('los cerrados dicen qué nivel los abre, sin enlace; uno empezado sigue abierto; el avance va aparte; pasa axe', async () => {
    seed({ levels: {}, workshops: { 'bitacora-de-a-bordo': { steps: 3, at: '2026-12-01T10:00:00.000Z' } } });
    renderApp('#talleres');
    expect(await screen.findByText(/de 16 proyectos terminados/)).toHaveTextContent('0 de 16 proyectos terminados · 1 abierto');
    expect(screen.getByRole('progressbar', { name: 'Avance en los talleres' })).toHaveAttribute('aria-valuenow', '3');
    const js = within(screen.getByRole('region', { name: 'JavaScript' })).getAllByRole('listitem');
    expect(within(js[0]).getByRole('link')).toHaveAttribute('href', '#taller-bitacora-de-a-bordo');
    expect(within(js[1]).queryByRole('link')).not.toBeInTheDocument();
    expect(js[1]).toHaveTextContent(/Se abre con «.+» de JavaScript/);
    expect(await axeViolations()).toEqual([]);
  });

  it('un enlace directo a uno cerrado dice qué falta y lleva a la pista', async () => {
    seed({ levels: {} });
    renderApp('#taller-horas-de-vuelo');
    expect(await screen.findByText(/^Este lab todavía está cerrado\. Se abre con «.+» de SQL\.$/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ir a SQL' })).toHaveAttribute('href', '#pista-sql');
    expect(screen.queryByRole('button', { name: /Comprobar/ })).not.toBeInTheDocument();
  });
});

describe('un paso de un taller', () => {
  it('con un error, dice qué prueba falta y su pista; corregido, pasa, da XP y sigue con Enter', async () => {
    seed();
    const user = userEvent.setup();
    renderApp('#taller-bitacora-de-a-bordo');
    expect(await screen.findByRole('heading', { level: 1, name: 'Bitácora de a bordo' })).toBeInTheDocument();
    expect(stepLine()).toBe('Paso 1 de 8');
    expect(editor()).toHaveValue(BITACORA.start);
    expect(tests()[0]).toHaveTextContent('Esperando: Imprimes Bitácora abierta.');

    await user.click(editor());
    await user.keyboard('console.log("hola");');
    await user.keyboard('{Control>}{Enter}{/Control}');
    expect(await screen.findByText(/No pasa:/)).toBeInTheDocument();
    expect(tests()[0]).toHaveTextContent('Pista: Usa console.log("Bitácora abierta");');
    expect(screen.getByRole('region', { name: 'Consola' })).toHaveTextContent('hola');
    expect(savedProgress().workshops).toBeUndefined();
    expect(await axeViolations()).toEqual([]);

    await replaceCode(user, BITACORA.steps[0].solution);
    await user.click(screen.getByRole('button', { name: 'Comprobar' }));
    expect(await screen.findByRole('button', { name: 'Seguir al paso 2' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('¡Pasa! Tu código cumple el paso.');
    expect(tests()[0]).toHaveTextContent('Pasa: Imprimes Bitácora abierta.');
    expect(screen.getByText(`+${WORKSHOP_STEP_XP} XP`)).toBeInTheDocument();
    expect(savedProgress().workshops?.['bitacora-de-a-bordo']?.steps).toBe(1);
    expect(savedProgress().xp).toBe(WORKSHOP_STEP_XP);
    const next = screen.getByRole('button', { name: 'Seguir al paso 2' });
    expect(next).toHaveFocus();

    await user.keyboard('{Enter}');
    expect(stepLine()).toBe('Paso 2 de 8');
    // El código de partida del paso 2 es la solución del paso 1.
    expect(editor()).toHaveValue(BITACORA.steps[0].solution);
    expect(tests()[0]).toHaveTextContent('Esperando:');
  });

  it('en TypeScript, un error de tipos se lee en español en la consola y en el aviso; corregido, pasa', async () => {
    seed();
    const user = userEvent.setup();
    renderApp('#taller-manifiesto-de-carga');
    expect(await screen.findByRole('heading', { level: 1, name: 'Manifiesto de carga' })).toBeInTheDocument();
    expect(editor()).toHaveAccessibleName('Tu código · TypeScript');
    expect(editor()).toHaveAccessibleDescription(/Los tipos se revisan antes de correr\.$/);
    await replaceCode(user, MANIFIESTO.steps[0].solution.replace('= 40', '= "40"'));
    await user.click(screen.getByRole('button', { name: 'Comprobar' }));
    const why = "Línea 3: error de tipos: El tipo 'string' no se puede asignar al tipo 'number'.";
    await waitFor(() => expect(screen.getByRole('region', { name: 'Consola' })).toHaveTextContent(why), { timeout: 20_000 });
    expect(screen.getByRole('status')).toHaveTextContent(`Los tipos no calzan: ${why}`);
    expect(savedProgress().workshops).toBeUndefined();
    expect(await axeViolations()).toEqual([]);

    await replaceCode(user, MANIFIESTO.steps[0].solution);
    await user.click(screen.getByRole('button', { name: 'Comprobar' }));
    expect(await screen.findByRole('button', { name: 'Seguir al paso 2' }, { timeout: 10_000 })).toBeInTheDocument();
    expect(savedProgress().workshops?.['manifiesto-de-carga']?.steps).toBe(1);
  }, 30_000);

  it('en SQL, un error se lee con su línea y en español; corregido, pasa, y una consulta muestra sus filas', async () => {
    seed({ workshops: { 'la-bodega-en-tablas': { steps: 2, at: '2026-12-01T10:00:00.000Z' } } });
    const user = userEvent.setup();
    renderApp('#taller-la-bodega-en-tablas');
    expect(await screen.findByRole('heading', { level: 1, name: 'La bodega en tablas' })).toBeInTheDocument();
    expect(editor()).toHaveAccessibleName('Tu código · SQL');
    await replaceCode(user, `${BODEGA.steps[1].solution}\nSELECT nombre, toneladas FROM carga;`);
    await user.click(screen.getByRole('button', { name: 'Comprobar' }));
    const why = 'Línea 14: No existe la tabla «carga». Mira los nombres en tus CREATE TABLE. SQLite dice: no such table: carga';
    await waitFor(() => expect(screen.getByRole('region', { name: 'Consola' })).toHaveTextContent(why));
    expect(screen.getByRole('status')).toHaveTextContent(`Tu código lanzó un error: ${why}`);
    expect(await axeViolations()).toEqual([]);

    await replaceCode(user, BODEGA.steps[2].solution);
    await user.click(screen.getByRole('button', { name: 'Comprobar' }));
    expect(await screen.findByRole('button', { name: 'Seguir al paso 4' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Consola' })).toHaveTextContent('nombre | toneladas');
    expect(savedProgress().workshops?.['la-bodega-en-tablas']?.steps).toBe(3);
  });

  it('al pasar, comenta el estilo del código sin bloquear; con el código limpio no dice nada', async () => {
    seed();
    const user = userEvent.setup();
    renderApp('#taller-bitacora-de-a-bordo');
    await screen.findByRole('heading', { level: 1, name: 'Bitácora de a bordo' });
    await replaceCode(user, `${BITACORA.steps[0].solution}var shipName = "Aurora";\nif (shipName == "Aurora") shipName = "Aurora";\n`);
    await user.click(screen.getByRole('button', { name: 'Comprobar' }));
    expect(await screen.findByRole('button', { name: 'Seguir al paso 2' })).toBeInTheDocument();
    // Pasa igual, con su XP: los comentarios no bloquean nada.
    expect(savedProgress().workshops?.['bitacora-de-a-bordo']?.steps).toBe(1);
    // El foco va a «Seguir»: el aviso dice que hay comentarios más abajo.
    expect(screen.getByRole('status')).toHaveTextContent('¡Pasa! Tu código cumple el paso. Hay 2 ideas para escribirlo mejor, más abajo.');
    const comments = screen.getByRole('region', { name: 'Para escribirlo mejor' });
    const items = within(comments).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent('Sugerencia Usa let o const en vez de var');
    expect(items[1]).toHaveTextContent('Sugerencia Compara con === y !==');
    // El console.log del paso es lo que se pide: no se comenta.
    expect(comments).not.toHaveTextContent('console.log');
    expect(await axeViolations()).toEqual([]);

    await user.keyboard('{Enter}');
    await replaceCode(user, BITACORA.steps[1].solution);
    await user.click(screen.getByRole('button', { name: 'Comprobar' }));
    expect(await screen.findByRole('button', { name: 'Seguir al paso 3' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Para escribirlo mejor' })).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/^¡Pasa! Tu código cumple el paso\.$/);
  });

  it('Ctrl+Enter, con el paso ya aprobado y el código sin cambios, sigue al siguiente', async () => {
    seed();
    const user = userEvent.setup();
    renderApp('#taller-bitacora-de-a-bordo');
    await screen.findByRole('heading', { level: 1, name: 'Bitácora de a bordo' });
    await replaceCode(user, BITACORA.steps[0].solution);
    await user.keyboard('{Control>}{Enter}{/Control}');
    await screen.findByRole('button', { name: 'Seguir al paso 2' });
    await user.click(editor());
    await user.keyboard('{Control>}{Enter}{/Control}');
    expect(stepLine()).toBe('Paso 2 de 8');
  });

  it('el borrador de un paso no se pierde al salir, y se puede volver al código de partida', async () => {
    seed({ workshops: { 'bitacora-de-a-bordo': { steps: 2, at: '2026-12-01T10:00:00.000Z' } } });
    const user = userEvent.setup();
    const first = renderApp('#taller-bitacora-de-a-bordo');
    await screen.findByRole('heading', { level: 1, name: 'Bitácora de a bordo' });
    // Abre en el paso que toca: el 3.
    expect(stepLine()).toBe('Paso 3 de 8');
    await user.click(editor());
    await user.keyboard('// a medias');
    first.unmount();

    renderApp('#taller-bitacora-de-a-bordo');
    await screen.findByRole('heading', { level: 1, name: 'Bitácora de a bordo' });
    expect(editor()).toHaveValue(`${BITACORA.steps[1].solution}// a medias`);
    // Los pasos aprobados se pueden repasar; los de más adelante, no.
    expect(screen.getByRole('button', { name: 'Paso siguiente' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Paso anterior' }));
    expect(stepLine()).toBe('Paso 2 de 8');
    expect(screen.getByRole('button', { name: 'Paso siguiente' })).toBeEnabled();

    await user.click(screen.getByRole('button', { name: 'Paso siguiente' }));
    await user.click(screen.getByRole('button', { name: 'Volver al inicial' }));
    await user.click(within(screen.getByRole('group', { name: 'Volver al código de partida' })).getByRole('button', { name: 'Volver al inicial' }));
    expect(editor()).toHaveValue(BITACORA.steps[1].solution);
  });

  it('un error del programa se muestra en la consola con su línea', async () => {
    seed();
    const user = userEvent.setup();
    renderApp('#taller-bitacora-de-a-bordo');
    await screen.findByRole('heading', { level: 1, name: 'Bitácora de a bordo' });
    await replaceCode(user, 'const a = 1;\na = 2;');
    await user.click(screen.getByRole('button', { name: 'Comprobar' }));
    await waitFor(() => expect(screen.getByRole('region', { name: 'Consola' })).toHaveTextContent('Línea 2: TypeError'));
  });
});

describe('un lab', () => {
  it('no tiene pasos: con todas las pruebas, se termina y da lo de terminarlo', async () => {
    // Las misiones del día salen de la fecha, y la de XP pide más o menos según el día: con una que el lab no mueve, el
    // total es solo lo de la sesión, cualquier día que corra la prueba.
    seed({ quests: { day: dayOf(new Date()), list: [{ metric: 'levels', target: 3 }], counts: {}, done: [] } });
    const user = userEvent.setup();
    renderApp('#taller-ficha-de-tripulante');
    expect(await screen.findByRole('heading', { level: 1, name: 'Ficha de tripulante' })).toBeInTheDocument();
    expect(screen.queryByText(/Paso 1 de/)).not.toBeInTheDocument();
    // La columna de las historias se desplaza sola en escritorio: se llega con el teclado (scrollable-region-focusable).
    const brief = screen.getByRole('region', { name: 'El lab' });
    expect(brief).toHaveAttribute('tabindex', '0');
    await user.tab();
    expect(brief).toHaveFocus();
    expect(tests()).toHaveLength(FICHA.steps[0].tests.length);
    await replaceCode(user, FICHA.steps[0].solution);
    await user.click(screen.getByRole('button', { name: 'Comprobar' }));
    const done = await screen.findByRole('region', { name: '¡Lab terminado: Ficha de tripulante!' });
    expect(within(done).getByText(`+${WORKSHOP_STEP_XP + WORKSHOP_DONE_XP.lab} XP`)).toBeInTheDocument();
    expect(within(done).getByText('Manos a la obra')).toBeInTheDocument();
    expect(within(done).getByRole('link', { name: /Seguir: taller Inventario de la bodega/ })).toHaveAttribute('href', '#taller-inventario-de-la-bodega');
    expect(savedProgress().workshops?.['ficha-de-tripulante']).toMatchObject({ steps: 1 });
    expect(savedProgress().workshops?.['ficha-de-tripulante']?.doneAt).toBeTruthy();
    expect(await axeViolations()).toEqual([]);
  });

  it('un taller que no existe lo dice', async () => {
    seed();
    renderApp('#taller-no-existe');
    expect(await screen.findByRole('heading', { level: 1, name: 'No encontré ese taller' })).toBeInTheDocument();
  });
});

describe('un taller de HTML y CSS (#497)', () => {
  const NAVE = findWorkshop('ficha-de-la-nave')!;

  it('la página se lee sin correr: un <script> o un onerror del jugador no corren, y la vista previa es un marco aislado', async () => {
    seed();
    const user = userEvent.setup();
    const g = globalThis as { ranByPlayer?: number };
    renderApp('#taller-ficha-de-la-nave');
    expect(await screen.findByRole('heading', { level: 1, name: 'Ficha de la nave' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Vista previa' })).toHaveTextContent('Tu página se ve aquí al comprobar.');
    const attack = '<img src="x.png" onerror="globalThis.ranByPlayer = 1"><script>globalThis.ranByPlayer = 2</script>';
    await replaceCode(user, NAVE.steps[0].solution.replace('  <body>\n', `  <body>\n    ${attack}\n`));
    await user.click(screen.getByRole('button', { name: 'Comprobar' }));
    expect(await screen.findByRole('button', { name: 'Seguir al paso 2' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Consola' })).toHaveTextContent('Aquí no corre JavaScript');
    const frame = screen.getByTitle('Vista previa de tu página');
    expect(frame.tagName).toBe('IFRAME');
    // `sandbox` vacío: sin scripts, sin formularios y con un origen aparte.
    expect(frame.getAttribute('sandbox')).toBe('');
    expect(frame.getAttribute('srcdoc')).toMatch(/^<!doctype html><html lang="es"><head><meta http-equiv="Content-Security-Policy" content="default-src 'none';/);
    // Ni en la app ni en un documento de la app: lo del jugador no entra al DOM de la página.
    expect(document.querySelector('script:not([src])')).toBeNull();
    expect(document.querySelector('[onerror], img[src="x.png"]')).toBeNull();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(g.ranByPlayer).toBeUndefined();
    expect(await axeViolations()).toEqual([]);
  });

  it('la vista previa se ve con el ancho que miran las pruebas: 390, 600 o 1024 px, y el enlace no navega', async () => {
    seed();
    const user = userEvent.setup();
    const LAB = findWorkshop('tablero-de-la-bahia')!;
    renderApp('#taller-tablero-de-la-bahia');
    await screen.findByRole('heading', { level: 1, name: 'Tablero de la bahía' });
    await replaceCode(user, LAB.steps[0].solution);
    await user.click(screen.getByRole('button', { name: 'Comprobar' }));
    expect(await screen.findByRole('heading', { name: '¡Lab terminado: Tablero de la bahía!' })).toBeInTheDocument();
    const widths = screen.getByRole('group', { name: 'Ancho de la vista previa' });
    expect(within(widths).getAllByRole('radio').map((r) => (r as HTMLInputElement).value)).toEqual(['390', '600', '1024']);
    const frame = () => screen.getByTitle('Vista previa de tu página');
    expect(within(widths).getByRole('radio', { name: 'Teléfono · 390 px' })).toBeChecked();
    expect(frame().style.width).toBe('390px');
    await user.click(within(widths).getByRole('radio', { name: 'Computador · 1024 px' }));
    expect(frame().style.width).toBe('1024px');
    const shown = new DOMParser().parseFromString(frame().getAttribute('srcdoc')!, 'text/html');
    expect(shown.querySelectorAll('a[href]')).toHaveLength(0);
    expect([...shown.querySelectorAll('nav > a')].map((a) => a.getAttribute('data-href'))).toEqual(['#carga', '#turnos', '#clima']);
    expect(await axeViolations()).toEqual([]);
  });

  it('un paso con un error dice qué prueba falta y su pista, y corregido pasa', async () => {
    seed();
    const user = userEvent.setup();
    renderApp('#taller-ficha-de-la-nave');
    await screen.findByRole('heading', { level: 1, name: 'Ficha de la nave' });
    await replaceCode(user, NAVE.steps[0].solution.replace('<html lang="es">', '<html>'));
    await user.click(screen.getByRole('button', { name: 'Comprobar' }));
    expect(await screen.findByText(/No pasa:/)).toBeInTheDocument();
    expect(tests()[0]).toHaveTextContent('Pista: El atributo va en la etiqueta que abre <html>, no en otra.');
    expect(tests()[1]).toHaveTextContent('Pasa:');
    expect(screen.getByRole('status')).toHaveTextContent('Falta una prueba. Revisa la pista de la primera.');
    await replaceCode(user, NAVE.steps[0].solution);
    await user.keyboard('{Control>}{Enter}{/Control}');
    expect(await screen.findByRole('button', { name: 'Seguir al paso 2' })).toHaveFocus();
    expect(savedProgress().workshops?.['ficha-de-la-nave']?.steps).toBe(1);
  });
});

describe('un taller de React (#525)', () => {
  const PANEL = findWorkshop('panel-de-la-tripulacion')!;
  const title = '<h1>Panel de la tripulación</h1>';

  it('el componente se lee sin correr: su onError no corre, y lo que dibuja se ve en un marco aislado', async () => {
    seed();
    const user = userEvent.setup();
    const g = globalThis as { ranByPlayer?: number };
    renderApp('#taller-panel-de-la-tripulacion');
    expect(await screen.findByRole('heading', { level: 1, name: 'El panel de la tripulación' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Vista previa' })).toHaveTextContent('Lo que dibuje tu componente se ve aquí al comprobar.');
    const attack = '<h1>Panel de la tripulación<img src="x.png" alt="" onError={() => { globalThis.ranByPlayer = 1; }} /></h1>';
    await replaceCode(user, PANEL.steps[0].solution.replace(title, attack));
    await user.click(screen.getByRole('button', { name: 'Comprobar' }));
    expect(await screen.findByRole('button', { name: 'Seguir al paso 2' })).toBeInTheDocument();
    const frame = screen.getByTitle('Vista previa de lo que dibuja tu componente');
    expect(frame.tagName).toBe('IFRAME');
    expect(frame.getAttribute('sandbox')).toBe('');
    expect(frame.getAttribute('srcdoc')).toMatch(/^<!doctype html><html lang="es"><head><meta http-equiv="Content-Security-Policy" content="default-src 'none';/);
    const shown = new DOMParser().parseFromString(frame.getAttribute('srcdoc')!, 'text/html');
    expect(shown.querySelector('h1')?.textContent).toBe('Panel de la tripulación');
    expect(shown.querySelector('[onerror]')).toBeNull();
    expect(document.querySelector('img[src="x.png"]')).toBeNull();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(g.ranByPlayer).toBeUndefined();
    expect(await axeViolations()).toEqual([]);
  });

  it('lo que solo existe en el navegador no está: `window` se explica y no se ejecuta', async () => {
    seed();
    const user = userEvent.setup();
    const before = document.title;
    renderApp('#taller-panel-de-la-tripulacion');
    await screen.findByRole('heading', { level: 1, name: 'El panel de la tripulación' });
    const attack = "function PanelTitle() {\n  window.parent.document.title = 'tomada';\n  return " + title + ';\n}\n';
    await replaceCode(user, PANEL.start + attack);
    await user.click(screen.getByRole('button', { name: 'Comprobar' }));
    expect(await screen.findByRole('region', { name: 'Consola' })).toHaveTextContent(/`window` no existe aquí/);
    expect(document.title).toBe(before);
    expect(screen.queryByTitle('Vista previa de lo que dibuja tu componente')).toBeNull();
  });

  it('un paso con un error dice qué prueba falta y su pista, y corregido pasa', async () => {
    seed();
    const user = userEvent.setup();
    renderApp('#taller-panel-de-la-tripulacion');
    await screen.findByRole('heading', { level: 1, name: 'El panel de la tripulación' });
    await replaceCode(user, PANEL.steps[0].solution.replace('tripulación</h1>', 'tripulacion</h1>'));
    await user.click(screen.getByRole('button', { name: 'Comprobar' }));
    expect(await screen.findByText(/No pasa:/)).toBeInTheDocument();
    expect(tests()[0]).toHaveTextContent('Pasa:');
    expect(tests()[1]).toHaveTextContent('Pista: Revisa el texto letra por letra, con su tilde.');
    await replaceCode(user, PANEL.steps[0].solution);
    await user.keyboard('{Control>}{Enter}{/Control}');
    expect(await screen.findByRole('button', { name: 'Seguir al paso 2' })).toHaveFocus();
    expect(savedProgress().workshops?.['panel-de-la-tripulacion']?.steps).toBe(1);
  });
});
