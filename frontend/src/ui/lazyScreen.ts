// Las pantallas que se bajan aparte (#544): todas menos el inicio. El JavaScript inicial lleva el inicio, la barra y las
// reglas del juego; el jugador de niveles, el editor Vim, el perfil, la práctica, la certificación y las demás llegan
// al abrirlas, o antes, cuando el navegador queda libre después del primer dibujo (`preloadScreens`, main.tsx).
//
// Con React.lazy a secas, cada pantalla pasaría por su «Cargando…» la primera vez aunque su archivo ya hubiera llegado
// (lazy siempre espera una vuelta de la promesa). Aquí, si el módulo ya llegó, lazy recibe una promesa que se cumple en
// el acto y la pantalla se dibuja sin Suspense: React mira si la promesa ya se cumplió justo después de llamar a `then`.

import { createElement, lazy, type ComponentType } from 'react';
import { loading } from '../pwa/loading';

const PRELOADS: (() => Promise<unknown>)[] = [];

/** Un módulo de pantallas que se baja aparte, y de él, los componentes que se usan. */
export interface LazyModule<M> {
  /** El componente `name` del módulo, con React.lazy: se dibuja sin Suspense si el módulo ya llegó. */
  pick<K extends keyof M>(name: K): M[K];
  /** Lo baja si no está. Un fallo (sin red) no queda guardado: la vez siguiente se intenta de nuevo, también al dibujar. */
  preload(): Promise<M>;
}

export function lazyModule<M>(load: () => Promise<M>): LazyModule<M> {
  let mod: M | undefined;
  let pending: Promise<M> | undefined;
  const preload = () =>
    (pending ??= loading(load()).then(
      (m) => (mod = m),
      (e: unknown) => {
        pending = undefined;
        throw e;
      },
    ));
  PRELOADS.push(preload);
  const now = <T>(value: T) => ({ then: (resolve: (v: T) => void) => resolve(value) }) as unknown as Promise<T>;
  return {
    pick: (name) => {
      // React.lazy guarda el rechazo para siempre: después de un fallo (sin red), la pantalla se quedaría en «No se
      // pudo cargar» hasta recargar la página. Por eso un fallo cambia el lazy por uno nuevo, y volver a la pantalla
      // (ui/LoadBoundary.tsx se limpia al cambiar de ruta) la intenta de nuevo.
      const make = () =>
        lazy(() => {
          const as = (m: M) => ({ default: m[name] as unknown as ComponentType<object> });
          if (mod) return now(as(mod));
          return preload().then(as, (e: unknown) => {
            current = make();
            throw e;
          });
        });
      let current = make();
      const Screen = (props: object) => createElement(current, props);
      return Screen as unknown as M[typeof name];
    },
    preload,
  };
}

/** Baja todas las pantallas aparte. Sin red, lo que falla se intenta otra vez al abrir esa pantalla. */
export function preloadScreens(): Promise<unknown> {
  return Promise.allSettled(PRELOADS.map((p) => p()));
}
