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

/** Una tecla dicha: los dibujos («⌫», «←») no se leen bien en voz alta. */
function spokenKey(k: string): string {
  const ctrl = /^(?:C|Ctrl)-(.)$/i.exec(k);
  return ctrl ? `Control ${ctrl[1]}` : (SPOKEN_KEYS[k.toLowerCase()] ?? k);
}

/** Un párrafo sin sus marcas: `código`, **negrita**, *cursiva* y [[teclas]] quedan como texto. */
function spokenInline(text: string): string {
  return text
    .replace(/`([^`]+)`|\*\*(.+?)\*\*|\*([^*\s][^*]*?)\*|\[\[(.+?)\]\]/g, (_m, code, bold, em, key) =>
      code !== undefined ? code : bold !== undefined ? spokenInline(bold) : em !== undefined ? spokenInline(em) : spokenKey(key),
    )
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
    <button
      type="button"
      className="btn ghost listen-btn"
      onClick={listen}
      aria-label={title ? `${label} «${title}»` : `${label} la lección`}
    >
      <span aria-hidden="true">{speaking ? '■' : '▶'}</span> {label}
    </button>
  );
}
