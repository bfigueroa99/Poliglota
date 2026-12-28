// @vitest-environment jsdom
// El reto de código del día desde el lado del jugador: el de hoy (el mismo para todos), una prueba que falla dice qué
// devolvió, pasar las cinco da su XP una vez al día y suma «Código ✓» al texto para compartir, el lenguaje se elige con
// el teclado y la tarjeta del reto lo ofrece como opcional. Sin workers (jsdom), JavaScript corre en el mismo hilo.

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { dailyCodeIndex } from '../core/daily';
import { DAILY_XP } from '../core/game';
import { loadDailyShare, saveDailyShare } from '../core/storage';
import { axeViolations, renderApp, savedProgress, seedProgress } from '../test/utils';
import { addDays } from '../core/game';
import { DAILY_CODE, dailyCodeStart } from '../workshops/daily';

const DAY = '2026-12-23';
const C = DAILY_CODE[dailyCodeIndex(DAY, DAILY_CODE.length)];

function today(day: string, hour = 12, minute = 0) {
  vi.useFakeTimers({ toFake: ['Date'] });
  const [y, m, d] = day.split('-').map(Number);
  vi.setSystemTime(new Date(y, m - 1, d, hour, minute));
}

afterEach(() => {
  vi.useRealTimers();
});

const editor = () => screen.getByRole('textbox', { name: /Tu código/ });
const tests = () => within(screen.getByRole('heading', { name: 'Pruebas' }).closest('section')!).getAllByRole('listitem');

async function replaceCode(user: ReturnType<typeof userEvent.setup>, code: string) {
  await user.clear(editor());
  await user.click(editor());
  await user.paste(code);
}

