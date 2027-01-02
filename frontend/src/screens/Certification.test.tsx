// @vitest-environment jsdom
// La certificación desde el lado del jugador: los requisitos con su estado, el examen (sin ayudas, cada pregunta una
// vez, la nota al final), el reclamo con el nombre y el compromiso de honestidad, el certificado (sin cuenta y con
// cuenta, con su código) y la página pública para comprobarlo, con el servidor simulado.

import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { BUNDLED_TRACKS, loadBundledTrack } from '../content';
import { examWorlds, LEVEL_SINCE, WORLD_SINCE } from '../core/certification';
import { EXAM_PASS, EXAM_SIZE } from '../core/exams';
import { dayOf, type Progress } from '../core/game';
import { exerciseKey } from '../core/review';
import type { ChoiceExercise, Track } from '../core/types';
import { axeViolations, network, renderApp, renderWithGame, savedProgress, seedProgress } from '../test/utils';
import { withoutDates } from '../test/since';
import { SERVER_WAIT_MS } from '../state';
import { Inline } from '../ui/Markdown';
import { Player, type PlaySpec } from './Player';

// Mediodía UTC del 15: el mismo mes en cualquier zona horaria. El día, no: de UTC-12 a UTC+14 hay 26 horas, y en
// Kiritimati (UTC+14) ya es el 16.
const ISO = '2026-12-15T12:00:00.000Z';
const C = BUNDLED_TRACKS.find((t) => t.id === 'c')!;
const allLevels = (): Progress['levels'] =>
  Object.fromEntries(C.worlds.flatMap((w) => w.levels).map((l) => [`c/${l.id}`, { stars: 3, completions: 1, firstAt: ISO, lastAt: ISO }]));
const passedExam = { c: { best: 19, total: 20, lastDay: '2026-12-15', passedAt: ISO } };
// Lo que pide «todos los niveles» se prueba en Go: una pista sin talleres y sin mundos que esperen su fecha
// (`WORLD_SINCE`). C ya no sirve para eso: su cuarto mundo lleva `since` y no siempre se pide (#307).
const GO = BUNDLED_TRACKS.find((t) => t.id === 'go')!;
const GO_LEVELS = GO.worlds.flatMap((w) => w.levels);
const allGoLevels = (): Progress['levels'] =>
  Object.fromEntries(GO_LEVELS.map((l) => [`go/${l.id}`, { stars: 3, completions: 1, firstAt: ISO, lastAt: ISO }]));
const passedGoExam = { go: { best: 19, total: 20, lastDay: '2026-12-15', passedAt: ISO } };

const step = (name: string) => screen.getByRole('listitem', { name: new RegExp(`^${name}`) });

