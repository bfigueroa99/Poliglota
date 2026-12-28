// El estado de la app: el contenido, el progreso, la cuenta y la ruta.
// - Contenido: el que viene empaquetado con la app; si hay servidor, se reemplaza por el de la API (el que se
//   edita en el admin de Django).
// - Progreso: siempre en el navegador. Con una cuenta, además se fusiona con el del servidor al entrar y se sube
//   después de cada cambio, así se sincroniza entre dispositivos.
// - Ruta: en el hash de la URL, para que el build funcione como archivos estáticos en cualquier carpeta.

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api, type User } from './api';
import { adoptSaved, catchUpAchievements, mergeProgress, type Progress } from './core/game';
import { loadLastAccount, loadProgress, progressFromStorageEvent, repairDates, saveLastAccount, saveProgress } from './core/storage';
import { isDay } from './core/history';
import { assignmentHash, parseAssignment, type Assignment } from './core/assignment';
import type { Track, TrackSummary } from './core/types';
import { BUNDLED_TRACKS, loadBundledTrack } from './content';
import { knownContent } from './content/known';
import { toSummary } from './content/summary';
import { loading } from './pwa/loading';
import { applyReading } from './ui/reading';
import { KeyboardLayoutContext } from './ui/Keyboard';
import { layoutOf } from './core/keyboardLayout';

// ¿Hay servidor? Se pregunta al abrir la app. Cargar una pista espera la respuesta (como mucho un momento), para
// preferir el contenido del servidor, que es el que se edita en el admin. Si no había y vuelve la red, ver
// `tracksFromServer`.
let resolveProbe: (online: boolean) => void = () => {};
let probe = new Promise<boolean>((r) => {
  resolveProbe = r;
});
const probeOrTimeout = () => Promise.race([probe, new Promise<boolean>((r) => setTimeout(() => r(false), 1500))]);

/** Cuánto se espera al servidor antes de decidir algo sin él (cerrar el examen): con más, la app parece colgada. */
export const SERVER_WAIT_MS = 4000;

/**
 * Lo que se espera entre un intento y otro cuando la red avisa que volvió y el servidor todavía no contesta (el wifi
 * conecta antes de tener internet). Unos dos minutos en total: donde no hay servidor, como en un hosting estático, se
 * deja de insistir hasta que la red vuelva otra vez.
 */
export const RETRY_DELAYS_MS = [1, 2, 4, 8, 16, 30, 60].map((s) => s * 1000);

const trackCache = new Map<string, Promise<Track | null>>();

/**
 * Una pista completa: del servidor si responde; si no, la que viene con la app. Se pide una sola vez, salvo que no
 * llegue (sin red y sin tenerla guardada): entonces falla con `LoadError` y la próxima vez se vuelve a pedir.
 */
export function loadTrack(id: string): Promise<Track | null> {
  let p = trackCache.get(id);
  if (!p) {
    p = (async () => {
      if (await probeOrTimeout()) {
        const res = await api.track(id);
        if (res.ok) return knownContent(res.data.track);
      }
      const bundled = loadBundledTrack(id);
      return bundled ? await loading(bundled) : null;
    })();
    trackCache.set(id, p);
    const failed = p;
    failed.catch(() => {
      if (trackCache.get(id) === failed) trackCache.delete(id);
    });
  }
  return p;
}

/**
 * Desde ahora las pistas salen del servidor, y las que ya se habían cargado se vuelven a pedir. Va junto con el cambio
 * del índice: con el del servidor y las pistas del paquete, un nivel agregado en el admin se vería y no se encontraría.
 */
function tracksFromServer(): void {
  probe = Promise.resolve(true);
  trackCache.clear();
}

/** `offline`: no hay servidor; `saving`/`saved`/`error`: estado de la última subida del progreso. */
export type SyncState = 'offline' | 'idle' | 'saving' | 'saved' | 'error';

