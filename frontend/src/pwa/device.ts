// Lo que la página sabe de su dispositivo: si hay red, si la app quedó guardada para jugar sin ella, si Python también
// (issue #412) y si la que está abierta es una versión vieja. Y el registro del service worker (worker.ts), que es quien
// la guarda.
//
// Nada se recarga solo: una versión nueva se avisa (ui/DeviceNotice.tsx) y el jugador elige cuándo, para no cortarle una
// partida. Al abrir o recargar la app con red siempre llega la última.

import { useSyncExternalStore } from 'react';
import type { PythonReply, PythonRequest, VersionMessage } from './worker';

export interface Device {
  /** El dispositivo no tiene red. Que el servidor no conteste es otra cosa: eso lo dice `online` de state.tsx. */
  offline: boolean;
  /** Toda la app está guardada en este dispositivo. */
  saved: boolean;
  /** Hay otra versión a cargo: la de esta página quedó vieja. */
  outdated: boolean;
  /** Python en este dispositivo. */
  python: PythonOffline;
}

/**
 * `unknown` mientras el worker no conteste (o si no hay worker); `saving` con el avance en bytes; `failed` si la última
 * vez que se pidió guardarlo no se pudo. `total` es lo que pesa la carpeta entera.
 */
export interface PythonOffline {
  state: 'unknown' | 'missing' | 'saving' | 'saved' | 'failed';
  done: number;
  total: number;
}

const initial = (): Device => ({
  offline: typeof navigator !== 'undefined' && !navigator.onLine,
  saved: false,
  outdated: false,
  python: { state: 'unknown', done: 0, total: 0 },
});

let device: Device = initial();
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

/** El registro del worker, cuando ya hay uno a cargo: a su `active` (que cambia con cada versión) se le pide Python. */
let ready: { active: Pick<ServiceWorker, 'postMessage'> | null } | null = null;

/**
 * Si el worker deja de contestar a medio guardar (el navegador puede detenerlo), cuánto se espera antes de decir que no
 * se pudo: así el botón no queda para siempre en «guardando».
 */
export const PYTHON_STALL_MS = 120_000;

/** Los pedidos a Python que esperan respuesta: cada uno, con cómo cerrar su puerto y su plazo. */
const pending = new Set<() => void>();

/** Para las pruebas: vuelve al estado de una página recién abierta, sin worker ni pedidos pendientes. */
export function resetDevice(): void {
  for (const close of [...pending]) close();
  ready = null;
  device = initial();
  for (const tell of listeners) tell();
}

/** Le pide al worker el estado de Python, que lo guarde entero o que lo quite. Sin worker, no hace nada. */
export function askPython(action: PythonRequest['action']): void {
  const worker = ready?.active;
  if (!worker) return;
  if (action === 'save') update({ python: { ...device.python, state: 'saving', done: 0 } });
  const channel = new MessageChannel();
  let stall: ReturnType<typeof setTimeout> | undefined;
  const close = () => {
    clearTimeout(stall);
    channel.port1.close();
    pending.delete(close);
  };
  pending.add(close);
  const finish = (python: PythonOffline) => {
    close();
    update({ python });
  };
  // El plazo cuenta desde el último aviso: el worker avisa también mientras baja cada archivo.
  const wait = () => {
    clearTimeout(stall);
    stall = setTimeout(() => finish({ ...device.python, state: action === 'save' ? 'failed' : device.python.state, done: 0 }), PYTHON_STALL_MS);
  };
  channel.port1.onmessage = ({ data: reply }: MessageEvent<PythonReply>) => {
    if (reply.type === 'progress') {
      update({ python: { state: 'saving', done: reply.done, total: reply.total } });
      wait();
      return;
    }
    // Un guardado que termina sin Python guardado (otra pestaña lo quitó mientras bajaba, por ejemplo) no se guardó.
    const failed = reply.type === 'failed' || (action === 'save' && reply.state !== 'saved');
    finish({ state: failed ? 'failed' : reply.state, done: 0, total: reply.total });
  };
  wait();
  const request: PythonRequest = { type: 'poliglota:python', action };
  worker.postMessage(request, [channel.port2]);
}

/** Registra el service worker cuando la página terminó de cargar. Sin soporte (http, un marco aislado), no hace nada. */
export function startOffline(container: ServiceWorkerContainer | undefined = browserContainer()): void {
  if (!container) return;
  // El programa de esta página, con su hash: si la versión que tomó el control no lo trae, esta es otra.
  const entry = document.querySelector<HTMLScriptElement>('script[type="module"][src]')?.src;
  container.addEventListener('message', (e: MessageEvent<VersionMessage>) => {
    if (e.data?.type !== 'poliglota:version' || !entry) return;
    update({ outdated: !e.data.files.some((file) => new URL(file, document.baseURI).href === entry) });
    // Una versión nueva puede traer otra carpeta de Pyodide: lo guardado de la anterior ya no cuenta.
    if (device.python.state !== 'saving') askPython('status');
  });
  void container.ready.then((registration) => {
    ready = registration ?? null;
    update({ saved: true });
    askPython('status');
  });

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
