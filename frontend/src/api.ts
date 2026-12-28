// Cliente de la API del backend (Django, en `/api/`). Sesión con cookie y token CSRF, como pide Django.
// Si no hay servidor (la app servida como archivos estáticos, o el backend apagado), cada llamada devuelve
// `{ ok: false, offline: true }` y la app sigue funcionando con lo que tiene en el navegador.

import type { Progress } from './core/game';
import type { MedalGrade } from './core/medals';
import type { Track, TrackSummary } from './core/types';

export interface User {
  username: string;
}

export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; offline: true }
  | { ok: false; offline: false; status: number; errors: string[]; fieldErrors: Record<string, string[]> };

/**
 * La medalla que el jugador destaca en el ranking: la pista y su grado. El servidor solo la manda si el progreso
 * guardado la respalda; sin medalla, `null` (o nada, de un servidor de antes de las medallas).
 */
export interface FeaturedMedal {
  track: string;
  grade: MedalGrade;
}

export interface LeaderboardEntry {
  rank: number;
  username: string;
  xp: number;
  medal?: FeaturedMedal | null;
}

export interface Leaderboard {
  period: 'week' | 'all';
  entries: LeaderboardEntry[];
  me: { rank: number; xp: number; medal?: FeaturedMedal | null } | null;
}

/**
 * Un certificado emitido por el servidor, como lo ve cualquiera con su código: el nombre que eligió el jugador, la
 * pista y la fecha. Nada más de la cuenta.
 */
export interface IssuedCertificate {
  code: string;
  name: string;
  track: string;
  trackName: string;
  /** Fecha y hora ISO en que se reclamó. */
  issuedAt: string;
}

/**
 * La racha con amigos, como la ve quien tiene la sesión. De la otra persona llegan su nombre de usuario y los días que
 * llevan los dos hasta ayer (nunca si hoy ya jugó), y nada más; de una solicitud enviada, ni siquiera el nombre, hasta que la acepten.
 */
export interface FriendsList {
  friends: { id: string; username: string; days: number }[];
  /** Quienes usaron un código propio y esperan respuesta. */
  requests: { id: string; username: string }[];
  /** Las solicitudes propias sin respuesta, con el día en que se enviaron (`AAAA-MM-DD`). */
  sent: { id: string; on: string }[];
  /** El código vigente para invitar, si hay: sirve una vez y vence. */
  invite: { code: string; expiresAt: string } | null;
  blocked: { id: string; username: string }[];
  limit: number;
  /** `false` si la cuenta eligió «No quiero compartir mi racha»: no tiene amistades, solicitudes ni código, y no puede pedir. */
  sharing: boolean;
}

function csrfToken(): string {
  const m = /(?:^|;\s*)csrftoken=([^;]+)/.exec(document.cookie);
  if (!m) return '';
  try {
    return decodeURIComponent(m[1]);
  } catch {
    // Con un `%` suelto no se puede decodificar: va tal cual y decide el servidor. Si se lanzara, se leería como «sin red».
    return m[1];
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<ApiResult<T>> {
  let res: Response;
  try {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (method !== 'GET') headers['X-CSRFToken'] = csrfToken();
    res = await fetch(`/api/${path}`, {
      method,
      headers,
      credentials: 'same-origin',
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    return { ok: false, offline: true };
  }
  if (res.status === 204) return { ok: true, data: null as T };
  // Sin backend, un servidor estático contesta con HTML (o 404/502): para la app eso es "sin servidor".
  const type = res.headers.get('Content-Type') ?? '';
  if (!type.includes('application/json')) {
    return res.ok || res.status >= 500 || res.status === 404 ? { ok: false, offline: true } : fail(res.status, {});
  }
  let data: unknown;
  try {
    data = await res.json();
  } catch {
    return { ok: false, offline: true };
  }
  if (res.ok) return { ok: true, data: data as T };
  return fail(res.status, data);
}

function fail(status: number, data: unknown): ApiResult<never> {
  const d = (data ?? {}) as { error?: string; errors?: string[] | Record<string, string[]> };
  const errors: string[] = [];
  let fieldErrors: Record<string, string[]> = {};
  if (typeof d.error === 'string') errors.push(d.error);
  if (Array.isArray(d.errors)) errors.push(...d.errors);
  else if (d.errors && typeof d.errors === 'object') {
    fieldErrors = d.errors;
    errors.push(...Object.values(d.errors).flat());
  }
  if (errors.length === 0) errors.push(`El servidor tuvo un problema (código ${status}). Prueba de nuevo en un rato.`);
  return { ok: false, offline: false, status, errors, fieldErrors };
}

export const api = {
  /** Pide la cookie CSRF antes del primer POST. */
  csrf: () => request<null>('GET', 'csrf/'),
  me: () => request<{ user: User | null }>('GET', 'auth/me/'),
  register: (username: string, password: string) => request<{ user: User }>('POST', 'auth/register/', { username, password }),
  login: (username: string, password: string) => request<{ user: User }>('POST', 'auth/login/', { username, password }),
  logout: () => request<{ user: null }>('POST', 'auth/logout/', {}),
  /** Borra la cuenta de la sesión y todo lo suyo en el servidor, y cierra la sesión. Pide la contraseña. */
  deleteAccount: (password: string) => request<{ user: null }>('POST', 'auth/delete/', { password }),
  getProgress: () => request<{ progress: Progress | null; updated_at: string | null }>('GET', 'progress/'),
  putProgress: (progress: Progress) =>
    request<{ progress: Progress; updated_at: string }>('PUT', 'progress/', { progress }),
  leaderboard: (period: 'week' | 'all') => request<Leaderboard>('GET', `leaderboard/?period=${period}`),
  /** El índice de las pistas (sin lecciones ni ejercicios). */
  trackSummaries: () => request<{ tracks: (TrackSummary | Track)[] }>('GET', 'tracks/?summary=1'),
  /** Una pista completa. */
  track: (id: string) => request<{ track: Track }>('GET', `tracks/${encodeURIComponent(id)}/`),
  /**
   * Emite (o devuelve, si ya existe) el certificado de una pista. El servidor lo emite solo si el progreso que tiene
   * guardado lo respalda: si todavía no le llegó, contesta 409 y se vuelve a pedir después de la próxima subida.
   */
  issueCertificate: (track: string) => request<{ certificate: IssuedCertificate }>('POST', 'certificates/', { track }),
  /** La racha con amigos: la lista, y cada cambio, que contesta la lista al día. */
  friends: () => request<FriendsList>('GET', 'friends/'),
  changeFriends: (method: 'POST' | 'DELETE', path: string, body?: unknown) => request<FriendsList>(method, `friends/${path}`, body),
  /** Comprueba un certificado por su código. Es público: no pide cuenta. */
  verifyCertificate: (code: string) => request<{ certificate: IssuedCertificate }>('GET', `certificates/${encodeURIComponent(code)}/`),
};