describe('los requisitos de una certificación', () => {
  it('Go no tiene mundos sin fecha: es la pista de las pruebas de «todos los niveles»', () => {
    expect(Object.keys(WORLD_SINCE).filter((k) => k.startsWith('go/'))).toEqual([]);
    expect(Object.keys(LEVEL_SINCE).filter((k) => k.startsWith('go/'))).toEqual([]);
  });

  it('sin nada hecho, cada requisito dice qué falta y el examen todavía no se abre', async () => {
    seedProgress();
    renderApp('#certificacion-go');
    expect(screen.getByRole('heading', { level: 1, name: 'Certificación de Go' })).toBeInTheDocument();
    expect(within(step('Todos los niveles')).getByText(new RegExp(`0 de ${GO_LEVELS.length} niveles terminados`))).toBeInTheDocument();
    expect(within(step('Todos los niveles')).getByRole('heading')).toHaveTextContent('Todos los niveles: pendiente');
    expect(within(step('Todos los niveles')).getByRole('link', { name: 'Ir al mapa de Go' })).toHaveAttribute('href', '#pista-go');
    expect(within(step('El examen')).getByText('Se abre cuando termines lo de arriba.')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Rendir el examen' })).not.toBeInTheDocument();
    // Go no tiene talleres: no pide proyectos.
    expect(screen.queryByText(/Los proyectos/)).not.toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });

  it('JavaScript pide además sus talleres y labs, con un enlace a cada uno que falta', () => {
    seedProgress();
    renderApp('#certificacion-javascript');
    const projects = step('Los proyectos: talleres y labs');
    expect(within(projects).getByText('0 de 4 proyectos terminados.')).toBeInTheDocument();
    expect(within(projects).getByRole('link', { name: 'Taller: Bitácora de a bordo' })).toHaveAttribute('href', '#taller-bitacora-de-a-bordo');
    expect(within(projects).getByRole('link', { name: 'Lab: Raciones del viaje' })).toBeInTheDocument();
  });

  it('con todos los niveles, el examen se abre; reprobado hoy, vuelve mañana', () => {
    seedProgress({ levels: allGoLevels() });
    const first = renderApp('#certificacion-go');
    expect(within(step('Todos los niveles')).getByRole('heading')).toHaveTextContent('Todos los niveles: listo');
    expect(screen.getByRole('link', { name: 'Rendir el examen' })).toHaveAttribute('href', '#examen-go');
    first.unmount();

    seedProgress({ levels: allGoLevels(), exams: { go: { best: 12, total: 20, lastDay: dayOf(new Date()) } } });
    renderApp('#certificacion-go');
    expect(within(step('El examen')).getByText(/Lo rendiste hoy \(mejor nota: 12 de 20\)\. Puedes volver a rendirlo mañana/)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Rendir el examen' })).not.toBeInTheDocument();
  });

  it('el mapa de la pista dice qué falta y lleva a la certificación', () => {
    seedProgress({ levels: allLevels() });
    renderApp('#pista-c');
    expect(screen.getByRole('link', { name: /Certificación de C · Todo listo: rinde el examen/ })).toHaveAttribute('href', '#certificacion-c');
  });
});

describe('el examen', () => {
  const pregunta = (n: number): ChoiceExercise => ({
    kind: 'choice',
    prompt: `¿Cuánto es ${n} + ${n}?`,
    options: [String(n * 2), String(n * 2 + 1)],
    answer: 0,
    explain: 'Sumar.',
    hint: 'Cuenta con los dedos.',
  });
  const spec = (pass: number): PlaySpec => ({
    mode: 'exam',
    title: 'Examen de C',
    color: '#336699',
    items: [1, 2].map((n) => ({ exercise: pregunta(n), key: `c/printf-y-tipos/0000000${n}`, trackId: 'c', levelId: 'printf-y-tipos', syntax: 'c' as const })),
    hearts: null,
    backHref: '#certificacion-c',
    backLabel: 'Volver a la certificación',
    exam: { trackId: 'c', trackName: 'C', pass, worlds: examWorlds(C) },
  });

  it('sin ayudas, la equivocada no vuelve y al final dice la nota; sin la nota, no aprueba', async () => {
    seedProgress({ levels: allLevels() });
    const user = userEvent.setup();
    renderWithGame(<Player spec={spec(2)} />);
    expect(screen.getByText(/2 de 2 para aprobar/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /¿Necesitas ayuda\?/ })).not.toBeInTheDocument();
    // Un examen es una prueba seria: la mascota no acompaña la consigna.
    expect(document.querySelector('.exercise-coach')).toBeNull();
    await user.click(screen.getByRole('button', { name: '3' }));
    await user.click(screen.getByRole('button', { name: 'Comprobar' }));
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    // La segunda pregunta, no la primera de nuevo.
    expect(screen.getByRole('heading', { name: '¿Cuánto es 2 + 2?' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '4' }));
    await user.click(screen.getByRole('button', { name: 'Comprobar' }));
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Esta vez no alcanzó' })).toBeInTheDocument();
    expect(screen.getByText(/de 2 bien \(para aprobar, 2\)/)).toHaveTextContent('1 de 2 bien (para aprobar, 2)');
    expect(savedProgress().exams?.c).toEqual({ best: 1, total: 2, lastDay: dayOf(new Date()) });
    // Lo que salió mal entra al repaso.
    expect(Object.keys(savedProgress().review ?? {})).toEqual(['c/printf-y-tipos/00000001']);
    expect(await axeViolations()).toEqual([]);
  });

  it('con la nota, aprueba y lleva a reclamar el certificado', async () => {
    seedProgress({ levels: allLevels() });
    const user = userEvent.setup();
    renderWithGame(<Player spec={spec(1)} />);
    for (const answer of ['2', '4']) {
      await user.click(screen.getByRole('button', { name: answer }));
      await user.click(screen.getByRole('button', { name: 'Comprobar' }));
      await user.click(screen.getByRole('button', { name: 'Continuar' }));
    }
    expect(screen.getByRole('heading', { level: 1, name: '¡Aprobaste el examen!' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Reclamar el certificado' })).toHaveAttribute('href', '#certificacion-c');
    expect(savedProgress().exams?.c?.passedAt).toBeTruthy();
  });

  it('cada pregunta lleva la clave de su ejercicio, y cambia con la pregunta (#500)', async () => {
    seedProgress({ levels: allLevels() });
    const user = userEvent.setup();
    renderWithGame(<Player spec={spec(1)} />);
    // La clave va en la pregunta que se ve: la sección de la consigna.
    const claveDe = (consigna: string) => screen.getByRole('heading', { level: 2, name: consigna }).closest('section')?.getAttribute('data-ejercicio');
    expect(claveDe('¿Cuánto es 1 + 1?')).toBe('c/printf-y-tipos/00000001');
    await user.click(screen.getByRole('button', { name: '2' }));
    await user.click(screen.getByRole('button', { name: 'Comprobar' }));
    // Con la corrección a la vista sigue siendo la misma pregunta.
    expect(claveDe('¿Cuánto es 1 + 1?')).toBe('c/printf-y-tipos/00000001');
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(claveDe('¿Cuánto es 2 + 2?')).toBe('c/printf-y-tipos/00000002');
    expect(await axeViolations()).toEqual([]);
  });

  it('reprobado hoy, un examen abierto antes en otra pestaña no cuenta aunque saque la nota', async () => {
    const failed = { c: { best: 1, total: 2, lastDay: dayOf(new Date()) } };
    seedProgress({ levels: allLevels(), exams: failed });
    const user = userEvent.setup();
    renderWithGame(<Player spec={spec(1)} />);
    for (const answer of ['2', '4']) {
      await user.click(screen.getByRole('button', { name: answer }));
      await user.click(screen.getByRole('button', { name: 'Comprobar' }));
      await user.click(screen.getByRole('button', { name: 'Continuar' }));
    }
    expect(screen.getByRole('heading', { level: 1, name: 'Este intento no cuenta' })).toBeInTheDocument();
    expect(screen.getByText(/Ya rendiste este examen hoy/)).toHaveTextContent('mañana puedes volver a rendirlo');
    expect(screen.queryByText('¡Aprobaste el examen!')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Reclamar el certificado' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Volver a la certificación' })).toHaveAttribute('href', '#certificacion-c');
    expect(savedProgress().exams).toEqual(failed);
    expect(await axeViolations()).toEqual([]);
  });

  // Dos preguntas de «Fundamentos» y dos de «Memoria», alternadas: el desglose las junta por mundo (#413).
  const porMundo = (pass: number): PlaySpec => ({
    ...spec(pass),
    items: [1, 2, 3, 4].map((n) => {
      const levelId = n % 2 ? 'printf-y-tipos' : 'arreglos-y-strings';
      return { exercise: pregunta(n), key: `c/${levelId}/0000000${n}`, trackId: 'c', levelId, syntax: 'c' as const };
    }),
  });
  const responder = async (user: ReturnType<typeof userEvent.setup>, answers: string[]) => {
    for (const answer of answers) {
      await user.click(screen.getByRole('button', { name: answer }));
      await user.click(screen.getByRole('button', { name: 'Comprobar' }));
      await user.click(screen.getByRole('button', { name: 'Continuar' }));
    }
  };

  it('reprobado, dice cómo le fue a cada mundo, del más flojo al mejor, y lleva a practicar el más flojo', async () => {
    seedProgress({ levels: allLevels() });
    const user = userEvent.setup();
    renderWithGame(<Player spec={porMundo(4)} />);
    // Fundamentos (1 + 1, 3 + 3) bien; Memoria (2 + 2 mal, 4 + 4 bien).
    await responder(user, ['2', '5', '6', '8']);
    expect(screen.getByRole('heading', { level: 1, name: 'Esta vez no alcanzó' })).toBeInTheDocument();
    const list = screen.getByRole('list', { name: 'Cómo te fue en cada mundo' });
    const rows = within(list).getAllByRole('listitem');
    // Cada fila dice solo el mundo y la nota: ni las opciones ni la respuesta de sus preguntas (el examen se vuelve a
    // rendir). La de «Memoria» trae además su enlace.
    expect(rows.map((r) => r.textContent)).toEqual(['Memoria: 1 de 2Practicar Memoria', 'Fundamentos: 2 de 2']);
    // El enlace es la práctica de ese mundo en el mapa (la del final de «Memoria», el segundo).
    expect(within(rows[0]).getByRole('link', { name: 'Practicar Memoria' })).toHaveAttribute('href', '#practica-c--1');
    expect(within(rows[1]).queryByRole('link')).not.toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });

  it('un intento que no cuenta (ya reprobado hoy) igual dice qué mundo practicar', async () => {
    const failed = { c: { best: 1, total: 4, lastDay: dayOf(new Date()) } };
    seedProgress({ levels: allLevels(), exams: failed });
    const user = userEvent.setup();
    renderWithGame(<Player spec={porMundo(4)} />);
    await responder(user, ['2', '5', '6', '8']);
    expect(screen.getByRole('heading', { level: 1, name: 'Este intento no cuenta' })).toBeInTheDocument();
    const list = screen.getByRole('list', { name: 'Cómo te fue en cada mundo' });
    expect(within(list).getByRole('link', { name: 'Practicar Memoria' })).toHaveAttribute('href', '#practica-c--1');
    expect(savedProgress().exams).toEqual(failed);
  });

  it('aprobado, el desglose sigue, pero sin enlace a practicar', async () => {
    seedProgress({ levels: allLevels() });
    const user = userEvent.setup();
    renderWithGame(<Player spec={porMundo(3)} />);
    await responder(user, ['2', '5', '6', '8']);
    expect(screen.getByRole('heading', { level: 1, name: '¡Aprobaste el examen!' })).toBeInTheDocument();
    const list = screen.getByRole('list', { name: 'Cómo te fue en cada mundo' });
    expect(within(list).getAllByRole('listitem').map((r) => r.textContent)).toEqual(['Memoria: 1 de 2', 'Fundamentos: 2 de 2']);
    expect(within(list).queryByRole('link')).not.toBeInTheDocument();
  });

  it('en la app, el examen de la pista tiene 20 preguntas; cerrado, lo dice', async () => {
    seedProgress({ levels: allLevels() });
    const open = renderApp('#examen-c');
    expect(await screen.findByRole('progressbar', { name: 'Avance' })).toHaveAttribute('aria-valuetext', `0 de ${EXAM_SIZE} preguntas`);
    expect(screen.getByText(new RegExp(`${EXAM_PASS} de ${EXAM_SIZE} para aprobar`))).toBeInTheDocument();
    // La pregunta en pantalla lleva la clave (exerciseKey) de un ejercicio de C, y es ese el que se ve: su consigna.
    const consigna = screen.getByRole('heading', { level: 2 });
    const clave = consigna.closest('section')?.getAttribute('data-ejercicio');
    const full = (await loadBundledTrack('c')) as Track;
    const porClave = new Map(full.worlds.flatMap((w) => w.levels.flatMap((l) => l.exercises.map((ex) => [exerciseKey('c', l.id, ex), ex] as const))));
    const ej = porClave.get(clave ?? '');
    expect(ej, `la clave ${clave} no es de ningún ejercicio de C`).toBeDefined();
    // axe antes de dibujar la consigna de referencia, que queda fuera de los landmarks de la app.
    expect(await axeViolations()).toEqual([]);
    const referencia = render(<Inline text={ej!.prompt} />);
    expect(consigna.textContent).toBe(referencia.container.textContent);
    referencia.unmount();
    open.unmount();

    seedProgress();
    renderApp('#examen-c');
    expect(await screen.findByRole('heading', { level: 1, name: 'El examen no está abierto' })).toBeInTheDocument();
  });
});

describe('el examen con cuenta: antes de cerrarlo trae el progreso del servidor (#119)', () => {
  const pregunta = (n: number): ChoiceExercise => ({
    kind: 'choice',
    prompt: `¿Cuánto es ${n} + ${n}?`,
    options: [String(n * 2), String(n * 2 + 1)],
    answer: 0,
    explain: 'Sumar.',
    hint: 'Cuenta con los dedos.',
  });
  const spec: PlaySpec = {
    mode: 'exam',
    title: 'Examen de C',
    color: '#336699',
    items: [1, 2].map((n) => ({ exercise: pregunta(n), key: `c/printf-y-tipos/0000000${n}`, trackId: 'c', levelId: 'printf-y-tipos', syntax: 'c' as const })),
    hearts: null,
    backHref: '#certificacion-c',
    backLabel: 'Volver a la certificación',
    exam: { trackId: 'c', trackName: 'C', pass: 2, worlds: examWorlds(C) },
  };
  /** El servidor de una cuenta, con el progreso que guarda (se puede cambiar a mitad del examen: otro dispositivo). */
  const account = (start: Progress) => {
    const server = { progress: start };
    network.routes = {
      'GET auth/me/': () => ({ status: 200, json: { user: { username: 'ada' } } }),
      'GET csrf/': () => ({ status: 204 }),
      'GET tracks/?summary=1': () => ({ status: 200, json: { tracks: BUNDLED_TRACKS } }),
      'GET progress/': () => ({ status: 200, json: { progress: server.progress, updated_at: ISO } }),
      'PUT progress/': (body) => {
        server.progress = (body as { progress: Progress }).progress;
        return { status: 200, json: { progress: server.progress, updated_at: ISO } };
      },
    };
    return server;
  };
  const answer = async (answers: string[]) => {
    const user = userEvent.setup();
    for (const a of answers) {
      await user.click(screen.getByRole('button', { name: a }));
      await user.click(screen.getByRole('button', { name: 'Comprobar' }));
      await user.click(screen.getByRole('button', { name: 'Continuar' }));
    }
  };
  const gets = () => network.calls.filter((c) => c.method === 'GET' && c.path === 'progress/').length;

  it('reprobado hoy en otro dispositivo que este no vio: el intento de aquí no cuenta aunque saque la nota', async () => {
    const local = seedProgress({ levels: allLevels() });
    const server = account(local);
    renderWithGame(<Player spec={spec} />);
    await waitFor(() => expect(gets()).toBe(1));
    // Mientras se rinde aquí, el teléfono reprueba y lo sube.
    const failed = { c: { best: 1, total: 2, lastDay: dayOf(new Date()) } };
    server.progress = { ...local, exams: failed };
    await answer(['2', '4']);
    expect(await screen.findByRole('heading', { level: 1, name: 'Este intento no cuenta' })).toBeInTheDocument();
    expect(screen.getByText(/Ya rendiste este examen hoy/)).toHaveTextContent('en otro dispositivo');
    expect(screen.queryByRole('link', { name: 'Reclamar el certificado' })).not.toBeInTheDocument();
    expect(gets()).toBe(2);
    expect(savedProgress().exams).toEqual(failed);
    expect(network.unhandled).toEqual([]);
    expect(await axeViolations()).toEqual([]);
  });

  it('aprobado hoy en otro dispositivo: reprobar aquí no le quita el aprobado ni le da otra vez su XP', async () => {
    const local = seedProgress({ levels: allLevels() });
    const server = account(local);
    renderWithGame(<Player spec={spec} />);
    await waitFor(() => expect(gets()).toBe(1));
    const passedAt = new Date().toISOString();
    server.progress = { ...local, exams: { c: { best: 2, total: 2, lastDay: dayOf(new Date()), passedAt } } };
    await answer(['3', '4']);
    await screen.findByRole('heading', { level: 1 });
    expect(savedProgress().exams?.c).toEqual({ best: 2, total: 2, lastDay: dayOf(new Date()), passedAt });
  });

  it('sin red al cerrar, el examen se cierra con lo que hay en este dispositivo', async () => {
    const local = seedProgress({ levels: allLevels() });
    account(local);
    renderWithGame(<Player spec={spec} />);
    await waitFor(() => expect(gets()).toBe(1));
    // Se cae la conexión: el pedido falla como falla `fetch` sin red.
    network.routes!['GET progress/'] = () => {
      throw new TypeError('Failed to fetch');
    };
    await answer(['2', '4']);
    expect(await screen.findByRole('heading', { level: 1, name: '¡Aprobaste el examen!' })).toBeInTheDocument();
    expect(gets()).toBe(2);
    expect(savedProgress().exams?.c?.passedAt).toBeTruthy();
  });

  /** El `GET progress/` del cierre queda esperando hasta que la prueba lo suelta. */
  const hold = (server: { progress: Progress }) => {
    let release: () => void = () => {};
    const answered = new Promise<void>((r) => {
      release = r;
    });
    network.routes!['GET progress/'] = async () => {
      await answered;
      return { status: 200, json: { progress: server.progress, updated_at: ISO } };
    };
    return () => release();
  };

  it('mientras espera al servidor lo dice en la página con un aviso de estado, y no se cierra dos veces', async () => {
    const local = seedProgress({ levels: allLevels() });
    const server = account(local);
    renderWithGame(<Player spec={spec} />);
    await waitFor(() => expect(gets()).toBe(1));
    const release = hold(server);
    const user = userEvent.setup();
    await answer(['2']);
    await user.click(screen.getByRole('button', { name: '4' }));
    await user.click(screen.getByRole('button', { name: 'Comprobar' }));
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    // Como «Entrando…» en el perfil: un aviso de estado que se lee en la página (no solo el lector), y el botón conserva
    // su nombre, en espera.
    const note = await screen.findByText('Cerrando el examen…');
    expect(note).toHaveAttribute('role', 'status');
    expect(note).not.toHaveClass('sr-only');
    const closing = screen.getByRole('button', { name: 'Continuar' });
    expect(closing).toHaveAttribute('aria-disabled', 'true');
    expect(closing).toHaveFocus();
    expect(await axeViolations()).toEqual([]);
    await user.click(closing);
    expect(gets()).toBe(2);
    release();
    expect(await screen.findByRole('heading', { level: 1, name: '¡Aprobaste el examen!' })).toBeInTheDocument();
  });

  it('lo que guardó otra pestaña mientras espera al servidor no se pierde al cerrar', async () => {
    const local = seedProgress({ levels: allLevels() });
    const server = account(local);
    renderWithGame(<Player spec={spec} />);
    await waitFor(() => expect(gets()).toBe(1));
    const release = hold(server);
    await answer(['2', '4']);
    await screen.findByText('Cerrando el examen…');
    // Otra pestaña guarda su progreso (con más XP) mientras este espera.
    const other = { ...savedProgress(), xp: 5000 };
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: 'poliglota:progreso:v1', newValue: JSON.stringify(other), storageArea: localStorage }));
    });
    release();
    expect(await screen.findByRole('heading', { level: 1, name: '¡Aprobaste el examen!' })).toBeInTheDocument();
    await waitFor(() => expect(savedProgress().xp).toBeGreaterThan(5000));
    expect(savedProgress().exams?.c?.passedAt).toBeTruthy();
  });

  it('si el servidor no contesta a tiempo, cierra con lo de este dispositivo', async () => {
    const local = seedProgress({ levels: allLevels() });
    const server = account(local);
    renderWithGame(<Player spec={spec} />);
    await waitFor(() => expect(gets()).toBe(1));
    hold(server);
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      await answer(['2', '4']);
      await screen.findByText('Cerrando el examen…');
      await act(async () => {
        await vi.advanceTimersByTimeAsync(SERVER_WAIT_MS);
      });
      expect(await screen.findByRole('heading', { level: 1, name: '¡Aprobaste el examen!' })).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('sin cuenta no le pide nada al servidor: cierra con lo de este dispositivo', async () => {
    seedProgress({ levels: allLevels() });
    network.routes = {
      'GET auth/me/': () => ({ status: 200, json: { user: null } }),
      'GET csrf/': () => ({ status: 204 }),
      'GET tracks/?summary=1': () => ({ status: 200, json: { tracks: BUNDLED_TRACKS } }),
    };
    renderWithGame(<Player spec={spec} />);
    await waitFor(() => expect(network.calls.some((c) => c.path === 'auth/me/')).toBe(true));
    await answer(['2', '4']);
    expect(await screen.findByRole('heading', { level: 1, name: '¡Aprobaste el examen!' })).toBeInTheDocument();
    expect(gets()).toBe(0);
    expect(network.unhandled).toEqual([]);
  });
});

