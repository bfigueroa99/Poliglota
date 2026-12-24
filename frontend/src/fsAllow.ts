// Las carpetas que Vite (y Vitest, que usa su servidor) deja leer: `server.fs.allow` de vite.config.ts. La raíz del repo
// basta en un checkout normal, porque node_modules está adentro. En el modo paralelo del loop (LOOP.md §3) cada corrida
// trabaja en un worktree con `frontend/node_modules` enlazado al del checkout principal, y Vite compara la ruta real:
// sin su destino en la lista, lo que se importa con `?raw` desde node_modules (las bibliotecas de TypeScript del
// verificador de tipos de los talleres, src/workshops/type-checker.ts) sale `Denied ID`. Se suma solo ese destino, no
// el checkout del que cuelga: lo demás de fuera del repo sigue negado.
import { existsSync, realpathSync } from 'node:fs';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';

/** La raíz del repo (la carpeta de arriba de `frontend`) y, si node_modules es un enlace que sale de ella, su destino. */
export function fsAllow(frontendDir: string): string[] {
  // La ruta real, porque Vite compara contra rutas resueltas: un repo bajo un enlace (en macOS, /var → /private/var)
  // no calzaría con la raíz tal como se escribió.
  const root = realpathSync(resolve(frontendDir, '..'));
  const modules = join(frontendDir, 'node_modules');
  if (!existsSync(modules)) return [root];
  const real = realpathSync(modules);
  const rel = relative(root, real);
  const outside = rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel);
  return outside ? [root, real] : [root];
}
