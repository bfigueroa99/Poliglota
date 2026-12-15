// El Invernadero en pantalla: la bahía y su marcador. Lo demás (elegir el lenguaje, el editor, correr el programa,
// la reproducción, la consola, el puente) es común con la Fábrica y vive en codigo/Programa.tsx. Aquí se dice qué es
// un paso (una acción del bot), qué vale la pena contar en la consola y cómo termina.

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
import { Board, describeBay } from './Board';
import { COMMANDS, goalText, starterFor } from './commands';
import { escenaBahia } from './escena3d';
import type { InvernaderoDef } from './puzzles';
import { decodeReplay, ReplayError } from './replay';
import { Bay, CROP_NAMES, CROPS, starsFor, type Action } from './sim';
import { BRIDGE_FILE, STARTERS } from './starters';
import './invernadero.css';

/** Los avisos de la reproducción (choques, plantas perdidas…): más de esto ya no ayuda a entender qué pasó. */
const MAX_NOTES = 40;

const ROWS = COMMANDS.map((c) => ({ ...c, price: c.acts ? '1' : 'gratis' }));

export function Invernadero(props: PuzzleProps<InvernaderoDef>) {
  // Otro puzzle empieza de cero: la bahía, el editor y la consola.
  return <Game key={props.puzzle.id} {...props} />;
}

