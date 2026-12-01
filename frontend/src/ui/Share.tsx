// El texto para compartir un resultado, a la vista (se puede seleccionar a mano) y con un botón para copiarlo.

import { useId, useState } from 'react';

export function ShareBox({ text, label = 'Copiar resultado', copiedNote = 'Resultado copiado al portapapeles.' }: { text: string; label?: string; copiedNote?: string }) {
  const [copied, setCopied] = useState<'no' | 'yes' | 'failed'>('no');
  const textId = useId();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied('yes');
    } catch {
      setCopied('failed');
    }
  };
  return (
    <div className="share">
      <div className="share-box">
        <p className="share-text" id={textId}>{text}</p>
        <button className="btn ghost" type="button" aria-describedby={textId} onClick={() => void copy()}>
          {copied === 'yes' ? 'Copiado' : label}
        </button>
      </div>
      {/* El cambio del botón se ve; un lector de pantalla lo oye aquí. Vacío, no ocupa lugar. */}
      <p className="muted small share-note" role="status">
        {copied === 'yes' ? copiedNote : copied === 'failed' ? 'No se pudo copiar: selecciona el texto y cópialo a mano.' : ''}
      </p>
    </div>
  );
}
