// El ajuste «Teclado: Latinoamérica / España» (#238), junto al teclado de la mecanografía y en el perfil. Lo elegido
// va al progreso (core/keyboardLayout.ts), y con él a todos los dispositivos del jugador.

import { useId } from 'react';
import { chooseLayout, isKeyboardLayout, KEYBOARD_LAYOUTS, LAYOUT_NAME, layoutOf } from '../core/keyboardLayout';
import { useGame } from '../state';

/** La etiqueta con su lista y, con España, la nota de las lecciones. `onChosen` corre después de elegir. */
export function KeyboardLayoutPicker({ className = 'setting', onChosen }: { className?: string; onChosen?: () => void }) {
  const { progress, setProgress } = useGame();
  const layout = layoutOf(progress.keyboard);
  const noteId = useId();
  return (
    <>
      <label className={className}>
        <span>Teclado</span>
        <select
          value={layout}
          aria-describedby={layout === 'es' ? noteId : undefined}
          onChange={(e) => {
            const next = e.target.value;
            if (!isKeyboardLayout(next)) return;
            setProgress((p) => ({ ...p, keyboard: chooseLayout(next, new Date()) }));
            onChosen?.();
          }}
        >
          {KEYBOARD_LAYOUTS.map((l) => (
            <option key={l} value={l}>
              {LAYOUT_NAME[l]}
            </option>
          ))}
        </select>
      </label>
      {/* Los textos de las lecciones no cambian con la distribución: describen las teclas del latinoamericano. */}
      {layout === 'es' && (
        <p id={noteId} className="kb-layout-note">
          El teclado dibujado y el dedo de cada tecla son los de España. Las lecciones y sus preguntas siguen nombrando las teclas del latinoamericano.
        </p>
      )}
    </>
  );
}
