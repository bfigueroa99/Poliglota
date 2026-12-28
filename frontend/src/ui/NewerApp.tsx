// Un nivel del que esta versión de la app no sabe jugar ningún ejercicio (content/known.ts): el servidor es más nuevo.
// Recargar trae la app al día.

import { hrefFor } from '../state';

export function NewerApp({ title, trackId }: { title: string; trackId: string }) {
  return (
    <main className="page narrow">
      <h1>{title}</h1>
      <p>Este nivel necesita una versión más nueva de la app. Recarga la página para tenerla.</p>
      <div className="hero-actions">
        <button className="btn primary" type="button" onClick={() => window.location.reload()}>Recargar</button>
        <a className="btn ghost" href={hrefFor({ name: 'track', trackId })}>Volver al mapa</a>
      </div>
    </main>
  );
}
