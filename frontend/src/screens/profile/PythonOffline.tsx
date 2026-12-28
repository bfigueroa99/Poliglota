// En los ajustes del perfil: guardar Python (Pyodide) en el dispositivo para usarlo sin conexión, o quitarlo (issue
// #412). Lo hace el service worker (pwa/worker.ts) cuando el jugador lo pide; nunca solo. Sin worker no se muestra: no
// habría dónde guardarlo.

import { useState } from 'react';
import { askPython, useDevice } from '../../pwa/device';

/** Lo que puede pasar con lo guardado, aunque se haya guardado bien. */
export const PYTHON_STORAGE_NOTE =
  'El navegador puede borrarlo si le falta espacio. En iPhone y iPad, lo guardado en Safari no queda en la app instalada: guárdalo desde la que uses.';

/** Bytes en megabytes, con un decimal: lo que pesa Python y lo que lleva bajado. */
const mb = (bytes: number) => (bytes / 1_000_000).toLocaleString('es-CL', { maximumFractionDigits: 1 });

export function PythonOffline() {
  const { saved: hasWorker, python } = useDevice();
  // Para decir «se quitó» y no solo «no está guardado»: el worker contesta lo mismo en los dos casos.
  const [removed, setRemoved] = useState(false);
  if (!hasWorker || python.state === 'unknown') return null;
  const { state, done, total } = python;
  const status =
    state === 'saving'
      ? `Guardando Python: ${mb(done)} de ${mb(total)} MB.`
      : state === 'saved'
        ? 'Python está guardado en este dispositivo: funciona sin conexión en los puzzles y en los talleres.'
        : state === 'failed'
          ? 'No se pudo guardar Python entero: revisa la conexión y el espacio libre, y vuelve a intentarlo. Lo que alcanzó a bajar queda guardado.'
          : removed
            ? 'Python se quitó de este dispositivo.'
            : '';
  return (
    <div className="python-offline">
      <div className="setting">
        <span>
          Python sin conexión <span className="muted small">(ocupa {mb(total)} MB)</span>
        </span>
        <span className="setting-actions">
          {/* El mismo botón cambia de nombre: si se reemplazara, el foco caería al <body> al terminar de guardar. */}
          <button
            className="btn ghost"
            type="button"
            aria-disabled={state === 'saving'}
            onClick={() => {
              if (state === 'saving') return;
              setRemoved(state === 'saved');
              askPython(state === 'saved' ? 'remove' : 'save');
            }}
          >
            {state === 'saved' ? 'Quitar Python del dispositivo' : 'Guardar Python para usarlo sin conexión'}
          </button>
        </span>
      </div>
      {/* Lo que el botón no puede prometer: depende del navegador. */}
      <p className="muted small">{PYTHON_STORAGE_NOTE}</p>
      {state === 'saving' && <progress className="python-progress" value={done} max={total} aria-label="Avance al guardar Python" />}
      {/* La región está siempre, vacía si no hay nada que decir: una que nace con su texto casi nunca se anuncia. */}
      <p className="muted small" role="status">{status}</p>
    </div>
  );
}
