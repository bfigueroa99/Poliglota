// La Fábrica en pantalla: la cubierta y su marcador. Lo demás (elegir el lenguaje, el editor, correr el programa, la
// reproducción, la consola, el puente) es común con el Invernadero y vive en codigo/Programa.tsx. Aquí, un paso es un
// tic de la fábrica ya armada, y el final se cuenta por lo que costó.

import { useRef } from 'react';
import {
  Brief,
  BridgePanel,
  CodePane,
  CommandsTable,
  ConsolePane,
  freshList,
  LangPicker,
  PlaybackBar,
  SPEEDS,
  useProgramGame,
  type ConsoleLine,
} from '../codigo/Programa';
import { Vista3D } from '../mundo3d/Vista3D';
import type { PuzzleProps } from '../types';
import { Board, describeFactory } from './Board';
import { COMMANDS, goalText, starterFor } from './commands';
import { escenaFabrica } from './escena3d';
import { buildFactory, decodeLayout, LayoutError } from './layout';
import type { FabricaDef } from './puzzles';
import type { FactoryOutcome } from './run';
import { Factory, ITEM_NAMES, starsFor, type Placement } from './sim';
import { BRIDGE_FILE, STARTERS } from './starters';
import './fabrica.css';

export function Fabrica(props: PuzzleProps<FabricaDef>) {
  // Otro puzzle empieza de cero: la cubierta, el editor y la consola.
  return <Game key={props.puzzle.id} {...props} />;
}

/** Por qué no se pudo poner (o sacar) un edificio, en palabras. */
function refusedNote({ line, reply }: FactoryOutcome['refused'][number]): ConsoleLine {
  const parts = line.split(/\s+/);
  // «place belt 3 0 east» o «remove 3 0».
  const [x, y] = parts[0] === 'remove' ? [parts[1], parts[2]] : [parts[2], parts[3]];
  const at = `(${x}, ${y})`;
  const why: Record<string, string> = {
    'err occupied': `la casilla ${at} ya está ocupada`,
    'err wall': `en ${at} hay un muro`,
    'err range': `${at} está fuera de la cubierta`,
    'err empty': `en ${at} no había nada que sacar`,
  };
  return { kind: 'note', text: `${line}: ${why[reply] ?? reply}.` };
}

