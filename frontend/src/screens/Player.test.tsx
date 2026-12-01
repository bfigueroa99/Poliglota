// @vitest-environment jsdom
// El reproductor desde el lado del jugador: la lección, responder, equivocarse, quedarse sin vidas, salir y
// terminar. Cada prueba usa las teclas y los botones como los usa alguien jugando.

import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { BugExercise, ChoiceExercise, InputExercise } from '../core/types';
import { dayOf } from '../core/game';
import { axeViolations, renderWithGame, savedProgress, seedProgress } from '../test/utils';
import { Player, type PlaySpec } from './Player';

const suma: ChoiceExercise = {
  kind: 'choice',
  prompt: '¿Cuánto es 2 + 2?',
  options: ['3', '4', '5'],
  answer: 1,
  explain: 'Dos más dos son cuatro.',
  hint: 'Cuenta con los dedos.',
  feedback: { '0': 'Te quedaste corto: eso es 2 + 1.' },
};

const guardar: InputExercise = {
  kind: 'input',
  prompt: '¿Qué comando guarda el archivo?',
  answers: [':w'],
  caseSensitive: true,
  explain: '`:w` escribe el archivo en el disco.',
};

function spec(patch: Partial<PlaySpec> = {}): PlaySpec {
  return {
    mode: 'level',
    title: 'Nivel de prueba',
    color: '#3366cc',
    items: [suma, guardar].map((exercise, i) => ({
      exercise,
      key: `vim/prueba/${i}`,
      trackId: 'vim',
      levelId: 'prueba',
      syntax: 'plain' as const,
    })),
    hearts: 3,
    backHref: '#pista-vim',
    backLabel: 'Volver al mapa',
    lesson: { markdown: '### La idea\n\nUna idea por nivel.', syntax: 'plain', trackName: 'Vim', glyph: 'V' },
    level: { trackId: 'vim', levelId: 'prueba', boss: false },
    ...patch,
  };
}

/** Monta el nivel y pasa la lección. */
async function startLevel(patch: Partial<PlaySpec> = {}) {
  seedProgress();
  const user = userEvent.setup();
  renderWithGame(<Player spec={spec(patch)} />);
  await user.click(screen.getByRole('button', { name: 'Empezar' }));
  return user;
}

const option = (name: string) => screen.getByRole('button', { name });
const pressedOptions = () =>
  within(screen.getByRole('group', { name: suma.prompt }))
    .getAllByRole('button')
    .filter((b) => b.getAttribute('aria-pressed') === 'true');