describe('reclamar el certificado', () => {
  it('pide un nombre y el compromiso de honestidad; reclamado, queda en el progreso con el logro', async () => {
    seedProgress({ levels: allLevels(), exams: passedExam });
    const user = userEvent.setup();
    renderApp('#certificacion-c');
    const claim = screen.getByRole('button', { name: 'Reclamar el certificado' });
    await user.click(claim);
    expect(screen.getByRole('alert')).toHaveTextContent('Escribe el nombre que va en el certificado');
    await user.type(screen.getByLabelText('El nombre que va en el certificado'), '  Ada   Lovelace ');
    await user.click(claim);
    expect(screen.getByRole('alert')).toHaveTextContent('marca el compromiso de honestidad');
    await user.click(screen.getByRole('checkbox', { name: /Compromiso de honestidad/ }));
    expect(await axeViolations()).toEqual([]);
    await user.click(claim);

    expect(savedProgress().certificates?.c).toMatchObject({ name: 'Ada Lovelace' });
    expect(within(step('El certificado')).getByText(/a nombre de/)).toHaveTextContent('a nombre de Ada Lovelace');
    expect(screen.getByRole('link', { name: 'Ver el certificado' })).toHaveAttribute('href', '#certificado-c');
    expect(screen.getByText('Certificado')).toBeInTheDocument();
  });
});

