// Lo que la página sabe de su dispositivo: si hay red, si la app quedó guardada para jugar sin ella y si la que está
// abierta es una versión vieja. Y el registro del service worker (worker.ts), que es quien la guarda.
//
// Nada se recarga solo: una versión nueva se avisa (ui/DeviceNotice.tsx) y el jugador elige cuándo, para no cortarle una
// partida. Al abrir o recargar la app con red siempre llega la última.

import { useSyncExternalStore } from 'react';
import type { VersionMessage } from './worker';

export interface Device {
  /** El dispositivo no tiene red. Que el servidor no conteste es otra cosa: eso lo dice `online` de state.tsx. */
  offline: boolean;
  /** Toda la app está guardada en este dispositivo. */
  saved: boolean;
  /** Hay otra versión a cargo: la de esta página quedó vieja. */
  outdated: boolean;
}

let device: Device = { offline: typeof navigator !== 'undefined' && !navigator.onLine, saved: false, outdated: false };
const listeners = new Set<() => void>();

function update(patch: Partial<Device>): void {
  device = { ...device, ...patch };
  for (const tell of listeners) tell();
}

const readNetwork = () => update({ offline: !navigator.onLine });

function subscribe(tell: () => void): () => void {
  if (listeners.size === 0) {
    window.addEventListener('online', readNetwork);
    window.addEventListener('offline', readNetwork);
  }
  listeners.add(tell);
  // Lo que cambió antes de que alguien escuchara.
  if (device.offline === navigator.onLine) readNetwork();
  return () => {
    listeners.delete(tell);
    if (listeners.size > 0) return;
    window.removeEventListener('online', readNetwork);
    window.removeEventListener('offline', readNetwork);
  };
}

export function useDevice(): Device {
  return useSyncExternalStore(subscribe, () => device);
}

/** Cada cuánto, a lo más, una app que sigue abierta pregunta si hay una versión nueva. */
export const UPDATE_CHECK_MS = 60 * 60 * 1000;

/** El service worker del navegador, si lo hay. En un marco aislado, solo leer la propiedad lanza SecurityError. */
function browserContainer(): ServiceWorkerContainer | undefined {
  try {
    return navigator.serviceWorker;
  } catch {
    return undefined;
  }
}

/** Registra el service worker cuando la página terminó de cargar. Sin soporte (http, un marco aislado), no hace nada. */
export function startOffline(container: ServiceWorkerContainer | undefined = browserContainer()): void {
  if (!container) return;
  // El programa de esta página, con su hash: si la versión que tomó el control no lo trae, esta es otra.
  const entry = document.querySelector<HTMLScriptElement>('script[type="module"][src]')?.src;
  container.addEventListener('message', (e: MessageEvent<VersionMessage>) => {
    if (e.data?.type !== 'poliglota:version' || !entry) return;
    update({ outdated: !e.data.files.some((file) => new URL(file, document.baseURI).href === entry) });
  });
  void container.ready.then(() => update({ saved: true }));

  const register = async () => {
    let registration: ServiceWorkerRegistration;
    try {
      registration = await container.register(new URL('sw.js', document.baseURI));
    } catch {
      // El navegador no lo permitió o no se pudo bajar: la app sigue como una página cualquiera.
      return;
    }
    // Instalada, se le pide al navegador que no borre lo guardado (el progreso incluido) si le falta espacio.
    if (window.matchMedia?.('(display-mode: standalone)').matches) void navigator.storage?.persist?.().catch(() => {});
    // El navegador busca una versión nueva al abrir la app; la que queda abierta por días lo pregunta aquí.
    let checked = Date.now();
    const check = () => {
      if (document.visibilityState !== 'visible' || Date.now() - checked < UPDATE_CHECK_MS) return;
      checked = Date.now();
      registration.update().catch(() => {});
    };
    document.addEventListener('visibilitychange', check);
    window.addEventListener('hashchange', check);
  };
  if (document.readyState === 'complete') void register();
  else window.addEventListener('load', () => void register(), { once: true });
}