describe('el reproductor de un nivel', () => {
  it('abre con la lección, con el foco en Empezar', async () => {
    seedProgress();
    renderWithGame(<Player spec={spec()} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Nivel de prueba' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'La idea' })).toBeInTheDocument();
    expect(screen.getByText('2 ejercicios · 3 vidas')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Empezar' })).toHaveFocus();
    expect(await axeViolations()).toEqual([]);
  });

  it('un error cuesta una vida, explica esa opción y el ejercicio vuelve al final', async () => {
    const user = await startLevel();
    expect(screen.getByRole('heading', { level: 2, name: suma.prompt })).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Comprobar' })).toBeDisabled();

    await user.click(option('3'));
    await user.click(screen.getByRole('button', { name: 'Comprobar' }));
    expect(screen.getByText('Te quedaste corto: eso es 2 + 1.')).toBeInTheDocument();
    expect(screen.getByText('Dos más dos son cuatro.')).toBeInTheDocument();
    // La correcta ya queda marcada con ✓ entre las opciones; el pie no la repite a la vista, pero el botón para seguir
    // la dice a quien usa lector de pantalla, junto con la explicación.
    expect(screen.getByRole('button', { name: 'Continuar' })).toHaveAccessibleDescription(/Respuesta correcta: 4/);
    expect(screen.getByRole('img', { name: '2 de 3 vidas' })).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);

    // El que sigue es el de escribir; el que salió mal queda para después.
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    await user.type(screen.getByRole('textbox', { name: 'Tu respuesta' }), ':w{Enter}');
    expect(screen.getByRole('progressbar', { name: 'Avance' })).toHaveAttribute('aria-valuetext', '1 de 2 ejercicios');
    await user.click(screen.getByRole('button', { name: 'Continuar' }));

    expect(screen.getByRole('heading', { level: 2, name: suma.prompt })).toBeInTheDocument();
    await user.click(option('4'));
    await user.keyboard('{Enter}');
    // Tras comprobar, la opción dice que era la correcta también a un lector de pantalla, no solo con color.
    expect(screen.getByRole('button', { name: /^4/ })).toHaveAccessibleName(/\(correcta\)$/);
    await user.click(screen.getByRole('button', { name: 'Continuar' }));

    // Terminado: dos estrellas (un error), y el nivel queda guardado.
    expect(screen.getByRole('heading', { level: 1, name: 'Nivel de prueba' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: '2 de 3 estrellas' })).toBeInTheDocument();
    expect(screen.getByText('Perdiste 1 estrella por 1 error.')).toBeInTheDocument();
    // Precisión: 2 aciertos de 3 respuestas; y cuánto duró la partida.
    expect(screen.getByText('67 %').parentElement).toHaveTextContent('67 % de precisión');
    expect(screen.getByText(/de tiempo$/)).toBeInTheDocument();
    // El último nivel de la pista: el botón principal lleva a elegir otra, no repite «Volver al mapa».
    expect(screen.getByRole('link', { name: '¡Pista terminada! Elegir otra' })).toHaveAttribute('href', '#');
    expect(savedProgress().levels['vim/prueba']).toMatchObject({ stars: 2, completions: 1 });
    expect(savedProgress().xp).toBeGreaterThan(0);
    expect(await axeViolations()).toEqual([]);
  });

  it('Enter sobre el botón de salir no comprueba la respuesta: pregunta antes de salir', async () => {
    const user = await startLevel();
    await user.click(option('4'));
    await user.keyboard('{Enter}');
    await user.click(screen.getByRole('button', { name: 'Continuar' }));

    await user.type(screen.getByRole('textbox', { name: 'Tu respuesta' }), ':q');
    const leave = screen.getByRole('button', { name: 'Salir del nivel' });
    leave.focus();
    await user.keyboard('{Enter}');

    const dialog = screen.getByRole('alertdialog', { name: 'Salir del nivel' });
    expect(dialog).toHaveAccessibleDescription('¿Salir del nivel? Perderás lo que llevas de esta partida.');
    expect(screen.getByRole('textbox', { name: 'Tu respuesta' })).toBeEnabled();
    expect(screen.getByRole('img', { name: '3 de 3 vidas' })).toBeInTheDocument();

    // Esc cierra la pregunta y devuelve el foco a donde estaba.
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(leave).toHaveFocus();
    expect(window.location.hash).toBe('');
  });

  it('salir sin haber resuelto nada vuelve al mapa sin preguntar', async () => {
    const user = await startLevel();
    await user.click(screen.getByRole('button', { name: 'Salir del nivel' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(window.location.hash).toBe('#pista-vim');
  });

  it('los números eligen una opción solo con el foco en el ejercicio', async () => {
    const user = await startLevel();
    screen.getByRole('button', { name: 'Lección' }).focus();
    await user.keyboard('1');
    expect(pressedOptions()).toHaveLength(0);

    screen.getByRole('heading', { level: 2, name: suma.prompt }).focus();
    await user.keyboard('2');
    expect(pressedOptions()).toHaveLength(1);
  });

  it('la lección se reabre durante la partida y Esc la cierra', async () => {
    const user = await startLevel();
    await user.click(screen.getByRole('button', { name: 'Lección' }));
    const drawer = screen.getByRole('dialog', { name: 'Lección' });
    expect(within(drawer).getByRole('heading', { name: 'La idea' })).toBeInTheDocument();
    expect(within(drawer).getByRole('button', { name: 'Volver al ejercicio' })).toHaveFocus();
    expect(await axeViolations()).toEqual([]);

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('pedir ayuda la muestra y deja el ejercicio sin estrella limpia', async () => {
    const user = await startLevel();
    await user.click(screen.getByRole('button', { name: /^¿Necesitas ayuda\? \(este ejercicio volverá en el repaso\)$/ }));
    expect(screen.getByText('Ayuda:')).toBeInTheDocument();
    expect(screen.getByText('Cuenta con los dedos.')).toBeInTheDocument();
  });

  it('sin vidas, «Seguir con lo que falta» conserva lo resuelto', async () => {
    const user = await startLevel({ hearts: 1 });
    await user.click(option('4'));
    await user.keyboard('{Enter}');
    await user.click(screen.getByRole('button', { name: 'Continuar' }));

    await user.type(screen.getByRole('textbox', { name: 'Tu respuesta' }), ':q{Enter}');
    expect(screen.getByText('Respuesta correcta:')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ver resultado' }));

    expect(screen.getByRole('heading', { name: 'Te quedaste sin vidas' })).toBeInTheDocument();
    expect(screen.getByText(/Resolviste 1 de 2/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Seguir con lo que falta' })).toHaveFocus();
    expect(await axeViolations()).toEqual([]);

    await user.click(screen.getByRole('button', { name: 'Seguir con lo que falta' }));
    expect(screen.getByRole('heading', { level: 2, name: guardar.prompt })).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Avance' })).toHaveAttribute('aria-valuetext', '1 de 2 ejercicios');
    expect(screen.getByRole('img', { name: '1 de 1 vidas' })).toBeInTheDocument();
  });
});

describe('el reproductor del repaso', () => {
  it('no tiene vidas ni lección, y al terminar dice cuántos salieron a la primera', async () => {
    seedProgress();
    const user = userEvent.setup();
    renderWithGame(<Player spec={spec({ mode: 'review', title: 'Repaso', lesson: undefined, level: undefined, hearts: null })} />);
    expect(screen.queryByRole('img', { name: /vidas/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Lección' })).not.toBeInTheDocument();

    await user.click(option('4'));
    await user.keyboard('{Enter}');
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    await user.type(screen.getByRole('textbox', { name: 'Tu respuesta' }), ':w{Enter}');
    await user.click(screen.getByRole('button', { name: 'Continuar' }));

    expect(screen.getByRole('heading', { level: 1, name: 'Repaso terminado' })).toBeInTheDocument();
    expect(screen.getByText('Todo bien a la primera.')).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });
});

describe('el resultado de un nivel', () => {
  /** Juega el nivel de prueba sin errores, desde un progreso dado. */
  async function playClean(progress: Parameters<typeof seedProgress>[0] = {}) {
    seedProgress(progress);
    const user = userEvent.setup();
    renderWithGame(<Player spec={spec()} />);
    await user.click(screen.getByRole('button', { name: 'Empezar' }));
    await user.click(option('4'));
    await user.keyboard('{Enter}');
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    await user.type(screen.getByRole('textbox', { name: 'Tu respuesta' }), ':w{Enter}');
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
  }

  it('sin Vim ni mecanografía, las tres estrellas no hablan del par; el primer día empieza la racha', async () => {
    await playClean();
    expect(screen.getByText('Tres estrellas: sin errores.')).toBeInTheDocument();
    expect(screen.getByText('¡Empezaste una racha!')).toBeInTheDocument();
  });

  it('subir de rango sin título nuevo no celebra el mismo título', async () => {
    // 50 XP es el rango 1 (Novato); el nivel da 35 y deja el rango 2, que sigue siendo Novato.
    await playClean({ xp: 50 });
    expect(screen.getByText('Subiste a rango 2')).toBeInTheDocument();
  });

  it('subir a un rango con título nuevo lo nombra', async () => {
    await playClean({ xp: 170 });
    expect(screen.getByText('Subiste a rango 3: Aprendiz')).toBeInTheDocument();
  });

  it('repetir el mismo día sin mejorar da 0 XP y explica por qué', async () => {
    const lastAt = `${dayOf(new Date())}T12:00:00.000Z`;
    await playClean({ levels: { 'vim/prueba': { stars: 3, completions: 1, firstAt: lastAt, lastAt } } });
    expect(screen.getByText('Hoy ya lo jugaste: mejora tus estrellas para volver a ganar XP.')).toBeInTheDocument();
  });
});

describe('el conteo de errores encontrados', () => {
  const error: BugExercise = {
    kind: 'bug',
    prompt: '¿Qué línea tiene el error?',
    code: ['let a = 1;', 'let b = ;', 'let c = 3;'],
    answer: 1,
    explain: 'Falta el valor de `b`.',
  };
  const line = (index: number) => screen.getByRole('button', { name: new RegExp(`^Línea\\s*${index + 1}`) });
  const bugSpec = (patch: Partial<PlaySpec>): PlaySpec =>
    spec({
      items: [error, suma].map((exercise, i) => ({ exercise, key: `vim/prueba/${i}`, trackId: 'vim', levelId: 'prueba', syntax: 'plain' as const })),
      ...patch,
    });

  /** Resuelve el de la línea (a la primera si `firstPick` es la línea buena) y luego el de opciones sin errores. */
  async function play(patch: Partial<PlaySpec>, firstPick: number) {
    seedProgress();
    const user = userEvent.setup();
    renderWithGame(<Player spec={bugSpec(patch)} />);
    if (patch.lesson !== undefined || patch.mode === undefined) await user.click(screen.getByRole('button', { name: 'Empezar' }));
    await user.click(line(firstPick));
    await user.keyboard('{Enter}');
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    if (firstPick !== error.answer) {
      // Equivocado: el ejercicio vuelve al final; se pasa el de opciones y luego se acierta la línea buena.
      await user.click(option('4'));
      await user.keyboard('{Enter}');
      await user.click(screen.getByRole('button', { name: 'Continuar' }));
      await user.click(line(error.answer));
      await user.keyboard('{Enter}');
    } else {
      await user.click(option('4'));
      await user.keyboard('{Enter}');
    }
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
  }

  it('en un nivel, el error encontrado a la primera suma uno', async () => {
    await play({}, error.answer);
    expect(savedProgress().counts).toEqual({ review: 0, bugs: 1 });
  });

  it('en un nivel, el error que costó un intento no suma', async () => {
    await play({}, 0);
    expect(savedProgress().counts).toBeUndefined();
  });

  it('en una práctica, el error encontrado a la primera suma uno y el repaso no', async () => {
    await play({ mode: 'practice', title: 'Práctica', lesson: undefined, level: undefined, hearts: null }, error.answer);
    expect(savedProgress().counts).toEqual({ review: 0, bugs: 1 });
  });

  it('en un repaso, el error fallado no suma pero los aciertos sí', async () => {
    await play({ mode: 'review', title: 'Repaso', lesson: undefined, level: undefined, hearts: null }, 0);
    expect(savedProgress().counts).toEqual({ review: 1, bugs: 0 });
  });
});