describe('los niveles que pide, cuando no son todos los de la pista (#254)', () => {
  const BASH = BUNDLED_TRACKS.find((t) => t.id === 'bash')!;
  const old = BASH.worlds.filter((w) => w.id !== 'texto-y-procesos').flatMap((w) => w.levels);
  const levels = Object.fromEntries(old.map((l) => [`bash/${l.id}`, { stars: 3, completions: 1, firstAt: ISO, lastAt: ISO }]));

  it('un mundo que todavía no se publica no se pide: lo dice, sin llamarlos «todos»', () => {
    withoutDates(() => {
      seedProgress({ levels });
      renderApp('#certificacion-bash');
      const lv = step('Los niveles que pide');
      expect(within(lv).getByText(new RegExp(`${old.length} de ${old.length} niveles terminados: los mundos que acaban de llegar todavía no se piden\\.`))).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Rendir el examen' })).toBeInTheDocument();
    });
  });

  it('quien aprobó reclama con los niveles que pedía entonces', () => {
    seedProgress({ levels, exams: { bash: { best: 19, total: 20, lastDay: '2026-12-15', passedAt: ISO } } });
    renderApp('#certificacion-bash');
    expect(within(step('Los niveles que pide')).getByText(/: los que pedía la pista cuando aprobaste el examen\./)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reclamar el certificado' })).toBeInTheDocument();
  });

  it('aprobó y le falta un nivel: ve el mundo con su enlace, sin el formulario que el servidor rechazaría', async () => {
    const missing = GO.worlds[1].levels[1];
    const some = allGoLevels();
    delete some[`go/${missing.id}`];
    seedProgress({ levels: some, exams: passedGoExam });
    renderApp('#certificacion-go');
    const lv = step('Todos los niveles');
    expect(within(lv).getByText(new RegExp(`${GO_LEVELS.length - 1} de ${GO_LEVELS.length} niveles terminados\\.`))).toBeInTheDocument();
    expect(within(lv).getByRole('link', { name: `Mundo: ${GO.worlds[1].title}` })).toHaveAttribute('href', `#nivel-go--${missing.id}`);
    expect(within(lv).getByText(/1 nivel por terminar/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reclamar el certificado' })).not.toBeInTheDocument();
    expect(within(step('El certificado')).getByText('Se reclama cuando termines lo de arriba.')).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });
});

describe('el nombre del certificado, como lo cuenta el servidor', () => {
  it('un solo carácter fuera del plano básico (un emoji) no alcanza: lo dice y no reclama', async () => {
    seedProgress({ levels: allLevels(), exams: passedExam });
    const user = userEvent.setup();
    renderApp('#certificacion-c');
    await user.type(screen.getByLabelText('El nombre que va en el certificado'), '🙂');
    await user.click(screen.getByRole('checkbox', { name: /Compromiso de honestidad/ }));
    await user.click(screen.getByRole('button', { name: 'Reclamar el certificado' }));
    // El servidor cuenta un carácter y lo rechazaría: el progreso con ese reclamo no se podría guardar nunca más.
    expect(screen.getByRole('alert')).toHaveTextContent('Escribe el nombre que va en el certificado: de 2 a 60 caracteres.');
    expect(savedProgress().certificates?.c).toBeUndefined();
  });

  it('caben los 60 caracteres aunque sean emojis (el campo cuenta unidades de UTF-16, dos por emoji)', async () => {
    seedProgress({ levels: allLevels(), exams: passedExam });
    const user = userEvent.setup();
    renderApp('#certificacion-c');
    await user.type(screen.getByLabelText('El nombre que va en el certificado'), '🙂'.repeat(60));
    await user.click(screen.getByRole('checkbox', { name: /Compromiso de honestidad/ }));
    await user.click(screen.getByRole('button', { name: 'Reclamar el certificado' }));
    expect(savedProgress().certificates?.c).toMatchObject({ name: '🙂'.repeat(60) });
  });
});

describe('el certificado', () => {
  const claimed = () => seedProgress({ levels: allLevels(), exams: passedExam, certificates: { c: { at: ISO, name: 'Ada Lovelace' } } });

  it('sin cuenta: el nombre, la pista, la nota y la fecha, para imprimir; y cómo conseguir el enlace', async () => {
    claimed();
    renderApp('#certificado-c');
    const cert = screen.getByRole('article', { name: 'Certificación de C' });
    expect(within(cert).getByText('Ada Lovelace')).toBeInTheDocument();
    expect(within(cert).getByText(/terminó los 9 niveles que pedía la pista C, y aprobó su examen con 19 de 20\./)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Imprimir o guardar como PDF' })).toBeInTheDocument();
    expect(await screen.findByText(/entra a tu cuenta desde el/)).toBeInTheDocument();
    // Sin código no hay URL que comprobar: LinkedIn no tendría a dónde llevar.
    expect(screen.queryByRole('link', { name: /Agregar a LinkedIn/ })).not.toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });

  it('cuenta los proyectos que le pidió: sin los que todavía no se publican (`since: null`), apruebe cuando apruebe', () => {
    withoutDates(() => {
      const PY = BUNDLED_TRACKS.find((t) => t.id === 'python')!;
      const levels = Object.fromEntries(PY.worlds.flatMap((w) => w.levels).map((l) => [`python/${l.id}`, { stars: 3, completions: 1, firstAt: ISO, lastAt: ISO }]));
      const levelCount = Object.keys(levels).length;
      const late = '2027-06-01T12:00:00.000Z';
      seedProgress({ levels, exams: { python: { best: 19, total: 20, lastDay: late.slice(0, 10), passedAt: late } }, certificates: { python: { at: late, name: 'Ada Lovelace' } } });
      renderApp('#certificado-python');
      expect(within(screen.getByRole('article', { name: 'Certificación de Python' })).getByText(new RegExp(`terminó los ${levelCount} niveles de la pista Python y sus 2 proyectos,`))).toBeInTheDocument();
    });
  });

  it('con menos niveles que los de la pista no dice «de la pista»: dice los que pedía (#254)', () => {
    const BASH = BUNDLED_TRACKS.find((t) => t.id === 'bash')!;
    const old = BASH.worlds.filter((w) => w.id !== 'texto-y-procesos').flatMap((w) => w.levels);
    const levels = Object.fromEntries(old.map((l) => [`bash/${l.id}`, { stars: 3, completions: 1, firstAt: ISO, lastAt: ISO }]));
    seedProgress({ levels, exams: { bash: { best: 19, total: 20, lastDay: ISO.slice(0, 10), passedAt: ISO } }, certificates: { bash: { at: ISO, name: 'Ada Lovelace' } } });
    renderApp('#certificado-bash');
    expect(within(screen.getByRole('article', { name: 'Certificación de Bash' })).getByText(new RegExp(`terminó los ${old.length} niveles que pedía la pista Bash, y aprobó`))).toBeInTheDocument();
  });

  it('con cuenta, el servidor le da un código y un enlace para comprobarlo', async () => {
    const stored = claimed();
    network.routes = {
      'GET auth/me/': () => ({ status: 200, json: { user: { username: 'ada' } } }),
      'GET csrf/': () => ({ status: 204 }),
      'GET tracks/?summary=1': () => ({ status: 200, json: { tracks: BUNDLED_TRACKS } }),
      'GET progress/': () => ({ status: 200, json: { progress: stored, updated_at: ISO } }),
      'PUT progress/': (body) => ({ status: 200, json: { progress: (body as { progress: unknown }).progress, updated_at: ISO } }),
      'POST certificates/': () => ({
        status: 201,
        json: { certificate: { code: 'ABCDEFGHJK', name: 'Ada Lovelace', track: 'c', trackName: 'C', issuedAt: ISO } },
      }),
    };
    renderApp('#certificado-c');
    const code = await screen.findByText('ABCDEFGHJK', {});
    expect(code.closest('p')).toHaveTextContent('#verificar-ABCDEFGHJK');
    expect(screen.getByRole('button', { name: 'Copiar el enlace' })).toBeInTheDocument();
    expect(network.calls.find((c) => c.path === 'certificates/')?.body).toEqual({ track: 'c' });
    expect(network.unhandled).toEqual([]);
  });

  it('con el código, un enlace abre el formulario de LinkedIn con la certificación ya llena (#179)', async () => {
    const stored = claimed();
    network.routes = {
      'GET auth/me/': () => ({ status: 200, json: { user: { username: 'ada' } } }),
      'GET csrf/': () => ({ status: 204 }),
      'GET tracks/?summary=1': () => ({ status: 200, json: { tracks: BUNDLED_TRACKS } }),
      'GET progress/': () => ({ status: 200, json: { progress: stored, updated_at: ISO } }),
      'PUT progress/': (body) => ({ status: 200, json: { progress: (body as { progress: unknown }).progress, updated_at: ISO } }),
      'POST certificates/': () => ({
        status: 201,
        json: { certificate: { code: 'ABCDEFGHJK', name: 'Ada Lovelace', track: 'c', trackName: 'C', issuedAt: ISO } },
      }),
    };
    renderApp('#certificado-c');
    const link = await screen.findByRole('link', { name: /Agregar a LinkedIn/ });
    // jsdom junta el texto del lector sin el espacio del inicio del `sr-only`; el navegador lo deja.
    expect(link).toHaveAccessibleName(/^Agregar a LinkedIn ?\(abre LinkedIn en otra pestaña\)$/);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    const url = new URL(link.getAttribute('href')!);
    expect(`${url.origin}${url.pathname}`).toBe('https://www.linkedin.com/profile/add');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      startTask: 'CERTIFICATION_NAME',
      name: 'Certificación de C',
      organizationName: 'Políglota',
      issueYear: '2026',
      issueMonth: '12',
      certUrl: `${window.location.origin}${window.location.pathname}#verificar-ABCDEFGHJK`,
      certId: 'ABCDEFGHJK',
    });
    // Ni el nombre de la persona ni su progreso viajan en el enlace: LinkedIn ya sabe de quién es el perfil.
    expect(link.getAttribute('href')).not.toContain('Ada');
    expect(await axeViolations()).toEqual([]);
  });

  it('sin reclamarlo, lleva a la certificación', () => {
    seedProgress();
    renderApp('#certificado-c');
    expect(screen.getByRole('heading', { level: 1, name: 'Todavía no tienes este certificado' })).toBeInTheDocument();
  });
});

describe('comprobar un certificado', () => {
  it('con un código válido, de quién, de qué pista y desde cuándo', async () => {
    network.routes = {
      'GET auth/me/': () => ({ status: 200, json: { user: null } }),
      'GET csrf/': () => ({ status: 204 }),
      'GET tracks/?summary=1': () => ({ status: 200, json: { tracks: BUNDLED_TRACKS } }),
      'GET certificates/ABCDEFGHJK/': () => ({
        status: 200,
        json: { certificate: { code: 'ABCDEFGHJK', name: 'Ada Lovelace', track: 'c', trackName: 'C', issuedAt: ISO } },
      }),
    };
    seedProgress();
    renderApp('#verificar-ABCDEFGHJK');
    expect(await screen.findByRole('heading', { level: 1, name: 'Certificado válido' })).toBeInTheDocument();
    expect(screen.getByText(/ganó la certificación de/)).toHaveTextContent(/^Ada Lovelace ganó la certificación de C en Políglota el 1[56] de diciembre de 2026\.$/);
    expect(await axeViolations()).toEqual([]);
  });

  it('un código que no existe, o sin servidor, lo dice', async () => {
    network.routes = {
      'GET auth/me/': () => ({ status: 200, json: { user: null } }),
      'GET csrf/': () => ({ status: 204 }),
      'GET tracks/?summary=1': () => ({ status: 200, json: { tracks: BUNDLED_TRACKS } }),
      'GET certificates/ZZZZZZZZZZ/': () => ({ status: 404, json: { error: 'No hay un certificado con ese código.' } }),
    };
    seedProgress();
    const first = renderApp('#verificar-ZZZZZZZZZZ');
    expect(await screen.findByRole('heading', { level: 1, name: 'No encontré ese certificado' })).toBeInTheDocument();
    first.unmount();

    network.routes = null;
    renderApp('#verificar-ZZZZZZZZZZ');
    await waitFor(() => expect(screen.getByRole('heading', { level: 1, name: 'No se puede comprobar ahora' })).toBeInTheDocument());
  });
});
