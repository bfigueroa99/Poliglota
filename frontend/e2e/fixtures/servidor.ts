// Lo que guarda el backend, mirado desde fuera de la pantalla: la API con la sesión del navegador de la prueba.

import type { Page } from '@playwright/test';
import type { Progress } from '../../src/core/game';

/** El progreso que el servidor tiene para la sesión de esa página (`null` si todavía no recibió ninguno). */
export async function progresoEnElServidor(page: Page): Promise<Progress | null> {
  const respuesta = await page.request.get('/api/progress/');
  if (!respuesta.ok()) throw new Error(`GET /api/progress/ respondió ${respuesta.status()}`);
  return ((await respuesta.json()) as { progress: Progress | null }).progress;
}

/** Un nombre de usuario que no choca con los de otras pruebas de la misma corrida. */
export function nombreUnico(prefijo: string): string {
  return `${prefijo}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/** Una contraseña que pasa los validadores de Django (largo, no común, no numérica, distinta del usuario). */
export const CLAVE = 'faro-tortuga-violeta-42';
