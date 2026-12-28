// «Escuchar» la lección con la voz del navegador (issue #411). Solo aparece si el navegador tiene `speechSynthesis` y
// una voz en español del propio dispositivo (core/speech.ts); suena solo al tocarlo y se calla con «Detener», al
// tocar otro «Escuchar» o al salir de la pantalla (pasar a los ejercicios desmonta la lección). Nada sale del
// dispositivo: no hay voces de un servidor ni pedidos a la red.

import { useEffect, useRef, useState } from 'react';
import { pickSpanishVoice } from '../core/speech';
import { parseBlocks } from './Markdown';

const SPOKEN_KEYS: Record<string, string> = {
  esc: 'Escape',
  cr: 'Enter',
  enter: 'Enter',
  bs: 'retroceso',
  tab: 'Tab',
  space: 'espacio',
  ' ': 'espacio',
  left: 'flecha izquierda',
  right: 'flecha derecha',
  up: 'flecha arriba',
  down: 'flecha abajo',
};

// Las teclas que son un signo: dichas tal cual, la voz las calla o las lee como puntuación («f,» sonaba «f»).
const SPOKEN_SIGNS: Record<string, string> = {
  '.': 'punto',
  ',': 'coma',
  ';': 'punto y coma',
  ':': 'dos puntos',
  '"': 'comillas',
  "'": 'apóstrofo',
  '`': 'acento grave',
  '´': 'acento agudo',
  '^': 'acento circunflejo',
  '~': 'virgulilla',
  $: 'dólar',
  '@': 'arroba',
  '#': 'numeral',
  '%': 'por ciento',
  '*': 'asterisco',
  '+': 'más',
  '-': 'guion',
  _: 'guion bajo',
  '=': 'igual',
  '/': 'barra',
  '\\': 'barra invertida',
  '|': 'barra vertical',
  '&': 'et',
  '(': 'abre paréntesis',
  ')': 'cierra paréntesis',
  '{': 'abre llave',
  '}': 'cierra llave',
  '[': 'abre corchete',
  ']': 'cierra corchete',
  '<': 'menor que',
  '>': 'mayor que',
  '?': 'signo de interrogación',
  '¿': 'abre interrogación',
  '!': 'signo de exclamación',
  '¡': 'abre exclamación',
};

/**
 * Una tecla dicha: los dibujos («⌫», «←») y los signos no se leen bien en voz alta. Las letras van tal cual: en Vim
 * «A» no es «a», pero en mecanografía [[F]] es la tecla F, y aquí no se sabe de qué pista es la lección.
 */
function spokenKey(k: string): string {
  const ctrl = /^(?:C|Ctrl)-(.)$/i.exec(k);
  if (ctrl) return `Control ${ctrl[1]}`;
  const named = SPOKEN_KEYS[k.toLowerCase()] ?? SPOKEN_SIGNS[k];
  return named ?? k;
}

/**
 * Un párrafo sin sus marcas: `código`, **negrita**, *cursiva* y [[teclas]] quedan como texto. Cada tecla va entre
 * espacios («[[a]][[a]][[Esc]]» es «a a Escape», no «aaEscape»), y si el texto ya dice su nombre entre paréntesis
 * («[[BS]] (retroceso)»), no se repite.
 */
const KEY_EDGE = '\u0001';

