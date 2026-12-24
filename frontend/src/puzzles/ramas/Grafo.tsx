// El grafo de un repositorio: las líneas y los puntos en SVG y, en cada fila, el commit con las ramas que lo apuntan.
// Las filas son una lista de verdad: quien usa un lector de pantalla oye en cada una de quién es hijo y qué lo nombra.

import { layout, type Edge } from './layout';
import { headBranch, headCommit, reachable, type Commit, type Repo } from './repo';

/** Una fila mide 2,4 em y un carril 1,6 em: el dibujo crece con la letra. */
const ROW = 24;
const LANE = 16;
const x = (lane: number) => lane * LANE + LANE / 2;
const y = (row: number) => row * ROW + ROW / 2;

function edgePath({ from, via, to }: Edge): string {
  const curve = (x1: number, y1: number, x2: number, y2: number) => `C${x1} ${(y1 + y2) / 2} ${x2} ${(y1 + y2) / 2} ${x2} ${y2}`;
  let path = `M${x(from.lane)} ${y(from.row)}`;
  if (to.row === from.row + 1) return `${path}${curve(x(from.lane), y(from.row), x(to.lane), y(to.row))}`;
  if (via !== from.lane) path += curve(x(from.lane), y(from.row), x(via), y(from.row + 1));
  path += `V${y(to.row - 1)}`;
  return `${path}${curve(x(via), y(to.row - 1), x(to.lane), y(to.row))}`;
}

const list = (items: string[]) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} y ${items[items.length - 1]}`);

/** Un commit en palabras: «c4, encima de c2. Lo apunta la rama main. HEAD está en main.» */
export function describeCommit(repo: Repo, c: Commit, live: ReadonlySet<string>): string {
  const names = Object.keys(repo.branches).filter((b) => repo.branches[b] === c.id);
  const head = headCommit(repo) === c.id ? (headBranch(repo) ? ` HEAD está en ${headBranch(repo)}.` : ' HEAD está aquí, sin rama.') : '';
  const kind = c.parents.length === 0 ? 'el primer commit' : c.parents.length === 2 ? `merge de ${c.parents[0]} y ${c.parents[1]}` : `encima de ${c.parents[0]}`;
  const copy = c.copyOf ? `, copia de ${c.copyOf}` : '';
  const branches = names.length === 0 ? '' : names.length === 1 ? ` Lo apunta la rama ${names[0]}.` : ` Lo apuntan las ramas ${list(names)}.`;
  return `${c.id}${copy}, ${kind}.${branches}${head}${live.has(c.id) ? '' : ' Quedó sin rama.'}`;
}

export function Grafo({ repo, label }: { repo: Repo; label: string }) {
  const { rows, edges, lanes } = layout(repo);
  const live = reachable(repo);
  const head = headCommit(repo);
  const width = lanes * LANE;
  const height = rows.length * ROW;
  const commits = new Map(repo.commits.map((c) => [c.id, c]));
  return (
    // Con foco y nombre: con letra muy grande, las filas se desplazan de lado también con el teclado.
    <div className="ramas-graph" role="group" aria-label={label} tabIndex={0}>
      <svg className="ramas-lines" viewBox={`0 0 ${width} ${height}`} style={{ width: `${width / 10}em`, height: `${height / 10}em` }} aria-hidden="true">
        {edges.map((e, i) => (
          <path key={i} className={live.has(rows[e.from.row].id) ? undefined : 'is-lost'} d={edgePath(e)} />
        ))}
        {rows.map((r, i) => (
          <circle key={r.id} className={[r.id === head ? 'is-head' : '', live.has(r.id) ? '' : 'is-lost'].join(' ').trim() || undefined} cx={x(r.lane)} cy={y(i)} r="4.5" />
        ))}
      </svg>
      <ol className="ramas-rows">
        {rows.map((r) => {
          const c = commits.get(r.id)!;
          const names = Object.keys(repo.branches).filter((b) => repo.branches[b] === r.id);
          return (
            <li key={r.id} style={{ paddingLeft: `${width / 10 + 0.5}em` }}>
              <span className="sr-only">{describeCommit(repo, c, live)}</span>
              <span className={live.has(r.id) ? 'ramas-row' : 'ramas-row is-lost'} aria-hidden="true">
                <code>{r.id}</code>
                {names.map((b) => (
                  <span key={b} className={b === headBranch(repo) ? 'ramas-ref is-head' : 'ramas-ref'}>
                    {b === headBranch(repo) && <strong>HEAD → </strong>}
                    {b}
                  </span>
                ))}
                {r.id === head && headBranch(repo) === null && (
                  <span className="ramas-ref is-head">
                    <strong>HEAD</strong>
                  </span>
                )}
                {!live.has(r.id) && <span className="muted">sin rama</span>}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