interface GameState {
  progress: Progress;
  setProgress: (p: Progress | ((prev: Progress) => Progress)) => void;
  /** El índice de las pistas: para jugar un nivel, la pista completa se pide con `useFullTrack`. */
  tracks: TrackSummary[];
  /** Si hay un backend respondiendo. */
  online: boolean;
  /** Todavía no se sabe si hay backend (la primera pregunta no volvió): no hay que afirmar que no lo hay. */
  checking: boolean;
  user: User | null;
  /**
   * La cuenta con que se entró en este navegador la última vez que hubo servidor (null si se salió o nunca se
   * entró). Sin servidor, dice a quién se le subirá lo jugado cuando vuelva.
   */
  lastAccount: string | null;
  sync: SyncState;
  /**
   * El último progreso que el servidor dijo tener guardado (al traerlo o al subirlo), o null sin cuenta. Sirve para
   * pedirle algo que depende de lo guardado, como el código de un certificado, recién cuando ya lo tiene.
   */
  serverProgress: Progress | null;
  /**
   * Con cuenta, trae el progreso que el servidor guarda ahora (lo que subió otro dispositivo), para decidir algo con
   * él: el examen se cierra sobre lo de los dos (#119). Null sin cuenta, sin red o si el servidor no contesta a
   * tiempo: entonces se decide con lo de este dispositivo.
   */
  fetchServerProgress: () => Promise<Progress | null>;
  register: (username: string, password: string) => Promise<string[] | null>;
  login: (username: string, password: string) => Promise<string[] | null>;
  /** Cierra la sesión; si el servidor no la cerró, devuelve los errores y la sesión sigue abierta. */
  logout: () => Promise<string[] | null>;
  /**
   * Borra la cuenta en el servidor (pide la contraseña) y cierra la sesión. Lo jugado sigue en este navegador. Si el
   * servidor no la borró, devuelve los errores y todo sigue como estaba.
   */
  deleteAccount: (password: string) => Promise<string[] | null>;
}

const GameContext = createContext<GameState | null>(null);

