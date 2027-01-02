// Una parte de la app que se baja aparte (una pista, los puzzles, los talleres) y no llegó: sin red y sin tenerla
// guardada, o porque se publicó una versión nueva y el archivo de la vieja ya no está. Antes la pantalla se quedaba en
// «Cargando…» o en blanco; ahora dice qué pasó y qué hacer. Solo atrapa eso (`LoadError`, de pwa/loading.ts): un error del programa sigue
// siendo un error.

import { Component, useLayoutEffect, useRef, type ReactNode } from 'react';
import { useDevice } from '../pwa/device';
import { LoadError } from '../pwa/loading';

interface Props {
  /** La pantalla actual: al cambiar, se vuelve a intentar. */
  route: string;
  children: ReactNode;
}

export class LoadBoundary extends Component<Props, { error: unknown }> {
  state: { error: unknown } = { error: null };

  static getDerivedStateFromError(error: unknown) {
    return { error };
  }

  componentDidUpdate(before: Props) {
    if (this.state.error && before.route !== this.props.route) this.setState({ error: null });
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    if (!(error instanceof LoadError)) throw error;
    return <NotLoaded />;
  }
}

function NotLoaded() {
  const { offline } = useDevice();
  // El foco al aviso, para que un lector de pantalla lo anuncie: la pantalla que no llegó no lo puso en ningún lado.
  const title = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => title.current?.focus({ preventScroll: true }), []);
  return (
    <main className="page narrow">
      <div className="card empty-state" role="alert">
        <h1 ref={title} tabIndex={-1}>No se pudo cargar esta parte</h1>
        <p>
          {offline
            ? 'Estás sin conexión y esta parte no está guardada en este dispositivo. Prueba de nuevo cuando vuelva la conexión.'
            : 'Puede haber fallado la conexión, o hay una versión nueva de la app.'}
        </p>
        <p className="muted">Tu progreso sigue guardado.</p>
        {!offline && <button className="btn primary" type="button" onClick={() => window.location.reload()}>Reintentar</button>}
        <a className="btn ghost" href="#">Volver al inicio</a>
      </div>
    </main>
  );
}
