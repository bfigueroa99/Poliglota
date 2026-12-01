// El ranking: quién juntó más XP esta semana y en total. Necesita el servidor; para aparecer, una cuenta.

import { useEffect, useState } from 'react';
import { api, type Leaderboard } from '../api';
import { hrefFor, useGame } from '../state';
import { dayOf } from '../core/game';
import { Bolt } from '../ui/common';
import { MascotSays, useMascotLine } from '../ui/Mascot';

type Period = 'week' | 'all';

export function Ranking() {
  const { online, checking, user, sync, progress } = useGame();
  const [period, setPeriod] = useState<Period>('week');
  const [board, setBoard] = useState<Leaderboard | null>(null);
  const [fetched, setState] = useState<'loading' | 'ready' | 'offline' | 'error'>('loading');
  const justSaved = sync === 'saved';
  // Sin servidor no hay nada que pedir: se deriva al dibujar. Mientras se pregunta si hay, se espera.
  const state = online ? fetched : checking ? 'loading' : 'offline';
  const offlineLine = useMascotLine('sinServidor', dayOf(new Date()));

  // Se vuelve a pedir al cambiar de período y cuando se termina de subir el progreso propio.
  useEffect(() => {
    if (!online) return;
    let alive = true;
    setState('loading');
    void api.leaderboard(period).then((res) => {
      if (!alive) return;
      if (res.ok) {
        setBoard(res.data);
        setState('ready');
      } else setState(res.offline ? 'offline' : 'error');
    });
    return () => {
      alive = false;
    };
  }, [online, period, justSaved]);

  return (
    <main className="page section">
      <h1>Ranking</h1>
      <p className="muted">Quién ganó más XP. La semana empieza el lunes.</p>

      {state !== 'offline' && (
      <div className="tabs" role="group" aria-label="Período">
        <button type="button" className={period === 'week' ? 'tab active' : 'tab'} aria-pressed={period === 'week'} onClick={() => setPeriod('week')}>
          Esta semana
        </button>
        <button type="button" className={period === 'all' ? 'tab active' : 'tab'} aria-pressed={period === 'all'} onClick={() => setPeriod('all')}>
          Total
        </button>
      </div>
      )}

      {state === 'offline' && (
        <div className="card empty-state">
          <MascotSays mood="durmiendo" line={offlineLine} />
          <p><strong>El ranking necesita conexión con el servidor.</strong></p>
          <p className="muted">Tu progreso se guarda en este navegador: llevas {progress.xp} XP.</p>
          <a className="btn primary" href={hrefFor({ name: 'home' })}>Seguir jugando</a>
        </div>
      )}
      {state === 'error' && <div className="card empty-state"><p>No se pudo cargar el ranking. Prueba de nuevo en un rato.</p></div>}
      {state === 'loading' && <div className="card empty-state"><p className="muted">Cargando el ranking…</p></div>}
      {state === 'ready' && board && (
        <>
          {board.entries.length === 0 ? (
            <div className="card empty-state">
              <p><strong>{period === 'week' ? 'Nadie ganó XP esta semana todavía.' : 'Todavía no hay nadie en el ranking.'}</strong></p>
              <p className="muted">Termina un nivel con tu sesión iniciada y estrena la tabla.</p>
            </div>
          ) : (
            <ol className="card leaderboard">
              {board.entries.map((e) => (
                <li key={e.username} className={`lb-row ${user?.username === e.username ? 'me' : ''} ${e.rank <= 3 ? `top top-${e.rank}` : ''}`}>
                  <span className="lb-rank">{e.rank}</span>
                  <span className="lb-name">{e.username}{user?.username === e.username && <span className="pill">tú</span>}</span>
                  <span className="lb-xp"><Bolt /> {e.xp.toLocaleString('es')}</span>
                </li>
              ))}
            </ol>
          )}
          {board.me && !board.entries.some((e) => e.username === user?.username) && (
            <p className="lb-me">Tu puesto: <strong>{board.me.rank}</strong> con {board.me.xp.toLocaleString('es')} XP</p>
          )}
          {!user && (
            <p className="muted">
              Para aparecer aquí, <a href={hrefFor({ name: 'profile' })}>entra o crea una cuenta en tu perfil</a>: tu progreso de este navegador se sube con ella.
            </p>
          )}
        </>
      )}
    </main>
  );
}