function Game({ puzzle, onSolved }: PuzzleProps<FabricaDef>) {
  const factory = useRef(new Factory(puzzle));
  const play = useRef<{ cost: number; reported: boolean } | null>(null);

  /** Arma la fábrica que se va a reproducir. */
  const prepare = (layout: readonly Placement[]) => {
    factory.current = buildFactory(puzzle, layout);
    play.current = { cost: factory.current.cost, reported: false };
  };

  const game = useProgramGame('fabrica', puzzle.id, (lang) => starterFor(puzzle, lang), {
    load: (outcome, say) => {
      for (const line of outcome.output) say(line);
      if (outcome.error) say({ kind: 'bad', text: outcome.error });
      for (const r of outcome.refused) say(refusedNote(r));
      prepare(outcome.layout);
      say({ kind: 'note', text: `Tu fábrica cuesta ${factory.current.cost} (par ${puzzle.par}). A producir.` });
      return true;
    },
    step: () => factory.current.step() === 'running',
    finish: () => {
      const p = play.current;
      const f = factory.current;
      if (!p) return null;
      const want = ITEM_NAMES[puzzle.goal.item].many;
      const lost = f.lost ? ` Las fuentes perdieron ${f.lost} ${f.lost === 1 ? 'pieza' : 'piezas'}.` : '';
      if (f.status === 'won') {
        const stars = starsFor(p.cost, puzzle.par);
        const text = `¡Pedido cumplido en el tic ${f.tick}! Tu fábrica cuesta ${p.cost} (par ${puzzle.par}).`;
        if (!p.reported) {
          p.reported = true;
          onSolved({ stars, detail: `costo ${p.cost} (par ${puzzle.par}), en ${f.tick} tics` });
        }
        return { line: { kind: 'good', text }, announce: `${text} ${stars} de 3 estrellas.` };
      }
      const text = `Se acabó el tiempo: llegaron ${f.delivered[puzzle.goal.item]} de ${puzzle.goal.count} ${want}.${lost}`;
      return { line: { kind: 'bad', text }, announce: text };
    },
    reset: () => {
      factory.current = new Factory(puzzle);
      play.current = null;
    },
  });

  const playLayout = (text: string): string | null => {
    try {
      const { puzzleId, layout } = decodeLayout(text);
      if (puzzleId !== puzzle.id) return `Ese código es del puzzle «${puzzleId}», no de este («${puzzle.id}»).`;
      prepare(layout);
      game.beginReplay({ kind: 'note', text: `Armé tu fábrica: ${layout.length} edificios, cuesta ${factory.current.cost} (par ${puzzle.par}).` });
      game.startPlayback(true);
      return null;
    } catch (e) {
      return e instanceof LayoutError ? `No pude leer el código: ${e.message}.` : 'No pude leer el código.';
    }
  };

  const busy = game.phase === 'running' || game.phase === 'loading';
  // En 3D, cada paso se anima en lo que dura en la reproducción (un poco menos, para llegar antes del siguiente);
  // «Al instante» no anima.
  const pasoMs = Math.round((SPEEDS.find((s) => s.id === game.controls.speed)?.ms ?? 120) * 0.9);
  const f = factory.current;

  return (
    <div className="prg">
      <Brief
        story={puzzle.story}
        tip={puzzle.tip}
        facts={[
          { label: 'Pedido', value: goalText(puzzle) },
          { label: 'Par', value: `costo ${puzzle.par}` },
          { label: 'Idea', value: puzzle.idea },
          { label: 'Nuevo', value: freshList(puzzle.fresh, (name) => COMMANDS.some((c) => c.name === name)) },
        ]}
      />

      <div className="prg-stage">
        <Vista3D escena={escenaFabrica(f, pasoMs)} etiqueta={describeFactory(f)} plano={<Board factory={f} />} />
        <Hud factory={f} puzzle={puzzle} />
      </div>

      <PlaybackBar controls={game.controls} busy={busy} resetLabel="Vaciar la cubierta" />
      <LangPicker mode={game.mode} onChange={game.chooseMode} />

      {game.mode === 'other' ? (
        <BridgePanel
          puzzleId={puzzle.id}
          bridgeFile={BRIDGE_FILE}
          prefix="fab1"
          explain="El puente corre tu programa y le contesta por la entrada estándar, una línea por orden. Cuando tu programa termina, el puente corre la fábrica y te imprime un código que se pega aquí: la cubierta la vuelve a armar y la corre para verificarla."
          commandsTitle="Órdenes de la fábrica"
          starters={STARTERS}
          onReplay={playLayout}
        />
      ) : (
        <CodePane
          mode={game.mode}
          code={game.code}
          phase={game.phase}
          onChange={game.changeCode}
          onRun={game.runProgram}
          onStop={game.stopProgram}
          onRestore={game.restoreStarter}
        />
      )}

      <ConsolePane lines={game.lines} placeholder="Lo que imprima tu programa, sus errores y lo que no se pudo construir aparecen aquí." />
      <CommandsTable
        title="Órdenes de la fábrica"
        mode={game.mode}
        rows={COMMANDS}
        fresh={puzzle.fresh}
        priceHeader="Costo"
        protocol={
          <>
            Tu programa escribe una orden por línea en su salida estándar y lee una línea de respuesta en su entrada
            estándar. <code className="inline-code">place</code> y <code className="inline-code">remove</code> responden{' '}
            <code className="inline-code">ok</code> o un error (<code className="inline-code">err occupied</code>,{' '}
            <code className="inline-code">err wall</code>…); <code className="inline-code">tile</code> responde, por ejemplo,{' '}
            <code className="inline-code">source ore east 2</code> o <code className="inline-code">belt south</code>. Cuando tu
            programa termina, la fábrica corre sola.
          </>
        }
      />
      <p className="sr-only" role="status">
        {game.announce}
      </p>
    </div>
  );
}

function Hud({ factory, puzzle }: { factory: Factory; puzzle: FabricaDef }) {
  const { goal } = puzzle;
  const got = factory.delivered[goal.item];
  const cost = factory.cost;
  return (
    <div className="prg-hud">
      <div className={`prg-stat${got >= goal.count ? ' is-done' : ''}`}>
        <span className="prg-stat-k">{ITEM_NAMES[goal.item].many}</span>
        <span className="prg-stat-v">
          {got} / {goal.count}
        </span>
      </div>
      <div className="prg-stat">
        <span className="prg-stat-k">Tiempo</span>
        <span className="prg-stat-v">
          {factory.tick} / {puzzle.ticks}
        </span>
        <div className="prg-meter" role="progressbar" aria-label="Tiempo que pasó" aria-valuemin={0} aria-valuemax={puzzle.ticks} aria-valuenow={factory.tick}>
          <div className="prg-meter-fill" style={{ width: `${Math.min(100, (factory.tick / puzzle.ticks) * 100)}%` }} />
        </div>
      </div>
      <div className={`prg-stat${cost > puzzle.par ? ' is-bad' : ''}`}>
        <span className="prg-stat-k">Costo</span>
        <span className="prg-stat-v">
          {cost} (par {puzzle.par})
        </span>
      </div>
      {factory.lost > 0 && (
        <div className="prg-stat is-bad">
          <span className="prg-stat-k">Perdidas</span>
          <span className="prg-stat-v">{factory.lost}</span>
        </div>
      )}
    </div>
  );
}
