// El origen público de la app (`https://poliglota.example`), para las direcciones que tienen que ir completas: og:image y
// twitter:image de index.html (X, LinkedIn y Facebook no aceptan una ruta), y la canónica y el sitemap de las páginas por
// pista (src/prerender/pages.tsx). Lo da POLIGLOTA_PUBLIC_ORIGIN al construir (vite.config.ts lo pone en
// `%POLIGLOTA_PUBLIC_ORIGIN%`); sin ella queda vacío: la imagen sale con ruta relativa, que basta en local y en los
// servicios que resuelven rutas, y no hay canónica ni sitemap. No se deriva del Host de cada pedido: ese lo manda el
// cliente.

/** Valida el origen y lo deja sin barra final; vacío si no hay. Un valor que no es un origen corta el build. */
export function publicOrigin(raw: string | undefined): string {
  const value = (raw ?? '').trim();
  if (!value) return '';
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`POLIGLOTA_PUBLIC_ORIGIN no es una dirección: ${JSON.stringify(value)}`);
  }
  const bare = url.pathname === '/' && !url.search && !url.hash && !url.username && !url.password;
  if (!/^https?:$/.test(url.protocol) || !bare || !/^https?:\/\/[^/]+\/?$/.test(value)) {
    throw new Error(`POLIGLOTA_PUBLIC_ORIGIN tiene que ser solo esquema y dominio (https://poliglota.example): ${JSON.stringify(value)}`);
  }
  return url.origin;
}
