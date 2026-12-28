// @vitest-environment jsdom
// «Escuchar» la lección (issue #411), con `speechSynthesis` simulado: el botón aparece solo con una voz en español
// del dispositivo, lee la lección sin el código, nunca suena solo y se calla con «Detener» o al salir.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Track } from '../core/types';
import { axeViolations, renderApp, renderWithGame, seedProgress } from '../test/utils';
import { lessonSpeechParts } from '../ui/Listen';
import { Player, type PlaySpec } from './Player';

interface FakeVoice {
  name: string;
  lang: string;
  localService: boolean;
  default: boolean;
  voiceURI: string;
}

class FakeUtterance {
  voice: FakeVoice | null = null;
  lang = '';
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(public text: string) {}
}

/** Un `speechSynthesis` de mentira: anota lo que se pide leer y lo que se cancela, y deja cambiar las voces. */
function fakeSpeech(initial: FakeVoice[]) {
  let voices = initial;
  const handlers = new Set<() => void>();
  const queue: FakeUtterance[] = [];
  const late: FakeUtterance[] = [];
  const synth = {
    spoken: [] as FakeUtterance[],
    cancels: 0,
    get speaking() {
      return queue.length > 0;
    },
    get pending() {
      return queue.length > 1;
    },
    getVoices: () => voices,
    speak: (u: FakeUtterance) => {
      synth.spoken.push(u);
      queue.push(u);
    },
    cancel: () => {
      synth.cancels++;
      // Como Chrome: lo que quedaba en la cola termina con error, y el aviso llega después, no durante `cancel`.
      late.push(...queue.splice(0));
    },
    /** Llegan los avisos de error de lo cancelado. */
    deliverErrors: () => {
      for (const u of late.splice(0)) u.onerror?.();
    },
    /** El navegador termina de leer todo lo que tenía. */
    finish: () => {
      const left = queue.splice(0);
      for (const u of left) u.onend?.();
    },
    addEventListener: (_: string, h: () => void) => handlers.add(h),
    removeEventListener: (_: string, h: () => void) => handlers.delete(h),
    setVoices: (next: FakeVoice[]) => {
      voices = next;
      for (const h of handlers) h();
    },
  };
  vi.stubGlobal('speechSynthesis', synth);
  vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
  return synth;
}

const voice = (name: string, lang: string, localService = true): FakeVoice => ({ name, lang, localService, default: false, voiceURI: name });
const chile = voice('Chile', 'es-CL');

const LESSON = [
  'Con [[d]][[w]] borras una **palabra**.',
  '',
  '```',
  'dw',
  '```',
  '',
  '- Uno: `x` borra',
  '- Dos',
  '',
  '> Primero mueve el cursor.',
].join('\n');

function spec(patch: Partial<PlaySpec> = {}): PlaySpec {
  return {
    mode: 'level',
    title: 'Nivel de prueba',
    color: '#3366cc',
    items: [
      {
        exercise: { kind: 'choice', prompt: '¿Cuánto es 2 + 2?', options: ['3', '4'], answer: 1, explain: 'Cuatro.' },
        key: 'vim/prueba/00000001',
        trackId: 'vim',
        levelId: 'prueba',
        syntax: 'plain',
      },
    ],
    hearts: 3,
    backHref: '#pista-vim',
    backLabel: 'Volver al mapa',
    lesson: { markdown: LESSON, syntax: 'plain', trackName: 'Vim', glyph: 'V' },
    level: { trackId: 'vim', levelId: 'prueba', boss: false },
    ...patch,
  };
}

