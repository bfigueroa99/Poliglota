// @vitest-environment jsdom
// El reproductor desde el lado del jugador: la lección, responder, equivocarse, quedarse sin vidas, salir y
// terminar. Cada prueba usa las teclas y los botones como los usa alguien jugando.

import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { BUNDLED_TRACKS } from '../content';
import type { BugExercise, FixExercise, ChoiceExercise, InputExercise } from '../core/types';
import { dayOf, type AppliedResult } from '../core/game';
import { axeViolations, renderWithGame, savedProgress, seedProgress } from '../test/utils';
import { MASCOT_DEFS } from '../ui/mascots';
import { reportUrl } from '../ui/ReportLink';
import { Player, XpGain, wrongTitle, type PlaySpec } from './Player';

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
  await user.click(screen.getByRole('button', { name: 'Ir a los ejercicios' }));
  return user;
}

const option = (name: string) => screen.getByRole('button', { name });
const pressedOptions = () =>
  within(screen.getByRole('group', { name: suma.prompt }))
    .getAllByRole('button')
    .filter((b) => b.getAttribute('aria-pressed') === 'true');

describe('el reproductor de un nivel', () => {
  it('abre con la lección, con el foco en «Ir a los ejercicios»', async () => {
    seedProgress();
    renderWithGame(<Player spec={spec()} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Nivel de prueba' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'La idea' })).toBeInTheDocument();
    expect(screen.getByText('2 ejercicios · 3 vidas')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ir a los ejercicios' })).toHaveFocus();
    expect(await axeViolations()).toEqual([]);
  });

  it('la lección y el cajón de la lección muestran la animación del nivel', async () => {
    const demo = { kind: 'terminal' as const, steps: [{ cmd: 'pwd', out: '/home/ana', say: '`pwd` dice dónde estás.' }, { cmd: 'ls', say: '`ls` lista.' }] };
    seedProgress();
    const user = userEvent.setup();
    renderWithGame(<Player spec={spec({ lesson: { ...spec().lesson!, demo } })} />);
    const figure = screen.getByRole('figure', { name: 'Animación de la lección' });
    expect(within(figure).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['pwd dice dónde estás.', 'ls lista.']);
    expect(screen.getByRole('heading', { name: 'La idea' })).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);

    await user.click(screen.getByRole('button', { name: 'Ir a los ejercicios' }));
    expect(screen.queryByRole('figure')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Lección' }));
    expect(within(screen.getByRole('dialog', { name: 'Lección' })).getByRole('figure', { name: 'Animación de la lección' })).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });

  it('un error cuesta una vida, explica esa opción y el ejercicio vuelve al final', async () => {
    const user = await startLevel();
    expect(screen.getByRole('heading', { level: 2, name: suma.prompt })).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Comprobar' })).toBeDisabled();

    await user.click(option('3'));
    await user.click(screen.getByRole('button', { name: 'Comprobar' }));
    // El título no es un «Esa no» seco: dice qué falló, con calma, y la explicación de abajo dice por qué.
    expect(screen.getByText('Casi: esa no es')).toHaveClass('feedback-title');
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

  it('una respuesta de palabras con el punto final del teclado del teléfono cuenta como acierto', async () => {
    // El doble espacio de iOS y de Gboard escribe «. »: quien juega desde el teléfono manda «negarte. ».
    const verbo: InputExercise = {
      kind: 'input',
      prompt: '¿Qué puedes hacer respecto a participar? Responde con un verbo.',
      answers: ['negarte', 'negarse'],
      explain: 'Puedes negarte a participar.',
    };
    const user = await startLevel({ items: [{ exercise: verbo, key: 'etica/prueba/0', trackId: 'etica-y-profesion', levelId: 'prueba', syntax: 'plain' }] });
    await user.type(screen.getByRole('textbox', { name: 'Tu respuesta' }), 'negarte. {Enter}');
    expect(screen.getByRole('button', { name: 'Continuar' })).toHaveAccessibleDescription(/^¡/);
    expect(screen.getByRole('img', { name: '3 de 3 vidas' })).toBeInTheDocument();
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

  it('la mascota acompaña la consigna y reacciona: contenta, pensando con una respuesta, celebra el acierto', async () => {
    const user = await startLevel();
    const coach = () => document.querySelector('.exercise-coach svg.mascot');
    // Decorativa: el veredicto lo dice el pie con palabras.
    expect(coach()).toHaveAttribute('aria-hidden', 'true');
    expect(coach()).toHaveClass('is-contento', 'mascot-peuco');
    await user.click(option('4'));
    expect(coach()).toHaveClass('is-pensando');
    await user.keyboard('{Enter}');
    expect(coach()).toHaveClass('is-celebrando');
    expect(await axeViolations()).toEqual([]);
  });

  it('con un error, la mascota se sorprende', async () => {
    const user = await startLevel();
    await user.click(option('3'));
    await user.keyboard('{Enter}');
    expect(document.querySelector('.exercise-coach svg.mascot')).toHaveClass('is-sorprendido');
  });

  it('pedir ayuda la muestra y deja el ejercicio sin estrella limpia', async () => {
    const user = await startLevel();
    await user.click(screen.getByRole('button', { name: /^¿Necesitas ayuda\? \(este ejercicio volverá en el repaso\)$/ }));
    expect(screen.getByText('Ayuda:')).toBeInTheDocument();
    expect(screen.getByText('Cuenta con los dedos.')).toBeInTheDocument();
  });

  it('sin vidas se reintenta enseguida, sin espera, y lo fallado queda en el repaso', async () => {
    // #165: las vidas son por nivel y no cortan el estudio. Ni temporizador ni botón bloqueado: si algún cambio
    // agrega una espera, esta prueba falla.
    const user = await startLevel({ hearts: 1 });
    await user.click(option('3'));
    await user.keyboard('{Enter}');
    await user.click(screen.getByRole('button', { name: 'Ver resultado' }));

    expect(screen.getByRole('heading', { name: 'Te quedaste sin vidas' })).toBeInTheDocument();
    expect(screen.getByText(/Sin espera: vuelve a intentarlo ahora/)).toBeInTheDocument();
    expect(screen.getByText(/lo que fallaste queda en tu repaso/)).toBeInTheDocument();
    expect(savedProgress().review).toEqual({ 'vim/prueba/0': expect.objectContaining({ box: 1 }) });
    expect(savedProgress().xp).toBe(0);
    expect(await axeViolations()).toEqual([]);

    const again = screen.getByRole('button', { name: 'Seguir con lo que falta' });
    expect(again).toBeEnabled();
    expect(again).not.toHaveAttribute('aria-disabled', 'true');
    await user.click(again);
    expect(screen.getByRole('heading', { level: 2, name: suma.prompt })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: '1 de 1 vidas' })).toBeInTheDocument();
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

describe('reportar un error (issue #170)', () => {
  /** Los parámetros del issue nuevo al que lleva un enlace. */
  const issueOf = (link: HTMLElement) => {
    const url = new URL(link.getAttribute('href')!);
    return { base: `${url.origin}${url.pathname}`, title: url.searchParams.get('title')!, body: url.searchParams.get('body')! };
  };

  it('cada ejercicio lleva a un issue prellenado con la pista, el nivel, su id y la respuesta elegida', async () => {
    const vim = BUNDLED_TRACKS.find((t) => t.id === 'vim')!;
    const real = vim.worlds[0].levels[0];
    const base = spec();
    // Un ejercicio de repaso es de otro nivel: el issue nombra el nivel del ejercicio, no el de la partida.
    const items = base.items.map((it) => ({ ...it, levelId: real.id, key: `vim/${real.id}/abc123` }));
    seedProgress();
    const user = userEvent.setup();
    renderWithGame(<Player spec={{ ...base, items }} />);
    await user.click(screen.getByRole('button', { name: 'Ir a los ejercicios' }));

    const link = () => screen.getByRole('link', { name: /Reportar un error en este ejercicio/ });
    expect(link()).toHaveAttribute('target', '_blank');
    expect(link()).toHaveAttribute('rel', 'noopener noreferrer');
    let issue = issueOf(link());
    expect(issue.base).toBe('https://github.com/bfigueroa99/Poliglota/issues/new');
    // Los espacios van como %20: un `+` suelto en la dirección se leería como espacio o como `+` según quién la lea.
    expect(link().getAttribute('href')).not.toContain('+');
    expect(issue.title).toBe(`Error en un ejercicio de «${real.title}» (Vim)`);
    expect(issue.body).toContain('**Pista:** Vim (`vim`)');
    expect(issue.body).toContain(`**Nivel:** ${real.title} (\`${real.id}\`)`);
    expect(issue.body).toContain(`**Ejercicio:** \`vim/${real.id}/abc123\``);
    expect(issue.body).toContain(suma.prompt);
    expect(issue.body).toContain('(ninguna todavía)');

    // La respuesta elegida entra al enlace, antes y después de comprobar.
    await user.click(option('3'));
    expect(issueOf(link()).body).toContain('**Respuesta elegida:**\n```\n3\n```');
    await user.click(screen.getByRole('button', { name: 'Comprobar' }));
    issue = issueOf(link());
    expect(issue.body).toContain('**Respuesta elegida:**\n```\n3\n```');
    expect(await axeViolations()).toEqual([]);
  });

  it('la lección y su cajón llevan a un issue de la lección, sin ejercicio', async () => {
    seedProgress();
    const user = userEvent.setup();
    renderWithGame(<Player spec={spec()} />);
    const fromLesson = issueOf(screen.getByRole('link', { name: /Reportar un error en la lección/ }));
    expect(fromLesson.title).toBe('Error en la lección de «Nivel de prueba» (Vim)');
    expect(fromLesson.body).toContain('**Nivel:** Nivel de prueba (`prueba`)');
    expect(fromLesson.body).not.toContain('**Ejercicio:**');
    expect(await axeViolations()).toEqual([]);

    await user.click(screen.getByRole('button', { name: 'Ir a los ejercicios' }));
    await user.click(screen.getByRole('button', { name: 'Lección' }));
    const drawer = screen.getByRole('dialog', { name: 'Lección' });
    expect(issueOf(within(drawer).getByRole('link', { name: /Reportar un error en la lección/ }))).toEqual(fromLesson);
  });

  it('un texto con comillas invertidas no rompe el bloque de código del issue', () => {
    const url = reportUrl({ trackId: 'go', levelId: 'l1', exercise: { key: 'go/l1/x', prompt: 'Usa ```go dentro', answer: 'a' } });
    expect(new URL(url).searchParams.get('body')).toContain('````\nUsa ```go dentro\n````');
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
    await user.click(screen.getByRole('button', { name: 'Ir a los ejercicios' }));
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

  it('repetir otro día sin mejorar da XP, pero avisa que no sumó a la racha', async () => {
    const now = new Date();
    const yesterday = dayOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 12));
    const lastAt = `${yesterday}T12:00:00.000Z`;
    // Ya dominado ayer, con la racha viva desde ayer: hoy repetirlo da XP sin sumar a la racha.
    await playClean({
      levels: { 'vim/prueba': { stars: 3, completions: 3, firstAt: lastAt, lastAt, mastery: 3 } },
      streak: { count: 2, best: 2, lastDay: yesterday },
    });
    expect(screen.getByText(/\+\d+ XP/)).toBeInTheDocument();
    expect(screen.getByText('Esta partida no sumó a la racha de hoy: algo nuevo, como un nivel, una práctica de 5 ejercicios o el reto del día, sí suma.')).toBeInTheDocument();
    expect(screen.queryByText(/Racha de/)).not.toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });

  it('repetir el mismo día sin mejorar da 0 XP y explica por qué', async () => {
    const lastAt = `${dayOf(new Date())}T12:00:00.000Z`;
    // Ya dominado (las tres rondas): repetirlo no sube nada.
    await playClean({ levels: { 'vim/prueba': { stars: 3, completions: 1, firstAt: lastAt, lastAt, mastery: 3 } } });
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
    if (patch.lesson !== undefined || patch.mode === undefined) await user.click(screen.getByRole('button', { name: 'Ir a los ejercicios' }));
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

  it('la línea equivocada no se da por buena: el título dice que el error está en otra', async () => {
    seedProgress();
    const user = userEvent.setup();
    renderWithGame(<Player spec={bugSpec({})} />);
    await user.click(screen.getByRole('button', { name: 'Ir a los ejercicios' }));
    await user.click(line(0));
    await user.keyboard('{Enter}');
    expect(screen.getByRole('button', { name: 'Continuar' })).toHaveAccessibleDescription(/^Casi: el error está en otra línea/);
    expect(await axeViolations()).toEqual([]);
  });

  it('en un nivel, el error que costó un intento no suma', async () => {
    await play({}, 0);
    expect(savedProgress().counts).toBeUndefined();
  });

  it('en una práctica, el error encontrado a la primera suma uno y el repaso no', async () => {
    await play({ mode: 'practice', title: 'Práctica', lesson: undefined, level: undefined, hearts: null }, error.answer);
    expect(savedProgress().counts).toEqual({ review: 0, bugs: 1 });
  });

  it('los números eligen la línea, como en las opciones, solo con el foco en el ejercicio', async () => {
    seedProgress();
    const user = userEvent.setup();
    renderWithGame(<Player spec={bugSpec({})} />);
    await user.click(screen.getByRole('button', { name: 'Ir a los ejercicios' }));
    screen.getByRole('button', { name: 'Lección' }).focus();
    await user.keyboard('2');
    expect(line(1)).toHaveAttribute('aria-pressed', 'false');

    screen.getByRole('heading', { level: 2, name: error.prompt }).focus();
    await user.keyboard('1');
    expect(line(0)).toHaveAttribute('aria-pressed', 'true');
    // Otro número cambia la línea elegida; uno sin línea no cambia nada.
    await user.keyboard('2');
    expect(line(1)).toHaveAttribute('aria-pressed', 'true');
    expect(line(0)).toHaveAttribute('aria-pressed', 'false');
    await user.keyboard('9');
    expect(line(1)).toHaveAttribute('aria-pressed', 'true');

    await user.keyboard('{Enter}');
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeInTheDocument();
    expect(line(1)).toHaveAccessibleName(/correcta/);
    // Ya resuelto, las líneas quedan deshabilitadas: los números no cambian lo elegido.
    await user.keyboard('1');
    expect(line(1)).toHaveAttribute('aria-pressed', 'true');
  });

  it('en un repaso, el error fallado no suma pero los aciertos sí', async () => {
    await play({ mode: 'review', title: 'Repaso', lesson: undefined, level: undefined, hearts: null }, 0);
    expect(savedProgress().counts).toEqual({ review: 1, bugs: 0 });
  });
});

describe('el cierre: la medalla nueva, las monedas y lo que se abre', () => {
  const VIM = BUNDLED_TRACKS.find((t) => t.id === 'vim')!;
  const played = { stars: 2, completions: 1, firstAt: '2026-11-30T12:00:00.000Z', lastAt: '2026-11-30T12:00:00.000Z' };

  /**
   * Juega sin errores un nivel de verdad de Vim (con los ejercicios de prueba), desde un progreso dado. Las misiones de
   * hoy quedan fuera de alcance: una cumplida sumaría sus 5 monedas a las de la partida.
   */
  async function playLevel(levelId: string, progress: Parameters<typeof seedProgress>[0] = {}) {
    seedProgress({ quests: { day: dayOf(new Date()), list: [{ metric: 'xp', target: 100_000 }], counts: {}, done: [] }, ...progress });
    const user = userEvent.setup();
    const boss = VIM.worlds.some((w) => w.levels.some((l) => l.id === levelId && l.boss));
    renderWithGame(
      <Player
        spec={spec({
          title: 'Nivel de Vim',
          items: [suma, guardar].map((exercise, i) => ({ exercise, key: `vim/${levelId}/${i}`, trackId: 'vim', levelId, syntax: 'plain' as const })),
          level: { trackId: 'vim', levelId, boss },
        })}
      />,
    );
    await user.click(screen.getByRole('button', { name: boss ? 'Enfrentar al jefe' : 'Ir a los ejercicios' }));
    await user.click(option('4'));
    await user.keyboard('{Enter}');
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    await user.type(screen.getByRole('textbox', { name: 'Tu respuesta' }), ':w{Enter}');
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    return user;
  }

  it('la partida que da una medalla la festeja con la mascota', async () => {
    await playLevel('jefe-primeros-pasos');
    const festejo = screen.getByRole('region', { name: '¡Medalla de bronce en Vim!' });
    expect(within(festejo).getByRole('heading', { level: 2, name: '¡Medalla de bronce en Vim!' })).toBeInTheDocument();
    // La medalla grande (decorativa) y la mascota puesta, celebrando con una frase suya.
    expect(festejo.querySelector('svg.track-medal.is-bronce')).toHaveAttribute('aria-hidden', 'true');
    expect(festejo.querySelector('svg.mascot.is-celebrando')).not.toBeNull();
    expect(MASCOT_DEFS.peuco.lines.celebra).toContain(festejo.querySelector('.mascot-bubble')?.textContent);
    // Una sola mascota en el aviso: la que celebra la medalla.
    expect(document.querySelectorAll('.result-card svg.mascot')).toHaveLength(1);
    // Antes de los logros.
    const logros = screen.getByText('Logros nuevos');
    expect(festejo.compareDocumentPosition(logros) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // Las monedas incluyen las 10 del grado.
    expect(screen.getByText('+13 monedas')).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });

  it('sin medalla nueva no hay festejo, y la mascota sigue arriba', async () => {
    await playLevel('modos');
    expect(screen.queryByRole('region', { name: /Medalla/ })).toBeNull();
    expect(document.querySelectorAll('.result-card svg.mascot')).toHaveLength(1);
  });

  it('el cierre dice las monedas ganadas', async () => {
    await playLevel('modos');
    // Tres estrellas: tres monedas, junto a la XP.
    const coins = screen.getByText('+3 monedas');
    expect(coins.closest('.xp-gain')).toHaveTextContent(/\+\d+ XP\s*\+3 monedas/);
  });

  it('sin XP pero con monedas (un legendario repetido el mismo día que da la épica), dice solo las monedas', () => {
    const result = { xp: 0, questXp: 0, coins: 10, boosted: false } as AppliedResult;
    const { container } = render(<XpGain result={result} />);
    expect(container).toHaveTextContent(/^\+10 monedas$/);
  });

  it('una moneda se dice en singular', async () => {
    // Antes tenía 2 estrellas; ahora 3: una moneda más.
    await playLevel('modos', { levels: { 'vim/modos': played } });
    expect(screen.getByText('+1 moneda')).toBeInTheDocument();
  });

  it('un logro que abría una de las mascotas de antes de Peuco se gana igual, sin invitar a probar nada', async () => {
    // Nueve niveles de Vim jugados (sin el jefe del primer mundo, que daría una medalla): el décimo gana «Gato en el
    // teclado», que abría a Michi. La mascota es una sola, Peuco, y viene dada.
    const ids = VIM.worlds.flatMap((w) => w.levels).filter((l) => l.id !== 'jefe-primeros-pasos').map((l) => l.id);
    const levels = Object.fromEntries(ids.slice(0, 9).map((id) => [`vim/${id}`, played]));
    await playLevel(ids[9], { levels });
    const logro = screen.getByText('Gato en el teclado').closest('.achievement') as HTMLElement;
    expect(logro).not.toHaveTextContent(/Abre la mascota/);
    expect(within(logro).queryByRole('link')).toBeNull();
    expect(await axeViolations()).toEqual([]);
  });

  it('un logro que no abre nada no lleva enlace', async () => {
    await playLevel('modos', { stats: { perfectLevels: 9, underPar: 0, correct: 0, bosses: 0 } });
    for (const name of ['Perfeccionista', 'Primer paso']) {
      const logro = screen.getByText(name).closest('.achievement') as HTMLElement;
      expect(within(logro).queryByRole('link')).toBeNull();
    }
  });

  it('«Explorador», que abría el tema Misión espacial, se gana igual, sin invitar a probar nada', async () => {
    // El resto del primer mundo de Vim ya jugado: «Modos» lo completa y gana «Explorador». Abría Misión espacial, que
    // se quitó al quedar solo Atlas (docs/DISEÑO.md): el logro queda, sin enlace a la vitrina.
    const [mundo] = VIM.worlds;
    const at = '2026-11-30T12:00:00.000Z';
    const levels = Object.fromEntries(
      mundo.levels.filter((l) => l.id !== 'modos').map((l) => [`vim/${l.id}`, { stars: 3, completions: 1, firstAt: at, lastAt: at }]),
    );
    await playLevel('modos', { levels, stats: { perfectLevels: 9, underPar: 0, correct: 0, bosses: 1 } });
    const logro = screen.getByText('Explorador').closest('.achievement') as HTMLElement;
    expect(logro).not.toHaveTextContent(/Abre el tema/);
    expect(within(logro).queryByRole('link')).toBeNull();
  });
});

describe('arreglar el error (#311)', () => {
  const fix: FixExercise = {
    kind: 'fix',
    prompt: 'Tiene que sumar los precios. Arregla la línea con el error.',
    code: ['total = 0', 'for p in [2, 3]:', '    total = p', 'print(total)'],
    answer: 2,
    answers: ['total += p', 'total = total + p'],
    explain: 'Para acumular hay que sumarle a lo que ya había.',
    lineFeedback: { '0': 'Empezar en 0 está bien.' },
  };
  const box = (n: number) => screen.getByRole('textbox', { name: `Línea ${n}, corregida` });

  async function start() {
    seedProgress();
    const user = userEvent.setup();
    renderWithGame(<Player spec={spec({ items: [fix, suma].map((exercise, i) => ({ exercise, key: `vim/prueba/${i}`, trackId: 'vim', levelId: 'prueba', syntax: 'plain' as const })) })} />);
    await user.click(screen.getByRole('button', { name: 'Ir a los ejercicios' }));
    return user;
  }

  it('solo con el teclado: el número elige la línea, se corrige en la caja y Enter comprueba', async () => {
    const user = await start();
    expect(screen.getByText('Elige la línea con el error para escribirla corregida.')).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
    // Con Ctrl es del navegador (cambiar de pestaña): ni se cancela ni elige.
    expect(fireEvent.keyDown(document.body, { key: '3', ctrlKey: true })).toBe(true);
    expect(screen.queryByRole('textbox')).toBeNull();
    await user.keyboard('3');
    // La caja parte con la línea, sin su sangría, y sin el 3 que la eligió.
    expect(box(3)).toHaveFocus();
    expect(box(3)).toHaveValue('total = p');
    // Tal como venía no hay nada que comprobar.
    await user.keyboard('{Enter}');
    expect(screen.getByRole('button', { name: 'Comprobar' })).toBeDisabled();
    await user.clear(box(3));
    await user.keyboard('total+=p');
    expect(await axeViolations()).toEqual([]);
    await user.keyboard('{Enter}');
    expect(screen.getByRole('button', { name: 'Continuar' })).toHaveAccessibleDescription(/Para acumular/);
    expect(screen.queryByText('Respuesta correcta:')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    await user.click(option('4'));
    await user.keyboard('{Enter}');
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(savedProgress().counts).toEqual({ review: 0, bugs: 1 });
  });

  it('en otra línea: dice que no es esa, por qué está bien y cómo quedaba la corregida', async () => {
    const user = await start();
    await user.click(screen.getByRole('button', { name: /^Línea\s*1/ }));
    await user.type(box(1), '0');
    await user.keyboard('{Enter}');
    const description = expect(screen.getByRole('button', { name: 'Continuar' }));
    description.toHaveAccessibleDescription(/^Casi: el error está en otra línea/);
    description.toHaveAccessibleDescription(/total \+= p.*Empezar en 0 está bien\..*Para acumular/s);
    expect(await axeViolations()).toEqual([]);
  });

  it('en la línea que era, con mal la corrección (las mayúsculas importan)', async () => {
    const user = await start();
    await user.click(screen.getByRole('button', { name: /^Línea\s*1/ }));
    // Cambiar de línea cambia la caja.
    await user.click(screen.getByRole('button', { name: /^Línea\s*3/ }));
    expect(box(3)).toHaveValue('total = p');
    await user.clear(box(3));
    await user.type(box(3), 'Total += p{Enter}');
    expect(screen.getByRole('button', { name: 'Continuar' })).toHaveAccessibleDescription(/^Casi: la línea es esa, la corrección no/);
  });
});

describe('el título de un error', () => {
  // Vim y mecanografía no llegan aquí: solo terminan mal al rendirse («Viste la solución»).
  const kinds = ['choice', 'trap', 'bug', 'fix', 'order', 'input'] as const;

  it('nunca es un «Esa no» seco y cambia de un intento al siguiente', () => {
    for (const kind of kinds) {
      const titles = [0, 1, 2, 3].map((n) => wrongTitle(kind, n));
      for (const title of titles) expect(title).not.toMatch(/^(Esa no|No es esa|Uy, no)$/);
      expect(new Set(titles).size).toBeGreaterThan(1);
    }
  });

  it('dice qué falló según el ejercicio', () => {
    expect(wrongTitle('choice', 0)).toBe('Casi: esa no es');
    expect(wrongTitle('bug', 0)).toBe('Casi: el error está en otra línea');
    expect(wrongTitle('fix', 0)).toBe('Casi: el error está en otra línea');
    expect(wrongTitle('fix', 0, true)).toBe('Casi: la línea es esa, la corrección no');
    expect(wrongTitle('order', 0)).toBe('Casi: el orden no es ese');
    expect(wrongTitle('input', 0)).toBe('Casi: no es eso');
  });
});