export function GameProvider({ children }: { children: ReactNode }) {
  // Lo que el progreso ya ganó se anota solo, sin festejo, con cada cambio que no sale de una partida: al abrir la app,
  // al importar, al fusionar con el servidor o con otra pestaña, y al llegar el contenido del servidor (ver
  // catchUpAchievements). Va en el mismo cambio, así ninguna pantalla alcanza a dibujar «10 de 10» con candado.
  const [progress, setCaughtUp] = useState<Progress>(() => catchUpAchievements(loadProgress(), BUNDLED_TRACKS, new Date()));
  const [tracks, setTracks] = useState<TrackSummary[]>(BUNDLED_TRACKS);
  const tracksNow = useRef(tracks);
  const setProgress = useCallback((next: Progress | ((prev: Progress) => Progress)) => {
    setCaughtUp((prev) => catchUpAchievements(typeof next === 'function' ? next(prev) : next, tracksNow.current, new Date()));
  }, []);
  useEffect(() => {
    tracksNow.current = tracks;
    setCaughtUp((p) => catchUpAchievements(p, tracks, new Date()));
  }, [tracks]);
  const [online, setOnline] = useState(false);
  const [checking, setChecking] = useState(true);
  const [user, setUserState] = useState<User | null>(null);
  const [lastAccount, setLastAccount] = useState<string | null>(loadLastAccount);
  // La sesión que dice el servidor se recuerda en el navegador: así, cuando no responda, se sabe a quién avisar.
  const setUser = useCallback((u: User | null) => {
    setUserState(u);
    setLastAccount(u?.username ?? null);
    saveLastAccount(u?.username ?? null);
  }, []);
  const [sync, setSync] = useState<SyncState>('offline');
  const [serverProgress, setServerProgress] = useState<Progress | null>(null);
  // Lo último que se subió, para no repetir subidas iguales; y si ya se fusionó con el servidor. `merged` es
  // estado, no una ref: al fusionar tiene que volver a correr la subida aunque el progreso no cambie (una cuenta
  // nueva, sin nada guardado, igual tiene que recibir lo que ya había en el navegador).
  const lastSynced = useRef<string>('');
  const [merged, setMerged] = useState(false);
  // Las veces que volvió la red con la app abierta (issue #169): cada una vuelve a preguntar por el servidor y la
  // sesión. Lo jugado sin red no se sube tal cual: otro dispositivo pudo jugar entretanto, así que antes se fusiona de
  // nuevo, y mientras tanto ningún cambio sube solo.
  const [reconnections, setReconnections] = useState(0);
  // Las veces que se entró o se salió de una cuenta desde aquí. Una respuesta pedida antes de la última es de la sesión
  // anterior: si llega después, no vale.
  const sessionChanges = useRef(0);
  useEffect(() => {
    const onOnline = () => {
      setMerged(false);
      setReconnections((n) => n + 1);
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, []);

  useEffect(() => saveProgress(progress), [progress]);

  // Los ajustes de lectura van a la página antes de dibujar (así no se ve un instante la letra de otro tamaño), y otra
  // vez cada vez que cambian: en Ajustes, al fusionar con el servidor o con otra pestaña.
  useLayoutEffect(() => applyReading(progress.reading), [progress.reading]);

  // Otra pestaña guardó el progreso (jugó, importó o borró): esta lo adopta. Si no, su próximo guardado pisaría
  // lo de la otra con la copia vieja que tiene en memoria.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      const p = progressFromStorageEvent(e);
      if (p) setProgress((prev) => (JSON.stringify(prev) === e.newValue ? prev : p));
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Al entrar a la cuenta: trae el progreso del servidor, lo fusiona con el local y sube el resultado. Una sola
  // vez a la vez: también la llama, como reintento, el efecto que sube los cambios.
  const pulling = useRef<number | null>(null);
  const pullAndMerge = useCallback(async () => {
    const session = sessionChanges.current;
    if (pulling.current === session) return;
    pulling.current = session;
    try {
      const res = await api.getProgress();
      if (session !== sessionChanges.current) return;
      if (!res.ok) {
        setSync(res.offline ? 'offline' : 'error');
        return;
      }
      setMerged(true);
      // Lo guardado antes de que el servidor revisara sus fechas puede traer una que hoy rechaza (repairDates).
      const saved = res.data.progress ? repairDates(res.data.progress) : null;
      setServerProgress(saved);
      setProgress((local) => (saved ? mergeProgress(local, saved) : local));
      lastSynced.current = '';
      setSync('idle');
    } finally {
      if (pulling.current === session) pulling.current = null;
    }
  }, []);

  // Al abrir la app, y cuando vuelve la red: ¿hay servidor? ¿hay sesión? Y el contenido de la API, si responde.
  useEffect(() => {
    let alive = true;
    void (async () => {
      let session = sessionChanges.current;
      let me = await api.me();
      resolveProbe(me.ok);
      if (!alive) return;
      setChecking(false);
      if (reconnections > 0) {
        for (const delay of RETRY_DELAYS_MS) {
          if (me.ok) break;
          await new Promise((r) => setTimeout(r, delay));
          // Si la red se volvió a cortar, el próximo aviso empieza de nuevo.
          if (!alive || !navigator.onLine) return;
          session = sessionChanges.current;
          me = await api.me();
          if (!alive) return;
        }
      }
      if (!me.ok) return;
      setOnline(true);
      if (session === sessionChanges.current) {
        setSync('idle');
        void api.csrf();
        setUser(me.data.user);
        if (me.data.user) void pullAndMerge();
      }
      const t = await api.trackSummaries();
      if (!alive || !t.ok || t.data.tracks.length === 0) return;
      if (reconnections > 0) tracksFromServer();
      setTracks(t.data.tracks.map(toSummary));
    })();
    return () => {
      alive = false;
    };
  }, [pullAndMerge, setUser, reconnections]);

  // Con sesión, cada cambio del progreso se sube (agrupando los cambios seguidos). Si la fusión al entrar falló,
  // un cambio la reintenta (así lo promete el perfil): sin fusionar, subir pisaría lo guardado en el servidor.
  useEffect(() => {
    if (!user) return;
    if (!merged) {
      void pullAndMerge();
      return;
    }
    const json = JSON.stringify(progress);
    if (json === lastSynced.current) return;
    const timer = window.setTimeout(async () => {
      setSync('saving');
      const session = sessionChanges.current;
      const res = await api.putProgress(progress);
      if (session !== sessionChanges.current) return;
      if (res.ok) {
        lastSynced.current = json;
        setSync('saved');
        setServerProgress(res.data.progress ?? progress);
        // De las compras y del look, el servidor guarda lo que vale (cobra lo de hoy, quita lo que no alcanza, pone lo
        // de entrada en vez de lo que no se tiene) en vez de rechazar todo: aquí se adopta, y si cambió, se sube de
        // nuevo ya de acuerdo con el servidor.
        const saved = res.data.progress;
        if (saved) setProgress((local) => adoptSaved(local, progress, saved));
      } else setSync(res.offline ? 'offline' : 'error');
    }, 800);
    return () => window.clearTimeout(timer);
  }, [progress, user, merged, pullAndMerge]);

  const fetchServerProgress = useCallback(async (): Promise<Progress | null> => {
    if (!user) return null;
    let timer = 0;
    const late = new Promise<null>((r) => {
      timer = window.setTimeout(() => r(null), SERVER_WAIT_MS);
    });
    const res = await Promise.race([api.getProgress(), late]);
    window.clearTimeout(timer);
    if (!res?.ok || !res.data.progress) return null;
    const saved = repairDates(res.data.progress);
    setServerProgress(saved);
    return saved;
  }, [user]);

  const enter = useCallback(
    async (kind: 'register' | 'login', username: string, password: string): Promise<string[] | null> => {
      await api.csrf();
      const res = kind === 'register' ? await api.register(username, password) : await api.login(username, password);
      // Sin red, o un servidor que no contestó JSON (un 502 del proxy): las dos llegan como `offline`.
    if (!res.ok) return res.offline ? ['No hay conexión con el servidor. Prueba de nuevo en un rato.'] : res.errors;
      sessionChanges.current += 1;
      setUser(res.data.user);
      await pullAndMerge();
      return null;
    },
    [pullAndMerge, setUser],
  );

  // Lo que queda al salir de la cuenta, al cerrar la sesión o al borrarla: sin usuario ni progreso del servidor, y el
  // contador de sesiones sube para que una subida en vuelo no escriba su resultado.
  const signedOut = useCallback(() => {
    sessionChanges.current += 1;
    setUser(null);
    setMerged(false);
    setServerProgress(null);
    lastSynced.current = '';
    setSync(online ? 'idle' : 'offline');
  }, [online, setUser]);

  const logout = useCallback(async (): Promise<string[] | null> => {
    // Como al entrar: el token CSRF fresco antes del POST. Si el servidor no cerró la sesión, la cookie sigue viva y al
    // recargar la app volvería a entrar sola: no se da por cerrada (en un computador compartido, el siguiente entraría).
    await api.csrf();
    const res = await api.logout();
    if (!res.ok) return res.offline ? ['No se pudo hablar con el servidor: la sesión sigue abierta. Prueba de nuevo en un rato.'] : res.errors;
    signedOut();
    return null;
  }, [signedOut]);

  const deleteAccount = useCallback(
    async (password: string): Promise<string[] | null> => {
      await api.csrf();
      const res = await api.deleteAccount(password);
      // Sin respuesta no se sabe si se borró: la sesión se deja como está, y volver a intentarlo dirá qué pasó (si ya
      // no existe, el servidor contesta 401 y la app sale de la cuenta al recargar).
      if (!res.ok) return res.offline ? ['No se pudo hablar con el servidor: la cuenta sigue igual. Prueba de nuevo en un rato.'] : res.errors;
      signedOut();
      return null;
    },
    [signedOut],
  );

  const value = useMemo(
    () => ({
      progress,
      setProgress,
      tracks,
      online,
      checking,
      user,
      lastAccount,
      sync,
      serverProgress,
      fetchServerProgress,
      register: (u: string, p: string) => enter('register', u, p),
      login: (u: string, p: string) => enter('login', u, p),
      logout,
      deleteAccount,
    }),
    [progress, tracks, online, checking, user, lastAccount, sync, serverProgress, fetchServerProgress, enter, logout, deleteAccount],
  );
  // La distribución del teclado de la mecanografía (#238): la leen el teclado de la pantalla, su mapa de calor y la
  // animación de las lecciones, sin pasarla por cada pantalla.
  return (
    <GameContext.Provider value={value}>
      <KeyboardLayoutContext.Provider value={layoutOf(progress.keyboard)}>{children}</KeyboardLayoutContext.Provider>
    </GameContext.Provider>
  );
}

export function useGame(): GameState {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame fuera de GameProvider');
  return ctx;
}

/** El resumen de una pista, del índice vigente (el de la API si hay servidor). */
export function useTrack(id: string): TrackSummary | undefined {
  const { tracks } = useGame();
  return tracks.find((t) => t.id === id);
}

/** Una pista completa (lecciones y ejercicios). `undefined` mientras carga; `null` si no existe. */
export function useFullTrack(id: string | null): Track | null | undefined {
  const [state, setState] = useState<{ id: string | null; track: Track | null | undefined }>({ id, track: undefined });
  useEffect(() => {
    if (!id) return;
    let alive = true;
    setState({ id, track: undefined });
    loadTrack(id).then(
      (track) => {
        if (alive) setState({ id, track });
      },
      // Lanzarlo al dibujar lo lleva a ui/LoadBoundary.tsx, que dice qué pasó.
      (error) => {
        if (alive) setState(() => { throw error; });
      },
    );
    return () => {
      alive = false;
    };
  }, [id]);
  return state.id === id ? state.track : undefined;
}

/** Varias pistas completas a la vez (para el repaso, que mezcla ejercicios de distintas pistas). */
export function useFullTracks(ids: string[]): Track[] | undefined {
  const key = ids.join(',');
  const [tracks, setTracks] = useState<{ key: string; tracks: Track[] } | null>(null);
  useEffect(() => {
    let alive = true;
    Promise.all(key ? key.split(',').map(loadTrack) : []).then(
      (list) => {
        if (alive) setTracks({ key, tracks: list.filter((t): t is Track => t !== null) });
      },
      (error) => {
        if (alive) setTracks(() => { throw error; });
      },
    );
    return () => {
      alive = false;
    };
  }, [key]);
  return tracks?.key === key ? tracks.tracks : undefined;
}

// ── Rutas ─────────────────────────────────────────────────────────────────────

/**
 * Una sección del perfil a la que se puede llegar directo: el id de la sección en la página. `estilo` es la vitrina
 * («Probarla», en el aviso de un logro que abre algo); `tienda`, la tienda dentro de ella (el saldo de la barra de
 * arriba). App la desplaza hasta arriba y le da el foco a su título.
 */
export type ProfileSection = 'estilo' | 'tienda';

export type Route =
  | { name: 'home' }
  | { name: 'track'; trackId: string }
  | { name: 'level'; trackId: string; levelId: string }
  /** Con `friendCode`, el enlace de una invitación: la racha con amigos con el código puesto (screens/profile/Friends.tsx). */
  | { name: 'profile'; section?: ProfileSection; friendCode?: string }
  | { name: 'ranking' }
  | { name: 'dojo' }
  | { name: 'review' }
  | { name: 'practice'; trackId: string; worldIndex?: number }
  /** El repaso rápido de un nivel terminado, desde su nodo en el mapa. */
  | { name: 'quick'; trackId: string; levelId: string }
  | { name: 'placement'; trackId: string; worldIndex: number }
  | { name: 'daily' }
  /** El reto de código del día: la cuarta parte del reto, opcional y aparte de las otras tres. */
  /** Con `day`, el de un día anterior (#313). */
  | { name: 'dailyCode'; day?: string }
  | { name: 'ahead' }
  | { name: 'legendary'; trackId: string; levelId: string }
  /** El desafío que ofreció la ronda limpia de un nivel, a medias: el nivel pone este enlace al aceptarlo (#240). */
  | { name: 'challenge'; trackId: string; levelId: string }
  /** La guía de un mundo; con `levelId`, abierta en la lección de ese nivel (un resultado del buscador). */
  | { name: 'guide'; trackId: string; worldIndex: number; levelId?: string }
  /** La hoja de referencia de un mundo: el código y los consejos de sus lecciones, para consultar o imprimir (#443). */
  | { name: 'reference'; trackId: string; worldIndex: number }
  | { name: 'puzzles' }
  | { name: 'puzzle'; kind: string; puzzleId: string }
  | { name: 'workshops' }
  | { name: 'workshop'; workshopId: string }
  | { name: 'certification'; trackId: string }
  | { name: 'exam'; trackId: string }
  | { name: 'certificate'; trackId: string }
  | { name: 'verify'; code: string }
  /** Una tarea por enlace: un título y una lista de niveles (core/assignment.ts, #414). */
  | { name: 'assignment'; assignment: Assignment };

// Las rutas son nombres simples (letras, dígitos y guiones), que también viajan en el enlace de un artefacto:
// `#pista-rust`, `#nivel-rust--hola-mundo`, `#perfil`, `#ranking`, `#practica`, `#repaso`, `#practica-rust`,
// `#prueba-rust--2`, `#reto`, `#reto-codigo`, `#reto-codigo-2026-12-20`, `#repaso-adelantado`, `#repaso-rapido-rust--hola-mundo`, `#leyenda-rust--hola-mundo`, `#desafio-rust--hola-mundo`, `#guia-rust--2`,
// `#guia-rust--2--hola-mundo`, `#referencia-rust--2`, `#puzzles`,
// `#puzzle-laberinto--primeros-pasos`, `#perfil-estilo`, `#perfil-tienda`, `#talleres`, `#taller-bitacora-de-a-bordo`,
// `#certificacion-rust`, `#examen-rust`, `#certificado-rust`, `#verificar-<código>`, `#amigos-<código>`. Los ids no llevan `--` (lo revisan
// el validador y las pruebas de los puzzles y de los talleres). La excepción es la tarea, que lleva una lista y un título
// libre: `#tarea-python/hola,python/bucles--Bucles%20para%20el%20lunes` (core/assignment.ts).

/** Un código de invitación, con el alfabeto y el largo de `backend/progress/certification.py`. */
const FRIEND_CODE = /^[2-9A-HJKMNP-Z]{10}$/;

/** Lo que `%XX` esconde. Un `%` suelto (un enlace cortado o con algo pegado al final) queda tal cual: `decodeURIComponent`
 * falla con todo el texto, y sin ruta la página quedaba en blanco. */
const decodeHash = (text: string) =>
  text.replace(/(?:%[0-9a-f]{2})+/gi, (bytes) => {
    try {
      return decodeURIComponent(bytes);
    } catch {
      return bytes;
    }
  });

export function parseRoute(hash: string): Route {
  const h = decodeHash(hash.replace(/^#\/?/, ''));
  if (h === 'perfil') return { name: 'profile' };
  if (h === 'perfil-estilo') return { name: 'profile', section: 'estilo' };
  if (h === 'perfil-tienda') return { name: 'profile', section: 'tienda' };
  if (h.startsWith('amigos-')) {
    // Sin el guion, y sin el punto o el paréntesis que quede pegado. Uno cortado abre el perfil sin código: ahí se puede escribir a mano.
    const code = h.slice(7).replace(/[^0-9a-z]/gi, '').toUpperCase();
    return FRIEND_CODE.test(code) ? { name: 'profile', friendCode: code } : { name: 'profile' };
  }
  if (h === 'practica' || h === 'dojo') return { name: 'dojo' };
  if (h === 'repaso') return { name: 'review' };
  if (h === 'repaso-adelantado') return { name: 'ahead' };
  if (h === 'reto') return { name: 'daily' };
  if (h === 'reto-codigo') return { name: 'dailyCode' };
  if (h.startsWith('reto-codigo-')) {
    const day = h.slice(12);
    return isDay(day) ? { name: 'dailyCode', day } : { name: 'dailyCode' };
  }
  if (h.startsWith('practica-') && h.length > 9) {
    // La de un mundo, desde su nodo en el mapa: `practica-vim--2`.
    const m = /^practica-(.+)--(\d+)$/.exec(h);
    return m ? { name: 'practice', trackId: m[1], worldIndex: Number(m[2]) } : { name: 'practice', trackId: h.slice(9) };
  }
  if (h.startsWith('prueba-')) {
    const m = /^prueba-(.+)--(\d+)$/.exec(h);
    if (m) return { name: 'placement', trackId: m[1], worldIndex: Number(m[2]) };
  }
  if (h.startsWith('guia-')) {
    const m = /^guia-(.+?)--(\d+)(?:--(.+))?$/.exec(h);
    if (m) return m[3] ? { name: 'guide', trackId: m[1], worldIndex: Number(m[2]), levelId: m[3] } : { name: 'guide', trackId: m[1], worldIndex: Number(m[2]) };
  }
  if (h.startsWith('referencia-')) {
    const m = /^referencia-(.+?)--(\d+)$/.exec(h);
    if (m) return { name: 'reference', trackId: m[1], worldIndex: Number(m[2]) };
  }
  if (h.startsWith('repaso-rapido-')) {
    const rest = h.slice(14);
    const sep = rest.indexOf('--');
    if (sep > 0 && sep + 2 < rest.length) return { name: 'quick', trackId: rest.slice(0, sep), levelId: rest.slice(sep + 2) };
  }
  if (h.startsWith('leyenda-')) {
    const rest = h.slice(8);
    const sep = rest.indexOf('--');
    if (sep > 0 && sep + 2 < rest.length) return { name: 'legendary', trackId: rest.slice(0, sep), levelId: rest.slice(sep + 2) };
  }
  if (h.startsWith('desafio-')) {
    const rest = h.slice(8);
    const sep = rest.indexOf('--');
    if (sep > 0 && sep + 2 < rest.length) return { name: 'challenge', trackId: rest.slice(0, sep), levelId: rest.slice(sep + 2) };
  }
  if (h === 'puzzles') return { name: 'puzzles' };
  if (h.startsWith('puzzle-')) {
    const rest = h.slice(7);
    const sep = rest.indexOf('--');
    if (sep > 0 && sep + 2 < rest.length) return { name: 'puzzle', kind: rest.slice(0, sep), puzzleId: rest.slice(sep + 2) };
  }
  if (h === 'talleres') return { name: 'workshops' };
  if (h.startsWith('taller-') && h.length > 7) return { name: 'workshop', workshopId: h.slice(7) };
  if (h.startsWith('certificacion-') && h.length > 14) return { name: 'certification', trackId: h.slice(14) };
  if (h.startsWith('examen-') && h.length > 7) return { name: 'exam', trackId: h.slice(7) };
  if (h.startsWith('certificado-') && h.length > 12) return { name: 'certificate', trackId: h.slice(12) };
  if (h.startsWith('verificar-') && h.length > 10) return { name: 'verify', code: h.slice(10) };
  if (h.startsWith('tarea-')) return { name: 'assignment', assignment: parseAssignment(h.slice(6)) };
  if (h === 'ranking') return { name: 'ranking' };
  if (h.startsWith('pista-') && h.length > 6) return { name: 'track', trackId: h.slice(6) };
  if (h.startsWith('nivel-')) {
    const rest = h.slice(6);
    const sep = rest.indexOf('--');
    if (sep > 0 && sep + 2 < rest.length) return { name: 'level', trackId: rest.slice(0, sep), levelId: rest.slice(sep + 2) };
  }
  return { name: 'home' };
}

export function hrefFor(r: Route): string {
  switch (r.name) {
    case 'track':
      return `#pista-${r.trackId}`;
    case 'level':
      return `#nivel-${r.trackId}--${r.levelId}`;
    case 'profile':
      if (r.friendCode) return `#amigos-${r.friendCode}`;
      return r.section ? `#perfil-${r.section}` : '#perfil';
    case 'dojo':
      return '#practica';
    case 'review':
      return '#repaso';
    case 'practice':
      return r.worldIndex === undefined ? `#practica-${r.trackId}` : `#practica-${r.trackId}--${r.worldIndex}`;
    case 'placement':
      return `#prueba-${r.trackId}--${r.worldIndex}`;
    case 'quick':
      return `#repaso-rapido-${r.trackId}--${r.levelId}`;
    case 'legendary':
      return `#leyenda-${r.trackId}--${r.levelId}`;
    case 'challenge':
      return `#desafio-${r.trackId}--${r.levelId}`;
    case 'guide':
      return r.levelId ? `#guia-${r.trackId}--${r.worldIndex}--${r.levelId}` : `#guia-${r.trackId}--${r.worldIndex}`;
    case 'reference':
      return `#referencia-${r.trackId}--${r.worldIndex}`;
    case 'ranking':
      return '#ranking';
    case 'daily':
      return '#reto';
    case 'dailyCode':
      return r.day ? `#reto-codigo-${r.day}` : '#reto-codigo';
    case 'ahead':
      return '#repaso-adelantado';
    case 'puzzles':
      return '#puzzles';
    case 'puzzle':
      return `#puzzle-${r.kind}--${r.puzzleId}`;
    case 'workshops':
      return '#talleres';
    case 'workshop':
      return `#taller-${r.workshopId}`;
    case 'certification':
      return `#certificacion-${r.trackId}`;
    case 'exam':
      return `#examen-${r.trackId}`;
    case 'certificate':
      return `#certificado-${r.trackId}`;
    case 'verify':
      return `#verificar-${r.code}`;
    case 'assignment':
      return assignmentHash(r.assignment);
    default:
      return '#';
  }
}

export function navigate(r: Route): void {
  window.location.hash = hrefFor(r);
}

export function useRoute(): Route {
  const [hash, setHash] = useState(() => window.location.hash);
  const onChange = useCallback(() => {
    setHash(window.location.hash);
    window.scrollTo({ top: 0 });
  }, []);
  useEffect(() => {
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, [onChange]);
  return useMemo(() => parseRoute(hash), [hash]);
}