function spokenInline(text: string): string {
  const out: string[] = [];
  const re = /`([^`]+)`|\*\*(.+?)\*\*|\*([^*\s][^*]*?)\*|\[\[(.+?)\]\]/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    out.push(text.slice(last, m.index));
    last = m.index + m[0].length;
    if (m[1] !== undefined) out.push(m[1]);
    else if (m[2] !== undefined) out.push(spokenInline(m[2]));
    else if (m[3] !== undefined) out.push(spokenInline(m[3]));
    else {
      const name = spokenKey(m[4]);
      out.push(`${KEY_EDGE}${name}${KEY_EDGE}`);
      const again = /^\s*\(([^)]*)\)/.exec(text.slice(last));
      if (again && again[1].trim().toLowerCase() === name.toLowerCase()) {
        last += again[0].length;
        re.lastIndex = last;
      }
    }
  }
  out.push(text.slice(last));
  // El borde de una tecla es un espacio, salvo junto a un espacio, al comienzo o al final, antes de la puntuación
  // que cierra o después de la que abre. Solo el de las teclas: el código en línea queda como está («x := 5»).
  return out
    .join('')
    .replace(new RegExp(`${KEY_EDGE}(?=[\\s,.;:!?)»…]|$)`, 'g'), '')
    .replace(new RegExp(`(^|[\\s«(¿¡])${KEY_EDGE}`, 'g'), '$1')
    .replaceAll(KEY_EDGE, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Lo que se dice de una lección, un trozo por bloque (una pausa entre cada uno, y ninguna lectura larga que algún
 * navegador corte a la mitad). Los bloques de código no se leen: se dice «Ejemplo de código».
 */
export function lessonSpeechParts(markdown: string): string[] {
  const parts: string[] = [];
  for (const b of parseBlocks(markdown)) {
    if (b.kind === 'code') parts.push('Ejemplo de código.');
    else if (b.kind === 'ul') for (const item of b.items) parts.push(spokenInline(item));
    else if (b.kind === 'tip') parts.push(`Consejo: ${spokenInline(b.text)}`);
    else parts.push(spokenInline(b.text));
  }
  return parts.filter((p) => p !== '');
}

function synth(): SpeechSynthesis | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || typeof window.SpeechSynthesisUtterance !== 'function') return null;
  return window.speechSynthesis ?? null;
}

function systemLanguages(): readonly string[] {
  if (typeof navigator === 'undefined') return [];
  return navigator.languages?.length ? navigator.languages : navigator.language ? [navigator.language] : [];
}

/** La voz en español del dispositivo, o `null`. Chrome entrega las voces tarde: se vuelve a mirar con `voiceschanged`. */
function useSpanishVoice(): SpeechSynthesisVoice | null {
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(() => {
    const s = synth();
    return s ? pickSpanishVoice(s.getVoices(), systemLanguages()) : null;
  });
  useEffect(() => {
    const s = synth();
    if (!s || typeof s.addEventListener !== 'function') return;
    const update = () => setVoice(pickSpanishVoice(s.getVoices(), systemLanguages()));
    update();
    s.addEventListener('voiceschanged', update);
    return () => s.removeEventListener('voiceschanged', update);
  }, []);
  return voice;
}

// Quién está hablando: `speechSynthesis` es uno solo para toda la página. Si otro botón empieza a leer, este vuelve a
// decir «Escuchar».
// Cada lectura es un objeto propio: un `cancel` dispara el error de los trozos que quedaban en la cola, y esos no deben
// apagar una lectura nueva, aunque sea del mismo botón.
let speaker: { owner: symbol } | null = null;
const listeners = new Set<() => void>();
function setSpeaker(next: { owner: symbol } | null) {
  speaker = next;
  for (const l of listeners) l();
}

/** El botón «Escuchar» / «Detener» de una lección. `title`, si viene, distingue los botones de la guía. */
export function ListenButton({ source, title }: { source: string; title?: string }) {
  const voice = useSpanishVoice();
  const id = useRef(Symbol('lección')).current;
  const [speaking, setSpeaking] = useState(false);
  // Lo que anuncia el lector de pantalla al cambiar: el nombre del botón cambia, pero eso solo se oye al volver a él.
  const [news, setNews] = useState('');
  const spoke = useRef(false);
  useEffect(() => {
    if (!speaking && !spoke.current) return;
    spoke.current = true;
    setNews(speaking ? 'Leyendo la lección en voz alta.' : 'Lectura detenida.');
  }, [speaking]);

  useEffect(() => {
    const sync = () => setSpeaking(speaker?.owner === id);
    listeners.add(sync);
    return () => {
      listeners.delete(sync);
      // Salir de la pantalla calla la lección: el navegador seguiría leyendo en la siguiente.
      if (speaker?.owner === id) {
        speaker = null;
        synth()?.cancel();
      }
    };
  }, [id]);

  const s = synth();
  if (!s || !voice) return null;

  const listen = () => {
    if (speaker?.owner === id) {
      s.cancel();
      setSpeaker(null);
      return;
    }
    // `cancel` también descarta lo que otro botón dejó en la cola.
    if (s.speaking || s.pending) s.cancel();
    const parts = lessonSpeechParts(source);
    if (parts.length === 0) return;
    const reading = { owner: id };
    // Al terminar el último trozo, o si uno falla (también al cancelar), el botón vuelve a «Escuchar», solo si esta
    // lectura sigue siendo la de ahora.
    const done = () => {
      if (speaker === reading) setSpeaker(null);
    };
    setSpeaker(reading);
    try {
      parts.forEach((text, i) => {
        const u = new SpeechSynthesisUtterance(text);
        u.voice = voice;
        u.lang = voice.lang;
        if (i === parts.length - 1) u.onend = done;
        u.onerror = done;
        s.speak(u);
      });
    } catch {
      // El navegador rechazó un trozo (Chrome tira un TypeError con una voz que no es suya): nada de leer la lección a
      // medias, y el botón no se queda en «Detener» sin que suene nada.
      s.cancel();
      done();
    }
  };

  const label = speaking ? 'Detener' : 'Escuchar';
  return (
    <>
      <button
        type="button"
        className="btn ghost listen-btn"
        onClick={listen}
        aria-label={title ? `${label} «${title}»` : `${label} la lección`}
      >
        <span aria-hidden="true">{speaking ? '■' : '▶'}</span> {label}
      </button>
      <span className="sr-only" role="status">
        {news}
      </span>
    </>
  );
}
