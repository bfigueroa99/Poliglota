// Lo que las e2e toman de frontend/nginx.conf, el servidor de producción: la CSP de la app.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const NGINX = fileURLToPath(new URL('../../nginx.conf', import.meta.url));

/** La CSP de `location /` en nginx.conf, leída del archivo: si alguien la cambia, las e2e prueban la nueva. */
export function cspDeNginx(): string {
  const m = /add_header\s+Content-Security-Policy\s+"([^"]+)"/.exec(readFileSync(NGINX, 'utf8'));
  if (!m) throw new Error(`No encontré la Content-Security-Policy en ${NGINX}`);
  return m[1];
}
