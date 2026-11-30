// `vite preview` para las e2e: el build de producción servido como estático, con las cabeceras de seguridad que le
// pone nginx en producción (frontend/nginx.conf). Así las pruebas ven la misma CSP que el jugador.
//
// - Sin POLIGLOTA_BACKEND no hay servidor detrás: `/api/` responde 404, como un hosting estático. La app tiene que
//   seguir funcionando sola.
// - Con POLIGLOTA_BACKEND, `/api`, `/admin` y `/static` van a ese Django como los pasa nginx: con el Host del
//   navegador. Si el Host cambiara por el del backend, Django rechazaría por CSRF todo POST (Origin y Host ya no
//   coinciden); por eso tampoco vite.config.ts usa `changeOrigin`.

import { mergeConfig, type Plugin } from 'vite';
import base from '../../vite.config';
import { cspDeNginx } from './nginx';

/**
 * Las cabeceras de nginx: las de `location /` (la página) en todo lo que no es `/assets/` ni del backend. Los archivos
 * de `/assets/` no llevan CSP en nginx, y eso importa: el worker de la zona de código usa `new Function`, que una CSP
 * sin 'unsafe-eval' en la respuesta del worker bloquearía.
 */
function cabecerasDeNginx(): Plugin {
  const csp = cspDeNginx();
  return {
    name: 'poliglota-e2e-cabeceras-nginx',
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = req.url ?? '/';
        res.setHeader('X-Content-Type-Options', 'nosniff');
        if (!/^\/(assets|api|admin|static)\//.test(url)) {
          res.setHeader('X-Frame-Options', 'DENY');
          res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
          res.setHeader('Content-Security-Policy', csp);
        }
        next();
      });
    },
  };
}

const backend = process.env.POLIGLOTA_BACKEND;
const comoNginx = { target: backend, changeOrigin: false };

export default mergeConfig(base, {
  plugins: [cabecerasDeNginx()],
  build: { outDir: 'e2e/dist' },
  // `preview.proxy` hereda `server.proxy` si no se define. Sin backend va vacío: no se deriva nada.
  preview: { proxy: backend ? { '/api': comoNginx, '/admin': comoNginx, '/static': comoNginx } : {} },
});