describe('el reto de código del día', () => {
  it('trae el de hoy; una prueba que falla dice qué devolvió; las cinco dan su XP una sola vez', async () => {
    today(DAY);
    seedProgress();
    const user = userEvent.setup();
    renderApp('#reto-codigo');
    expect(await screen.findByRole('heading', { level: 1, name: 'Reto de código' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: C.title })).toBeInTheDocument();
    expect(screen.getByText(C.names.javascript, { selector: 'code' })).toBeInTheDocument();
    expect(editor()).toHaveValue(dailyCodeStart(C, 'javascript'));
    expect(tests()).toHaveLength(5);
    expect(tests()[0]).toHaveTextContent(/^·Esperando: /);
    expect(await axeViolations()).toEqual([]);

    // La partida no devuelve nada: con Ctrl+Enter se comprueba y cada prueba dice qué pasó.
    await user.click(editor());
    await user.keyboard('{Control>}{Enter}{/Control}');
    await waitFor(() => expect(tests()[0]).toHaveTextContent('No pasa:'));
    expect(tests()[0]).toHaveTextContent('No devolvió nada (¿falta el return?)');
    expect(screen.getByRole('status')).toHaveTextContent('Faltan 5 pruebas de 5.');
    expect(savedProgress().codeDay).toBeUndefined();
    expect(await axeViolations()).toEqual([]);

    await replaceCode(user, C.solutions.javascript);
    await user.click(screen.getByRole('button', { name: 'Comprobar' }));
    const passed = await screen.findByRole('heading', { level: 2, name: '¡Pasan las cinco pruebas!' });
    await waitFor(() => expect(passed).toHaveFocus());
    for (const li of tests()) expect(li).toHaveTextContent(/^✓Pasa: /);
    expect(screen.getByText(`+${DAILY_XP} XP`)).toBeInTheDocument();
    expect(savedProgress()).toMatchObject({ codeDay: DAY, xp: DAILY_XP });
    expect(screen.getByRole('link', { name: 'Jugar el reto del día' })).toHaveAttribute('href', '#reto');
    expect(screen.getByRole('button', { name: 'Comprobar' })).toBeDisabled();
    expect(await axeViolations()).toEqual([]);

    // Otra vez el mismo día (con otro espacio, para poder comprobar): pasa, pero ya no suma.
    await user.click(editor());
    await user.keyboard('{Control>}{End}{/Control} ');
    await user.click(screen.getByRole('button', { name: 'Comprobar' }));
    expect(await screen.findByText('Ya lo habías resuelto hoy: esta vez no suma XP. Mañana hay otro.')).toBeInTheDocument();
    expect(savedProgress().xp).toBe(DAILY_XP);
  });

  it('lo que imprime la función en cada prueba sale en la consola, con la prueba que lo imprimió', async () => {
    today(DAY);
    seedProgress();
    const user = userEvent.setup();
    renderApp('#reto-codigo');
    await screen.findByRole('heading', { level: 1, name: 'Reto de código' });
    const name = C.names.javascript;
    // La solución de referencia, envuelta en una función que imprime antes de devolver.
    const code = `${C.solutions.javascript.replace(`function ${name}(`, 'function original(')}\nfunction ${name}(...args) {\n  console.log("mirando", args.length);\n  return original(...args);\n}\n`;
    await replaceCode(user, code);
    await user.keyboard('{Control>}{Enter}{/Control}');
    await screen.findByRole('heading', { level: 2, name: '¡Pasan las cinco pruebas!' });
    const consola = screen.getByRole('region', { name: 'Consola' });
    expect(consola).toHaveTextContent(`Prueba 1, ${name}(`);
    expect(consola).toHaveTextContent(`Prueba 5, ${name}(`);
    expect(within(consola).getAllByText(`mirando ${C.params.javascript.length}`)).toHaveLength(5);
  });

  it('pasada la medianoche con la pantalla abierta, el reto de ayer pasa sin XP y lleva al de hoy', async () => {
    today(DAY, 23, 59);
    seedProgress();
    const user = userEvent.setup();
    renderApp('#reto-codigo');
    await screen.findByRole('heading', { level: 1, name: 'Reto de código' });
    vi.setSystemTime(new Date(2026, 11, 24, 0, 1));
    await replaceCode(user, C.solutions.javascript);
    await user.keyboard('{Control>}{Enter}{/Control}');
    await screen.findByRole('heading', { level: 2, name: '¡Pasan las cinco pruebas!' });
    expect(screen.getByText('Pero ya es otro día: este reto era el de ayer y no suma XP. Hoy hay otro.')).toBeInTheDocument();
    expect(savedProgress().codeDay).toBeUndefined();
    expect(savedProgress().codeDays).toEqual([DAY]);
    expect(savedProgress().xp).toBe(0);
    await user.click(screen.getByRole('button', { name: 'Ver el reto de hoy' }));
    const next = DAILY_CODE[dailyCodeIndex(addDays(DAY, 1), DAILY_CODE.length)];
    expect(await screen.findByRole('heading', { level: 2, name: next.title })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('heading', { level: 1, name: 'Reto de código' })).toHaveFocus());
    expect(editor()).toHaveValue(dailyCodeStart(next, 'javascript'));
  });

  it('el lenguaje se elige con las flechas, cada uno con su borrador, y queda elegido', async () => {
    today(DAY);
    seedProgress();
    const user = userEvent.setup();
    const { unmount } = renderApp('#reto-codigo');
    await screen.findByRole('heading', { level: 1, name: 'Reto de código' });
    const group = screen.getByRole('group', { name: 'Lenguaje' });
    const js = within(group).getByRole('radio', { name: 'JavaScript' });
    expect(js).toBeChecked();
    await replaceCode(user, '// mi borrador\n');
    await user.click(js);
    await user.keyboard('{ArrowRight}');
    expect(within(group).getByRole('radio', { name: 'Python' })).toBeChecked();
    expect(editor()).toHaveValue(dailyCodeStart(C, 'python'));
    expect(screen.getByText(C.names.python, { selector: 'code' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Ahora en Python.');
    expect(await axeViolations()).toEqual([]);
    await user.keyboard('{ArrowLeft}');
    expect(editor()).toHaveValue('// mi borrador\n');
    await user.keyboard('{ArrowRight}');
    unmount();

    renderApp('#reto-codigo');
    await screen.findByRole('heading', { level: 1, name: 'Reto de código' });
    expect(screen.getByRole('radio', { name: 'Python' })).toBeChecked();
  });

  it('con el reto del día ya hecho, suma «Código ✓» al texto guardado para compartir', async () => {
    today(DAY);
    seedProgress({ challengeDay: DAY });
    saveDailyShare(DAY, 'Reto del día 23/12 · Vim: 4 teclas (par 5)');
    const user = userEvent.setup();
    renderApp('#reto-codigo');
    await screen.findByRole('heading', { level: 1, name: 'Reto de código' });
    await replaceCode(user, C.solutions.javascript);
    await user.keyboard('{Control>}{Enter}{/Control}');
    await screen.findByRole('heading', { level: 2, name: '¡Pasan las cinco pruebas!' });
    expect(loadDailyShare(DAY)).toBe('Reto del día 23/12 · Vim: 4 teclas (par 5) · Código ✓');
    expect(screen.queryByRole('link', { name: 'Jugar el reto del día' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Volver a Práctica' })).toHaveAttribute('href', '#practica');

    // En Práctica, la tarjeta del reto lo da por resuelto y muestra el texto con la línea nueva.
    window.location.hash = '#practica';
    const card = await screen.findByRole('region', { name: 'Reto del día' });
    expect(within(card).getByText('Reto del día 23/12 · Vim: 4 teclas (par 5) · Código ✓')).toBeInTheDocument();
    expect(card).toHaveTextContent('Reto de código: resuelto hoy.');
  });

  it('la tarjeta del reto lo ofrece como opcional, y el reto ya hecho invita a hacerlo', async () => {
    today(DAY);
    seedProgress();
    const { unmount } = renderApp('#practica');
    const card = await screen.findByRole('region', { name: 'Reto del día' });
    expect(within(card).getByRole('link', { name: 'el reto de código' })).toHaveAttribute('href', '#reto-codigo');
    expect(card).toHaveTextContent(`Opcional: el reto de código, una función con cinco pruebas en JavaScript o Python (+${DAILY_XP} XP).`);
    expect(await axeViolations()).toEqual([]);
    unmount();

    seedProgress({ challengeDay: DAY });
    renderApp('#reto');
    expect(await screen.findByRole('heading', { level: 1, name: 'Ya hiciste el reto de hoy' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Resuelve el reto de código' })).toHaveAttribute('href', '#reto-codigo');
  });

  it('desde «Días anteriores» se juega el de otro día: queda marcado, sin XP ni racha', async () => {
    today(DAY);
    seedProgress({ codeDay: '2026-12-21' });
    const user = userEvent.setup();
    renderApp('#reto-codigo');
    await screen.findByRole('heading', { level: 1, name: 'Reto de código' });
    const summary = () => screen.getByText('Días anteriores', { selector: 'summary span' }).closest('summary')!;
    expect(summary()).toHaveTextContent('1 de 30 resueltos');
    await user.click(summary());
    const list = () => screen.getByRole('list', { name: 'Días anteriores' });
    expect(within(list()).getAllByRole('listitem')).toHaveLength(30);
    expect(within(list()).getAllByRole('listitem')[1]).toHaveTextContent('21 de diciembreResuelto');
    expect(await axeViolations()).toEqual([]);

    const old = DAILY_CODE[dailyCodeIndex('2026-12-20', DAILY_CODE.length)];
    within(list()).getByRole('link', { name: old.title }).focus();
    await user.keyboard('{Enter}');
    const title = await screen.findByRole('heading', { level: 1, name: 'Reto de código del 20 de diciembre' });
    await waitFor(() => expect(title).toHaveFocus());
    expect(window.location.hash).toBe('#reto-codigo-2026-12-20');
    expect(document.title).toBe('Reto de código del 20 de diciembre · Políglota');
    expect(within(list()).getByRole('link', { name: old.title })).toHaveAttribute('aria-current', 'page');
    expect(editor()).toHaveValue(dailyCodeStart(old, 'javascript'));

    const before = savedProgress();
    await replaceCode(user, old.solutions.javascript);
    await user.keyboard('{Control>}{Enter}{/Control}');
    await screen.findByRole('heading', { level: 2, name: '¡Pasan las cinco pruebas!' });
    expect(savedProgress()).toEqual({ ...before, codeDays: ['2026-12-20', '2026-12-21'] });
    expect(within(list()).getAllByRole('listitem')[2]).toHaveTextContent('20 de diciembreResuelto');
    expect(screen.queryByText(/^\+\d+ XP$/)).not.toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);

    await user.click(screen.getByRole('link', { name: 'Ver el reto de hoy' }));
    expect(await screen.findByRole('heading', { level: 2, name: C.title })).toBeInTheDocument();
  });

  it.each(['2026-12-22', DAY])('pasada la medianoche en el enlace de un día (%s), «Ver el reto de hoy» lleva al nuevo', async (day) => {
    today(DAY, 23, 59);
    seedProgress();
    const user = userEvent.setup();
    renderApp(`#reto-codigo-${day}`);
    const c = DAILY_CODE[dailyCodeIndex(day, DAILY_CODE.length)];
    await screen.findByRole('heading', { level: 2, name: c.title });
    vi.setSystemTime(new Date(2026, 11, 24, 0, 1));
    await replaceCode(user, c.solutions.javascript);
    await user.keyboard('{Control>}{Enter}{/Control}');
    await screen.findByRole('heading', { level: 2, name: '¡Pasan las cinco pruebas!' });
    expect(savedProgress()).toMatchObject({ xp: 0, codeDays: [day] });
    await user.click(screen.getByText('Ver el reto de hoy'));
    const next = DAILY_CODE[dailyCodeIndex(addDays(DAY, 1), DAILY_CODE.length)];
    expect(await screen.findByRole('heading', { level: 2, name: next.title })).toBeInTheDocument();
    expect(window.location.hash).toBe('#reto-codigo');
    await waitFor(() => expect(screen.getByRole('heading', { level: 1, name: 'Reto de código' })).toHaveFocus());
  });

  it.each(['2025-12-23', '2026-11-22', '2027-01-05'])('un enlace a un día que no está (%s) lo dice y muestra el de hoy', async (day) => {
    today(DAY);
    seedProgress();
    renderApp(`#reto-codigo-${day}`);
    expect(await screen.findByRole('heading', { level: 2, name: C.title })).toBeInTheDocument();
    expect(screen.getByText(/no está en «Días anteriores»/)).toHaveTextContent(day.startsWith('2026') ? 'del 22 de noviembre no' : `de ${day.slice(0, 4)} no`);
    expect(document.title).toBe('Reto de código · Políglota');
  });
});