function Game({ puzzle, onSolved }: PuzzleProps<InvernaderoDef>) {
  const bay = useRef(new Bay(puzzle));
  const play = useRef<{ actions: Action[]; index: number; notes: number; reported: boolean } | null>(null);

  const game = useProgramGame('invernadero', puzzle.id, (lang) => starterFor(puzzle, lang), {
    load: (outcome, say) => {
      for (const line of outcome.output) say(line);
      if (outcome.error) say({ kind: 'bad', text: outcome.error });
      bay.current = new Bay(puzzle);
      play.current = { actions: outcome.actions, index: 0, notes: 0, reported: false };
      return outcome.actions.length > 0;
    },
    step: (say) => {
      const p = play.current;
      const b = bay.current;
      if (!p || p.index >= p.actions.length || b.status !== 'running') return false;
      const action = p.actions[p.index++];
      const crop = b.at(b.x, b.y)!.crop;
      const reply = b.act(action);
      const note = noteFor(action, reply, b, crop, p.index);
      if (note && p.notes < MAX_NOTES) {
        p.notes++;
        say(note);
        if (p.notes === MAX_NOTES) say({ kind: 'note', text: `(hay más avisos: muestro los primeros ${MAX_NOTES})` });
      }
      return p.index < p.actions.length && b.status === 'running';
    },
    finish: () => {
      const p = play.current;
      const b = bay.current;
      if (!p) return null;
      const tally = CROPS.filter((c) => puzzle.goal[c])
        .map((c) => `${b.inventory[c]} de ${puzzle.goal[c]} ${CROP_NAMES[c].many}`)
        .join(', ');
      if (b.status === 'won') {
        const stars = starsFor(b.used, puzzle.par);
        const text = `¡Meta cumplida! Gastaste ${b.used} de batería (par ${puzzle.par}).`;
        if (!p.reported) {
          p.reported = true;
          onSolved({ stars, detail: `${b.used} de batería (par ${puzzle.par})` });
        }
        return { line: { kind: 'good', text }, announce: `${text} ${stars} de 3 estrellas.` };
      }
      const text =
        b.status === 'out'
          ? `Se acabó la batería: llevas ${tally}.`
          : `Tu programa terminó sin cumplir la meta: llevas ${tally}. Batería usada: ${b.used} de ${puzzle.battery}.`;
      return { line: { kind: 'bad', text }, announce: text };
    },
    reset: () => {
      bay.current = new Bay(puzzle);
      play.current = null;
    },
  });

  const playReplay = (text: string): string | null => {
    try {
      const { puzzleId, actions } = decodeReplay(text);
      if (puzzleId !== puzzle.id) return `Ese código es del puzzle «${puzzleId}», no de este («${puzzle.id}»).`;
      game.beginReplay({ kind: 'note', text: `Reproduzco ${actions.length} acciones de tu programa.` });
      bay.current = new Bay(puzzle);
      play.current = { actions, index: 0, notes: 0, reported: false };
      game.startPlayback(actions.length > 0);
      return null;
    } catch (e) {
      return e instanceof ReplayError ? `No pude leer el código: ${e.message}.` : 'No pude leer el código.';
    }
  };

  const busy = game.phase === 'running' || game.phase === 'loading';
  // En 3D, cada paso se anima en lo que dura en la reproducción (un poco menos, para llegar antes del siguiente);
  // «Al instante» no anima.
  const pasoMs = Math.round((SPEEDS.find((s) => s.id === game.controls.speed)?.ms ?? 120) * 0.9);
  const b = bay.current;

  return (
    <div className="prg">
      <Brief
        story={puzzle.story}
        tip={puzzle.tip}
        facts={[
          { label: 'Meta', value: goalText(puzzle) },
          { label: 'Batería', value: puzzle.battery },
          { label: 'Par', value: puzzle.par },
          { label: 'Idea', value: puzzle.idea },
          { label: 'Nuevo', value: freshList(puzzle.fresh, (f) => COMMANDS.some((c) => c.name === f)) },
        ]}
      />

      <div className="prg-stage">
        <Vista3D escena={escenaBahia(b, pasoMs)} etiqueta={describeBay(b)} plano={<Board bay={b} />} />
        <Hud bay={b} puzzle={puzzle} />
      </div>

      <PlaybackBar controls={game.controls} busy={busy} resetLabel="Reiniciar la bahía" />
      <LangPicker mode={game.mode} onChange={game.chooseMode} />

      {game.mode === 'other' ? (
        <BridgePanel
          puzzleId={puzzle.id}
          bridgeFile={BRIDGE_FILE}
          prefix="inv1"
          explain="El puente corre tu programa y le hace de bot: le contesta por la entrada estándar, una línea por orden. Al terminar imprime un código que se pega aquí; la bahía lo vuelve a correr para verificarlo y te lo muestra."
          commandsTitle="Comandos del bot"
          starters={STARTERS}
          onReplay={playReplay}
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

      <ConsolePane lines={game.lines} placeholder="Lo que imprima tu programa, sus errores y lo que le pase al bot aparecen aquí." />
      <CommandsTable
        title="Comandos del bot"
        mode={game.mode}
        rows={ROWS}
        fresh={puzzle.fresh}
        priceHeader="Batería"
        protocol={
          <>
            Tu programa escribe una orden por línea en su salida estándar y lee una línea de respuesta en su entrada
            estándar. Las acciones responden <code className="inline-code">ok</code>, <code className="inline-code">blocked</code>,{' '}
            <code className="inline-code">lost</code>… y las lecturas, sus datos separados por espacios. Cuando la corrida
            termina, todo responde <code className="inline-code">end</code>: ahí tu programa se cierra.
          </>
        }
      />
      <p className="sr-only" role="status">
        {game.announce}
      </p>
    </div>
  );
}

function Hud({ bay, puzzle }: { bay: Bay; puzzle: InvernaderoDef }) {
  const left = bay.battery;
  const pct = Math.max(0, (left / puzzle.battery) * 100);
  return (
    <div className="prg-hud">
      <div className="prg-stat">
        <span className="prg-stat-k">Batería</span>
        <span className="prg-stat-v">
          {left} / {puzzle.battery}
        </span>
        <div
          className={`prg-meter${bay.used > puzzle.par ? ' is-over' : ''}`}
          role="progressbar"
          aria-label="Batería que queda"
          aria-valuemin={0}
          aria-valuemax={puzzle.battery}
          aria-valuenow={left}
        >
          <div className="prg-meter-fill" style={{ width: `${pct}%` }} />
          {/* La marca del par: gastar hasta ahí da tres estrellas. */}
          <div className="prg-meter-par" style={{ left: `${((puzzle.battery - puzzle.par) / puzzle.battery) * 100}%` }} />
        </div>
      </div>
      {CROPS.filter((c) => puzzle.goal[c]).map((c) => (
        <div key={c} className={`prg-stat${bay.inventory[c] >= puzzle.goal[c]! ? ' is-done' : ''}`}>
          <span className="prg-stat-k">{CROP_NAMES[c].many}</span>
          <span className="prg-stat-v">
            {bay.inventory[c]} / {puzzle.goal[c]}
          </span>
        </div>
      ))}
      {puzzle.rules?.water && (
        <div className="prg-stat">
          <span className="prg-stat-k">Tanque</span>
          <span className="prg-stat-v">
            {bay.tank} / {puzzle.rules.water.tank}
          </span>
        </div>
      )}
      {bay.lost > 0 && (
        <div className="prg-stat is-bad">
          <span className="prg-stat-k">Perdidas</span>
          <span className="prg-stat-v">{bay.lost}</span>
        </div>
      )}
    </div>
  );
}

const DIR_NAMES = { north: 'norte', south: 'sur', east: 'este', west: 'oeste' } as const;

/** Lo que pasó en una acción, si vale la pena contarlo en la consola. */
function noteFor(action: Action, reply: string, bay: Bay, crop: string | null, n: number): ConsoleLine | null {
  const at = `(${bay.x}, ${bay.y})`;
  const head = `Acción ${n}:`;
  switch (reply) {
    case 'blocked': {
      if (action.kind !== 'move') return null;
      const step = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] }[action.dir];
      const what = bay.at(bay.x + step[0], bay.y + step[1]) ? 'un pilar' : 'el borde de la bahía';
      return { kind: 'note', text: `${head} hacia el ${DIR_NAMES[action.dir]} desde ${at} hay ${what}; el bot no se movió.` };
    }
    case 'lost':
      return { kind: 'note', text: `${head} arrancaste ${crop ? `un ${CROP_NAMES[crop as 'tomato'].one}` : 'una planta'} verde en ${at}: se perdió.` };
    case 'pest':
      return { kind: 'note', text: `${head} sacaste una planta con plaga en ${at}.` };
    case 'empty':
      return { kind: 'note', text: `${head} no había nada que cosechar en ${at}.` };
    case 'err floor':
      if (action.kind !== 'plant') return null;
      return {
        kind: 'note',
        text: `${head} no se puede sembrar ${CROP_NAMES[action.crop].one} en ${at}: ${action.crop === 'mushroom' ? 'los hongos van en sombra' : 'necesita una bandeja con luz'}.`,
      };
    case 'err occupied':
      return { kind: 'note', text: `${head} ya hay una planta en ${at}.` };
    case 'err tank-empty':
      return { kind: 'note', text: `${head} el tanque está vacío. Recárgalo en el muelle con refill.` };
    case 'err not-at-dock':
      return { kind: 'note', text: `${head} solo se recarga en el muelle (${bay.def.start.x}, ${bay.def.start.y}).` };
    case 'err no-tank':
      return { kind: 'note', text: `${head} en este puzzle no hay tanque de agua.` };
    default:
      return null;
  }
}