// El sistema en español de Chile (jsdom dice en-US).
beforeEach(() => {
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['es-CL', 'es']);
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('lo que se dice de una lección', () => {
  it('lee el texto sin marcas, dice las teclas y cambia el código por «Ejemplo de código»', () => {
    expect(lessonSpeechParts(LESSON)).toEqual([
      'Con d w borras una palabra.',
      'Ejemplo de código.',
      'Uno: x borra',
      'Dos',
      'Consejo: Primero mueve el cursor.',
    ]);
    expect(lessonSpeechParts('Sal con [[Esc]], [[C-r]] rehace y [[bs]] borra.')).toEqual(['Sal con Escape, Control r rehace y retroceso borra.']);
  });

  it('separa las teclas pegadas, nombra los signos y no repite el nombre que el texto ya dice', () => {
    expect(lessonSpeechParts('Escribe [[a]][[a]][[Esc]] y listo.')).toEqual(['Escribe a a Escape y listo.']);
    expect(lessonSpeechParts('Repite con [[.]].')).toEqual(['Repite con punto.']);
    expect(lessonSpeechParts('Vuelve con [[f]][[,]], o sigue con [[;]].')).toEqual(['Vuelve con f coma, o sigue con punto y coma.']);
    expect(lessonSpeechParts('Borra con [[BS]] (retroceso).')).toEqual(['Borra con retroceso.']);
    expect(lessonSpeechParts('[[d]][[$]] y [[\"]][[a]][[y]], después [[A]].')).toEqual(['d dólar y comillas a y, después A.']);
    expect(lessonSpeechParts('«[[~]]» o ([[`]])')).toEqual(['«virgulilla» o (acento grave)']);
    // Lo de las teclas no toca el código en línea, que se lee como está escrito.
    expect(lessonSpeechParts('El `.` del final y `x := 5`, sin `!important`.')).toEqual(['El . del final y x := 5, sin !important.']);
  });
});

describe('«Escuchar» en la lección', () => {
  it('no aparece si el navegador no tiene speechSynthesis', () => {
    seedProgress();
    renderWithGame(<Player spec={spec()} />);
    expect(screen.getByRole('button', { name: 'Ir a los ejercicios' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Escuchar/ })).not.toBeInTheDocument();
  });

  it('no aparece sin una voz en español del dispositivo (ni con una de servidor)', () => {
    fakeSpeech([voice('Samantha', 'en-US'), voice('Google español', 'es-ES', false)]);
    seedProgress();
    renderWithGame(<Player spec={spec()} />);
    expect(screen.getByRole('button', { name: 'Ir a los ejercicios' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Escuchar/ })).not.toBeInTheDocument();
  });

  it('aparece cuando el navegador entrega las voces tarde', () => {
    const synth = fakeSpeech([]);
    seedProgress();
    renderWithGame(<Player spec={spec()} />);
    expect(screen.queryByRole('button', { name: /Escuchar/ })).not.toBeInTheDocument();
    act(() => synth.setVoices([chile]));
    expect(screen.getByRole('button', { name: 'Escuchar la lección' })).toBeInTheDocument();
  });

  it('nunca suena solo; al tocarlo lee la lección con la voz elegida y «Detener» lo calla', async () => {
    const synth = fakeSpeech([voice('España', 'es-ES'), chile, voice('Samantha', 'en-US')]);
    seedProgress();
    const user = userEvent.setup();
    renderWithGame(<Player spec={spec()} />);
    expect(synth.spoken).toEqual([]);

    await user.click(screen.getByRole('button', { name: 'Escuchar la lección' }));
    expect(synth.spoken.map((u) => u.text)).toEqual(lessonSpeechParts(LESSON));
    expect(screen.getByRole('status')).toHaveTextContent('Leyendo la lección en voz alta.');
    expect(synth.spoken.every((u) => u.voice === chile && u.lang === 'es-CL')).toBe(true);
    expect(await axeViolations()).toEqual([]);

    const cancels = synth.cancels;
    await user.click(screen.getByRole('button', { name: 'Detener la lección' }));
    expect(synth.cancels).toBe(cancels + 1);
    expect(screen.getByRole('button', { name: 'Escuchar la lección' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Lectura detenida.');
    expect(await axeViolations()).toEqual([]);
  });

  it('vuelve a «Escuchar» cuando termina de leer, y se puede escuchar de nuevo', async () => {
    const synth = fakeSpeech([chile]);
    seedProgress();
    const user = userEvent.setup();
    renderWithGame(<Player spec={spec()} />);
    await user.click(screen.getByRole('button', { name: 'Escuchar la lección' }));
    act(() => synth.finish());
    await user.click(screen.getByRole('button', { name: 'Escuchar la lección' }));
    expect(screen.getByRole('button', { name: 'Detener la lección' })).toBeInTheDocument();
    expect(synth.spoken).toHaveLength(2 * lessonSpeechParts(LESSON).length);
  });

  it('«Detener» y «Escuchar» de nuevo, al tiro: el aviso tardío de lo cancelado no apaga la lectura nueva', async () => {
    const synth = fakeSpeech([chile]);
    seedProgress();
    const user = userEvent.setup();
    renderWithGame(<Player spec={spec()} />);
    await user.click(screen.getByRole('button', { name: 'Escuchar la lección' }));
    await user.click(screen.getByRole('button', { name: 'Detener la lección' }));
    await user.click(screen.getByRole('button', { name: 'Escuchar la lección' }));
    act(() => synth.deliverErrors());
    expect(screen.getByRole('button', { name: 'Detener la lección' })).toBeInTheDocument();
    expect(synth.speaking).toBe(true);
  });

  it('si el navegador rechaza la lectura, el botón no se queda en «Detener» ni deja nada a medias en la cola', async () => {
    const synth = fakeSpeech([chile]);
    const speak = synth.speak;
    let calls = 0;
    // Chrome tira un TypeError si la voz no es suya; aquí, el segundo trozo falla.
    synth.speak = (u: FakeUtterance) => {
      if (++calls === 2) throw new TypeError('voz rechazada');
      speak(u);
    };
    seedProgress();
    const user = userEvent.setup();
    renderWithGame(<Player spec={spec()} />);
    await user.click(screen.getByRole('button', { name: 'Escuchar la lección' }));
    expect(screen.getByRole('button', { name: 'Escuchar la lección' })).toBeInTheDocument();
    expect(synth.speaking).toBe(false);
  });

  it('pasar a los ejercicios la calla', async () => {
    const synth = fakeSpeech([chile]);
    seedProgress();
    const user = userEvent.setup();
    renderWithGame(<Player spec={spec()} />);
    await user.click(screen.getByRole('button', { name: 'Escuchar la lección' }));
    const cancels = synth.cancels;
    await user.click(screen.getByRole('button', { name: 'Ir a los ejercicios' }));
    expect(synth.cancels).toBe(cancels + 1);
    expect(synth.speaking).toBe(false);
  });
});

describe('«Escuchar» en la guía de un mundo', () => {
  // Las lecciones vienen en la pista completa (la semilla), no en el resumen del paquete.
  const vim = JSON.parse(readFileSync(resolve(__dirname, '../../../backend/content/seeds/vim.json'), 'utf8')) as Track;
  const world = vim.worlds[0];
  const [first, second] = world.levels;

  it('un botón por lección; tocar otro pasa la voz a ese, y salir de la guía la calla', async () => {
    const synth = fakeSpeech([chile]);
    seedProgress();
    const user = userEvent.setup();
    renderApp('#guia-vim--0');
    await screen.findByRole('heading', { level: 1, name: world.title });
    expect(screen.getAllByRole('button', { name: /^Escuchar «/ })).toHaveLength(world.levels.length);
    expect(synth.spoken).toEqual([]);

    await user.click(screen.getByRole('button', { name: `Escuchar «${first.title}»` }));
    expect(synth.spoken.map((u) => u.text)).toEqual(lessonSpeechParts(first.lesson));
    expect(screen.getByRole('button', { name: `Detener «${first.title}»` })).toBeInTheDocument();

    synth.spoken = [];
    await user.click(screen.getByRole('button', { name: `Escuchar «${second.title}»` }));
    expect(synth.spoken.map((u) => u.text)).toEqual(lessonSpeechParts(second.lesson));
    expect(screen.getByRole('button', { name: `Escuchar «${first.title}»` })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: `Detener «${second.title}»` })).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);

    const cancels = synth.cancels;
    await user.click(screen.getByRole('link', { name: 'Volver al mapa' }));
    await screen.findByRole('link', { name: `Guía de «${world.title}»: todas sus lecciones` });
    expect(synth.cancels).toBe(cancels + 1);
    expect(synth.speaking).toBe(false);
  });
});
