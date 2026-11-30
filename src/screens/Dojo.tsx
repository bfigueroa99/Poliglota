// El dojo: práctica libre de Vim. Un editor sin metas, una chuleta y retos al azar de los niveles abiertos.

import { useMemo, useState } from 'react';
import { allLevels, isUnlocked } from '../core/game';
import type { VimExercise } from '../core/types';
import { findTrack } from '../content';
import { VimChallenge } from '../exercises/VimChallenge';
import { useGame } from '../state';
import { Keycap } from '../ui/common';
import { Inline } from '../ui/Markdown';
import { play } from '../ui/sound';
import { VimEditor } from '../vim/VimEditor';

const SANDBOX = `// Dojo: aquí puedes probar cualquier comando.
fn main() {
    let lenguajes = vec!["vim", "rust", "python"];
    for l in &lenguajes {
        println!("Aprendiendo {}", l);
    }
}

Una línea de texto para practicar movimientos por palabras.
"Comillas", (paréntesis) y [corchetes] para los objetos de texto.`;

const CHEATSHEET: { title: string; rows: [string, string][] }[] = [
  { title: 'Moverse', rows: [['h j k l', 'izquierda, abajo, arriba, derecha'], ['w b e', 'palabra siguiente, anterior, final'], ['0 ^ $', 'inicio, primer carácter, final de línea'], ['gg G', 'primera y última línea'], ['f t F T', 'saltar a un carácter de la línea'], ['% { }', 'paréntesis pareja, párrafos']] },
  { title: 'Insertar', rows: [['i a', 'antes y después del cursor'], ['I A', 'inicio y final de la línea'], ['o O', 'línea nueva abajo y arriba'], ['Esc', 'volver al modo normal']] },
  { title: 'Editar', rows: [['x r', 'borrar y reemplazar un carácter'], ['dd D', 'borrar línea, borrar hasta el final'], ['cc C', 'cambiar línea, cambiar hasta el final'], ['yy p P', 'copiar línea, pegar después y antes'], ['u Ctrl+r', 'deshacer y rehacer'], ['.', 'repetir el último cambio']] },
  { title: 'Operador + movimiento', rows: [['d c y', 'borrar, cambiar, copiar'], ['dw cw', 'una palabra'], ['d$ c0', 'hasta el final o el inicio'], ['d3w 3dd', 'con conteo'], ['> <', 'sangrar y quitar sangría']] },
  { title: 'Objetos de texto', rows: [['iw aw', 'palabra (sin y con espacio)'], ['i" a"', 'entre comillas'], ['i( a(', 'entre paréntesis'], ['i{ a{', 'entre llaves'], ['ip ap', 'párrafo']] },
  { title: 'Visual, búsqueda y comandos', rows: [['v V', 'seleccionar caracteres o líneas'], ['/ ? n N', 'buscar y repetir'], ['* #', 'buscar la palabra del cursor'], [':s/a/b/g', 'reemplazar en la línea'], [':%s/a/b/g', 'reemplazar en todo el archivo'], ['qa … q @a', 'grabar y reproducir una macro']] },
];

export function Dojo() {
  const { progress } = useGame();
  const [reset, setReset] = useState(0);
  const [challenge, setChallenge] = useState<{ ex: VimExercise; n: number } | null>(null);
  const [solved, setSolved] = useState<number | null>(null);
  const vim = findTrack('vim');

  const pool = useMemo(() => {
    if (!vim) return [];
    return allLevels(vim)
      .filter((l) => isUnlocked(progress, vim, l.id))
      .flatMap((l) => l.exercises.filter((e): e is VimExercise => e.kind === 'vim'));
  }, [vim, progress]);

  const randomChallenge = () => {
    if (pool.length === 0) return;
    let ex = pool[Math.floor(Math.random() * pool.length)];
    if (pool.length > 1 && ex === challenge?.ex) ex = pool[(pool.indexOf(ex) + 1) % pool.length];
    setChallenge((c) => ({ ex, n: (c?.n ?? 0) + 1 }));
    setSolved(null);
  };

  return (
    <main className="page">
      <h1>Dojo de Vim</h1>
      <p className="muted">Sin vidas ni par: prueba comandos, equivócate y deshaz con <Keycap k="u" />. Lo que aprendes aquí no da XP, pero se nota en los niveles.</p>

      <div className="dojo">
        <section className="card dojo-editor">
          <div className="pane-title">
            Editor libre
            <button className="link-btn" type="button" onClick={() => setReset((r) => r + 1)}>Reiniciar</button>
          </div>
          <VimEditor start={SANDBOX} resetToken={reset} label="Editor Vim de práctica libre" />
        </section>

        <aside className="card cheatsheet" aria-label="Chuleta de Vim">
          {CHEATSHEET.map((g) => (
            <div key={g.title} className="cheat-group">
              <h3>{g.title}</h3>
              <dl>
                {g.rows.map(([k, d]) => (
                  <div key={k} className="cheat-row">
                    <dt>{k.split(' ').map((x, i) => <Keycap key={i} k={x} />)}</dt>
                    <dd>{d}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </aside>
      </div>

      <section className="card dojo-random">
        <div className="pane-title">
          Reto al azar
          <button className="btn primary" type="button" onClick={randomChallenge} disabled={pool.length === 0}>
            {challenge ? 'Otro reto' : 'Dame un reto'}
          </button>
        </div>
        {pool.length === 0 && <p className="muted">Abre niveles de la pista de Vim para tener retos aquí.</p>}
        {challenge && (
          <div key={challenge.n}>
            <h2 className="prompt"><Inline text={challenge.ex.prompt} /></h2>
            <VimChallenge
              ex={challenge.ex}
              locked={solved !== null}
              showSolution={solved !== null}
              onSolved={({ keys }) => {
                play('good');
                setSolved(keys);
              }}
            />
            {solved !== null && (
              <p className="banner goal">
                ¡Resuelto en {solved} teclas! {solved <= challenge.ex.par ? '(dentro del par)' : `(el par es ${challenge.ex.par})`}
              </p>
            )}
          </div>
        )}
      </section>
    </main>
  );
}
