// El perfil: nivel, estadísticas, «Tu año en Políglota», la semana y el calendario de la racha, la racha con amigos, insignias del mes, logros, certificaciones,
// «Lo que terminaste» (la línea de tiempo),
// avance por pista, la vitrina («Tu estilo»: temas, mascotas y la tienda), el estante de medallas y los ajustes (meta diaria,
// modo, tamaño del texto, reducir movimiento, sonido, exportar, importar y reiniciar, y Python sin conexión).

import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { ACHIEVEMENTS, currentStreak, dayOf, emptyProgress, playerLevel, setDailyGoal, setStreakGoal, trackStats, type Progress } from '../core/game';
import { chooseReading, readingOf, type ContrastChoice, type MotionChoice, type TextSize } from '../core/reading';
import { goalChoices } from '../core/streakGoal';
import { MONTHLY_TARGET, monthName, monthOf } from '../core/quests';
import { parseProgress } from '../core/storage';
import { seasonYear, yearSummary } from '../core/year';
import { useDevice } from '../pwa/device';
import { hrefFor, useGame, type SyncState } from '../state';
import { KeyboardLayoutPicker } from '../ui/KeyboardLayoutPicker';
import { applyColorMode, applyDesign, loadColorMode, saveColorMode, saveDesign, useDesign, type ColorMode, type Design } from '../themes';
import { Flame, FreeNote, ProgressBar, TrackBadge } from '../ui/common';
import { StreakCalendar, WeekChart } from '../ui/History';
import { AchievementIcon, Glyph } from '../ui/Icons';
import { plural } from '../ui/plural';
import { setSoundEnabled, soundEnabled } from '../ui/sound';
import { DeleteAccount } from './profile/DeleteAccount';
import { Friends } from './profile/Friends';
import { MedalShelf } from './profile/MedalShelf';
import { PythonOffline } from './profile/PythonOffline';
import { Showcase } from './profile/Showcase';
import { Timeline } from './profile/Timeline';
import { YearCard } from './profile/YearCard';

/** Las certificaciones ganadas, con el enlace a cada certificado. Sin ninguna, dónde se ganan. */
function Certificates() {
  const { progress, tracks } = useGame();
  const earned = tracks.filter((t) => progress.certificates?.[t.id]);
  return (
    <>
      <h2 className="section-title">
        Certificaciones <span className="muted small">{earned.length}</span>
      </h2>
      <div className="card badges">
        {earned.length > 0 && (
          <ul className="badge-list" aria-label="Certificaciones ganadas">
            {earned.map((t) => (
              <li key={t.id} className="month-badge">
                <Glyph name="medal" size={18} /> <a href={hrefFor({ name: 'certificate', trackId: t.id })}>{t.name}</a>
              </li>
            ))}
          </ul>
        )}
        <p className="muted small">
          Cada pista tiene su certificación: termina sus niveles (y sus talleres, si tiene), aprueba su examen y reclámala desde el mapa de la pista.
        </p>
      </div>
    </>
  );
}

export function Profile({ friendCode }: { friendCode?: string }) {
  const { progress, setProgress, tracks, user } = useGame();
  const [sound, setSound] = useState(soundEnabled);
  const [mode, setMode] = useState<ColorMode>(loadColorMode);
  const design = useDesign();
  const reading = readingOf(progress.reading);
  const [note, setNote] = useState('');
  // Confirmaciones en la página (en algunos visores `window.confirm` no aparece): lo que espera un "sí".
  const [pending, setPending] = useState<{ kind: 'import'; data: Progress } | { kind: 'reset' } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  // Al cerrar la confirmación, el foco vuelve al botón que la abrió (si no, queda perdido en la página).
  const importButton = useRef<HTMLButtonElement>(null);
  const resetButton = useRef<HTMLButtonElement>(null);
  const closePending = () => {
    (pending?.kind === 'reset' ? resetButton : importButton).current?.focus();
    setPending(null);
  };
  const lvl = playerLevel(progress.xp);
  const levelsDone = Object.keys(progress.levels).length;
  const stars = Object.values(progress.levels).reduce((s, l) => s + l.stars, 0);
  const unlocked = ACHIEVEMENTS.filter((a) => a.id in progress.achievements).length;
  const legendary = Object.values(progress.levels).filter((l) => l.legendary).length;
  const month = monthOf(dayOf(new Date()));
  const badges = Object.entries(progress.monthly ?? {}).filter(([, m]) => m.badge).map(([k]) => k).sort().reverse();
  const thisMonth = progress.monthly?.[month]?.quests ?? 0;
  // «Tu año»: sola en diciembre y enero; el resto del año, desde el calendario. Sin días jugados ese año, no aparece.
  const season = seasonYear(dayOf(new Date()));
  const summary = useMemo(() => yearSummary(progress, tracks, season.year), [progress, tracks, season.year]);
  const [yearOpen, setYearOpen] = useState(false);
  const yearTitle = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (yearOpen) yearTitle.current?.focus();
  }, [yearOpen]);

  const exportData = () => {
    const blob = new Blob([JSON.stringify(progress, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `poliglota-progreso-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importData = async (file: File) => {
    const p = parseProgress(await file.text());
    if (!p) {
      setNote('Ese archivo no es un progreso de Políglota. Elige el .json que descargaste con «Exportar».');
      return;
    }
    setNote('');
    setPending({ kind: 'import', data: p });
  };

  const copyData = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(progress));
      setNote('Progreso copiado al portapapeles.');
    } catch {
      setNote('No se pudo copiar: usa Exportar.');
    }
  };

  return (
    <main className="page section profile-page">
      {/* Dos columnas en una pantalla ancha: lo que hiciste a la izquierda; cómo se ve tu app, tus pistas y los ajustes
          a la derecha. En el celular, una sola, en este mismo orden. */}
      <div className="profile-layout">
      <div className="profile-main">
      <section className="card profile-card">
        <span className="lvl-badge big">{lvl.level}</span>
        <div className="grow">
          <h1>{lvl.title}</h1>
          <p className="muted">Rango {lvl.level} · {progress.xp} XP en total · {lvl.needed - lvl.into} XP para el rango {lvl.level + 1}</p>
          <ProgressBar value={lvl.into} max={lvl.needed} label="XP para el siguiente rango" valueText={`${lvl.into} de ${lvl.needed} XP`} />
        </div>
      </section>

      <AccountCard />

      <div className="stat-grid">
        {/* Rótulos que no dependen del número: «1 niveles» no concuerda, «Niveles terminados: 1» sí. */}
        <div className="card stat-card"><strong>{levelsDone}</strong><span className="muted small">Niveles terminados</span></div>
        <div className="card stat-card"><strong>{stars} ★</strong><span className="muted small">Estrellas</span></div>
        <div className="card stat-card"><strong><Flame lit={currentStreak(progress, new Date()) > 0} /> {currentStreak(progress, new Date())}</strong><span className="muted small">Racha en días (mejor: {progress.streak.best})</span></div>
        <div className="card stat-card"><strong>{progress.stats.correct}</strong><span className="muted small">Aciertos a la primera</span></div>
        <div className="card stat-card"><strong>{progress.stats.underPar}</strong><span className="muted small">Bajo el par o sobre la meta</span></div>
        <div className="card stat-card"><strong>{progress.stats.bosses}</strong><span className="muted small">Jefes vencidos</span></div>
        <div className="card stat-card"><strong>{legendary}</strong><span className="muted small">Niveles legendarios</span></div>
      </div>

      {summary && (season.season || yearOpen) && <YearCard ref={yearTitle} summary={summary} partial={!season.season} />}

      <div className="history-grid">
        <WeekChart progress={progress} />
        <StreakCalendar
          progress={progress}
          openYear={summary && !season.season && !yearOpen ? { label: `Ver tu ${season.year} en Políglota`, onOpen: () => setYearOpen(true) } : undefined}
        />
      </div>

      <Friends invitedWith={friendCode} />

      <h2 className="section-title">Insignias del mes <span className="muted small">{badges.length}</span></h2>
      <div className="card badges">
        {badges.length > 0 && (
          <ul className="badge-list" aria-label="Insignias ganadas">
            {badges.map((m) => (
              <li key={m} className="month-badge"><Glyph name="badge" size={18} /> {monthName(m)}</li>
            ))}
          </ul>
        )}
        <p className="muted small">
          {progress.monthly?.[month]?.badge
            ? `Ya ganaste la de ${monthName(month)}.`
            : `${monthName(month)[0].toUpperCase()}${monthName(month).slice(1)}: ${thisMonth}/${MONTHLY_TARGET} misiones. Con ${MONTHLY_TARGET} misiones del día cumplidas en un mes ganas su insignia.`}
        </p>
      </div>

      <h2 className="section-title">Logros <span className="muted small">{unlocked}/{ACHIEVEMENTS.length}</span></h2>
      <div className="achievement-grid">
        {/* Los ganados primero, en su orden; después los que faltan. Mezclados, había que buscarlos. */}
        {[...ACHIEVEMENTS].sort((a, b) => Number(b.id in progress.achievements) - Number(a.id in progress.achievements)).map((a) => {
          const got = a.id in progress.achievements;
          return (
            <div key={a.id} className={`achievement ${got ? 'unlocked' : 'locked'}`}>
              <AchievementIcon id={a.id} locked={!got} />
              <span>
                <strong>{a.title}</strong>
                <br />
                <span className="muted small">{a.description}</span>
              </span>
            </div>
          );
        })}
      </div>

      <Certificates />

      <Timeline />
      </div>

      <div className="profile-side">
      <Showcase />

      <MedalShelf />

      <h2 className="section-title">Avance por pista</h2>
      <div className="card track-list">
        {tracks.map((t) => {
          const s = trackStats(progress, t);
          return (
            <a key={t.id} className="track-row" href={hrefFor({ name: 'track', trackId: t.id })} style={{ '--track': t.color } as CSSProperties}>
              <TrackBadge track={t} size={32} />
              <span className="grow">
                <span className="row-title">{t.name}</span>
                <ProgressBar value={s.done} max={s.total} color={t.color} label={`Avance en ${t.name}`} />
              </span>
              <span className="muted small">{s.done}/{s.total} · {s.stars} ★</span>
            </a>
          );
        })}
      </div>

      <h2 className="section-title">Ajustes</h2>
      <div className="card settings">
        <label className="setting">
          <span>Meta diaria</span>
          <select
            value={progress.dailyGoal}
            onChange={(e) => setProgress((p) => setDailyGoal(p, Number(e.target.value), new Date()))}
          >
            {/* Los mismos nombres que en la bienvenida (Home.tsx). */}
            <option value={20}>Relajada · 20 XP</option>
            <option value={50}>Normal · 50 XP</option>
            <option value={100}>Seria · 100 XP</option>
            <option value={200}>Intensa · 200 XP</option>
          </select>
        </label>
        <StreakGoalSetting />
        {/* El diseño es de este navegador: «Terminal» en el trabajo no cambia el computador de la casa. */}
        <label className="setting">
          <span>Diseño</span>
          <select
            value={design}
            onChange={(e) => {
              const d = e.target.value as Design;
              saveDesign(d);
              applyDesign(d);
            }}
          >
            <option value="classic">Clásico</option>
            <option value="terminal">Terminal</option>
          </select>
        </label>
        {design === 'terminal' && (
          <p className="muted small">La terminal es siempre oscura y no se anima. Vale solo en este navegador; los sonidos se apagan más abajo.</p>
        )}
        {/* Claro u oscuro es de este navegador, como los sonidos: aparte del tema, que viaja con el progreso. */}
        <label className="setting">
          <span>Modo</span>
          <select
            value={design === 'terminal' ? 'dark' : mode}
            disabled={design === 'terminal'}
            onChange={(e) => {
              const m = e.target.value as ColorMode;
              setMode(m);
              saveColorMode(m);
              applyColorMode(m);
            }}
          >
            <option value="auto">Automático</option>
            <option value="light">Claro</option>
            <option value="dark">Oscuro</option>
          </select>
        </label>
        {/* Los de lectura viajan con el progreso (core/reading.ts): quien necesita letra grande la quiere en todos sus
            dispositivos. */}
        <label className="setting">
          <span>Tamaño del texto</span>
          <select
            value={reading.size}
            onChange={(e) => {
              const size = e.target.value as TextSize;
              setProgress((p) => ({ ...p, reading: chooseReading(p.reading, { size }, new Date()) }));
            }}
          >
            <option value="normal">Normal</option>
            <option value="large">Grande</option>
            <option value="xlarge">Muy grande</option>
          </select>
        </label>
        <label className="setting">
          <span>Reducir movimiento</span>
          <select
            value={reading.motion}
            onChange={(e) => {
              const motion = e.target.value as MotionChoice;
              setProgress((p) => ({ ...p, reading: chooseReading(p.reading, { motion }, new Date()) }));
            }}
          >
            <option value="auto">Según el sistema</option>
            <option value="reduce">Sí</option>
            <option value="full">No</option>
          </select>
        </label>
        <label className="setting">
          <span>Alto contraste</span>
          <select
            value={reading.contrast}
            onChange={(e) => {
              const contrast = e.target.value as ContrastChoice;
              setProgress((p) => ({ ...p, reading: chooseReading(p.reading, { contrast }, new Date()) }));
            }}
          >
            <option value="auto">Según el sistema</option>
            <option value="more">Sí</option>
            <option value="normal">No</option>
          </select>
        </label>
        <KeyboardLayoutPicker />
        <label className="setting">
          <span>Sonidos</span>
          <input
            type="checkbox"
            checked={sound}
            onChange={(e) => {
              setSound(e.target.checked);
              setSoundEnabled(e.target.checked);
            }}
          />
        </label>
        {/* Antes de «Tus datos»: la nota de lo que no se cobra (FreeNote) va pegada a esos botones, al final. */}
        <PythonOffline />
        <div className="setting">
          <span>Tus datos <span className="muted small">{user ? '(en este navegador y en tu cuenta)' : '(se guardan solo en este navegador)'}</span></span>
          <span className="setting-actions">
            <button className="btn ghost" type="button" onClick={exportData}>Exportar</button>
            <button className="btn ghost" type="button" onClick={() => void copyData()}>Copiar</button>
            <button ref={importButton} className="btn ghost" type="button" onClick={() => fileRef.current?.click()}>Importar</button>
            <button
              ref={resetButton}
              className="btn ghost danger-text"
              type="button"
              onClick={() => {
                setNote('');
                setPending({ kind: 'reset' });
              }}
            >
              Borrar progreso
            </button>
          </span>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void importData(f);
              e.target.value = '';
            }}
          />
        </div>
        {pending && (
          <div
            className="confirm-bar"
            role="alertdialog"
            aria-label={pending.kind === 'reset' ? 'Borrar progreso' : 'Importar progreso'}
            aria-describedby="confirmar-datos"
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                closePending();
              }
            }}
          >
            <span id="confirmar-datos">
              {/* Con sesión iniciada, el progreso nuevo (vacío o importado) se sube y reemplaza el de la cuenta (state.tsx). */}
              {pending.kind === 'reset'
                ? `¿Borrar todo tu progreso? No se puede deshacer.${user ? ' También se borra de tu cuenta.' : ''}`
                : `¿Reemplazar tu progreso (${progress.xp} XP, ${plural(levelsDone, 'nivel', 'niveles')}) por el del archivo (${pending.data.xp} XP, ${plural(Object.keys(pending.data.levels).length, 'nivel', 'niveles')})? El actual se pierde.`}
            </span>
            <span className="confirm-actions">
              <button className="btn ghost" type="button" autoFocus onClick={closePending}>
                {pending.kind === 'reset' ? 'No, conservarlo' : 'No, conservar el actual'}
              </button>
              <button
                className="btn danger"
                type="button"
                onClick={() => {
                  if (pending.kind === 'reset') {
                    setProgress(emptyProgress());
                    setNote('Progreso borrado.');
                  } else {
                    setProgress(pending.data);
                    setNote('Progreso importado.');
                  }
                  closePending();
                }}
              >
                {pending.kind === 'reset' ? 'Sí, borrar todo' : 'Sí, reemplazar'}
              </button>
            </span>
          </div>
        )}
        {note && <p className="muted small" role="status">{note}</p>}
        <p className="muted small">
          Políglota se juega también sin conexión, y se puede instalar desde el menú del navegador (en los que lo
          permiten). En iPhone y iPad, la app instalada guarda su progreso aparte del de Safari: para tenerlo en las dos,
          entra a tu cuenta en ambas, o expórtalo en una e impórtalo en la otra.
        </p>
        {/* Lo que Políglota no cobra (issue #164), bajo «Tus datos» y su Exportar; después de la confirmación y del aviso,
            para que esos queden pegados al botón que los abrió. */}
        <FreeNote />
      </div>
      </div>
      </div>
    </main>
  );
}

const SYNC_LABEL: Record<SyncState, string> = {
  offline: 'sin conexión con el servidor',
  idle: 'sincronizado',
  saving: 'guardando…',
  saved: 'guardado en el servidor',
  error: 'no se pudo guardar; se reintenta con el próximo cambio',
};

/** La cuenta: entrar, crearla o cerrar sesión. Sin servidor, explica que el progreso vive en el navegador. */
function AccountCard() {
  const { online, checking, user, lastAccount, sync, login, register, logout } = useGame();
  const { offline } = useDevice();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  // Lo que espera al servidor: el aviso de estado dice cuál («Entrando…», «Creando la cuenta…», «Cerrando sesión…» o
  // «Borrando la cuenta…»).
  const [busy, setBusy] = useState<'login' | 'register' | 'logout' | 'delete' | null>(null);
  // Al entrar o crear la cuenta desde aquí, el formulario se desmonta: el foco pasa a la línea de la sesión iniciada,
  // que el lector lee, en vez de caer al <body>. Una sesión que ya estaba al abrir el perfil no se lleva el foco.
  const [entered, setEntered] = useState(false);
  const sessionLine = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (!entered || !user) return;
    setEntered(false);
    // Si mientras se fusionaba el progreso el jugador ya fue a otra parte (el foco dejó el <body>), no se lo quita.
    const active = document.activeElement;
    if (!active || active === document.body) sessionLine.current?.focus();
  }, [entered, user]);
  // Al cerrar sesión, «Cerrar sesión» se desmonta: el foco pasa al título de la tarjeta, en vez de caer al <body>, y el
  // Tab siguiente llega a «Usuario». El aviso de estado dice que la sesión se cerró.
  // Lo mismo al borrar la cuenta: `left` dice qué aviso va.
  const [left, setLeft] = useState<'' | 'Sesión cerrada.' | 'Cuenta borrada.'>('');
  // El aviso se escribe en el render siguiente al que monta el formulario: una región que nace con su texto casi
  // nunca se anuncia, una que ya estaba vacía y cambia, sí.
  const [closedNote, setClosedNote] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!left || user) return;
    const active = document.activeElement;
    if (!active || active === document.body) heading.current?.focus();
    // En otra tarea, y no aquí: si algo más del perfil cambia a la vez (la racha con amigos se va con la sesión), React
    // corre este efecto y el render siguiente en el mismo commit, y la región nacería con su texto.
    const id = window.setTimeout(() => {
      setLeft('');
      setClosedNote(left);
    });
    return () => window.clearTimeout(id);
  }, [left, user]);

  if (checking) {
    return (
      <section className="card account">
        <h2>Cuenta</h2>
        <p className="muted" role="status">Comprobando tu cuenta…</p>
      </section>
    );
  }

  if (!online) {
    return (
      <section className="card account">
        <h2>Cuenta</h2>
        <p className="muted">Tu progreso vive en este navegador. Para no perderlo, expórtalo en Ajustes.</p>
        {lastAccount && (
          <p className="muted">
            Sin conexión con el servidor: se suma a la cuenta de <strong>{lastAccount}</strong>{' '}
            {offline ? 'cuando vuelva la conexión' : 'la próxima vez que abras la app con conexión'} (o al volver a entrar, si
            la sesión venció).
          </p>
        )}
      </section>
    );
  }

  if (user) {
    return (
      <section className="card account">
        <h2>Cuenta</h2>
        <p className="account-session" ref={sessionLine} tabIndex={-1}>
          Sesión iniciada como <strong>{user.username}</strong> · <span className={`sync sync-${sync}`}>{SYNC_LABEL[sync]}</span>
        </p>
        {/* Si el servidor no cerró la sesión, sigue abierta y el aviso dice por qué; el foco se queda en el botón. */}
        {errors.length > 0 && (
          <div role="alert">
            <ul className="form-errors">
              {errors.map((e, i) => <li key={i}>{e}</li>)}
            </ul>
          </div>
        )}
        <button
          className="btn ghost"
          type="button"
          aria-disabled={busy !== null}
          onClick={async () => {
            if (busy) return;
            setErrors([]);
            setBusy('logout');
            const errs = await logout();
            setBusy(null);
            if (errs) setErrors(errs);
            else setLeft('Sesión cerrada.');
          }}
        >
          Cerrar sesión
        </button>
        {/* Siempre en la tarjeta, vacío mientras no espera, como el del formulario: el lector anuncia el cambio. */}
        <p className="muted small account-status" role="status">
          {busy === 'logout' ? 'Cerrando sesión…' : busy === 'delete' ? 'Borrando la cuenta…' : ''}
        </p>
        <DeleteAccount
          username={user.username}
          busy={busy !== null}
          onBusy={(b) => setBusy(b ? 'delete' : null)}
          onDeleted={() => setLeft('Cuenta borrada.')}
        />
      </section>
    );
  }

  const submit = async (kind: 'login' | 'register') => {
    if (busy) return;
    setClosedNote('');
    // Sin el aviso de antes: si el servidor repite el mismo error, el aviso vuelve a aparecer y el lector lo lee.
    setErrors([]);
    setBusy(kind);
    const errs = await (kind === 'login' ? login(username, password) : register(username, password));
    setBusy(null);
    setErrors(errs ?? []);
    if (!errs) {
      setPassword('');
      setEntered(true);
    }
  };

  return (
    <section className="card account">
      <h2 ref={heading} tabIndex={-1}>Cuenta</h2>
      <p className="muted">Con una cuenta, tu progreso se guarda en el servidor, se sincroniza entre dispositivos y entras al ranking. Lo que jugaste en este navegador se suma al entrar.</p>
      <form
        className="account-form"
        onSubmit={(e) => {
          e.preventDefault();
          void submit('login');
        }}
      >
        <label htmlFor="cuenta-usuario">Usuario</label>
        {/* Sin mayúscula ni autocorrector del teclado del teléfono: el usuario es un nombre, no una frase. */}
        <input
          id="cuenta-usuario"
          autoComplete="username"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          required
        />
        <label htmlFor="cuenta-clave">Contraseña</label>
        <input id="cuenta-clave" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        {/* El aviso envuelve la lista: con role="alert" en el <ul>, la lista deja de serlo y el lector no cuenta los
            errores. */}
        {errors.length > 0 && (
          <div role="alert">
            <ul className="form-errors">
              {errors.map((e, i) => <li key={i}>{e}</li>)}
            </ul>
          </div>
        )}
        <div className="account-actions">
          {/* Mientras espera al servidor, aria-disabled y no disabled: un botón deshabilitado suelta el foco, y el Tab
              siguiente de quien usa el teclado empezaría desde el principio de la página. */}
          <button className="btn primary" type="submit" aria-disabled={busy !== null}>Entrar</button>
          <button className="btn ghost" type="button" disabled={!username || !password} aria-disabled={busy !== null} onClick={() => void submit('register')}>
            Crear cuenta
          </button>
        </div>
        {/* Siempre en la página, vacío mientras no espera: un lector anuncia lo que cambia en una región que ya existía. */}
        <p className="muted small account-status" role="status">
          {busy === 'login' ? 'Entrando…' : busy === 'register' ? 'Creando la cuenta…' : closedNote}
        </p>
      </form>
    </section>
  );
}

/**
 * La meta de racha (core/streakGoal.ts): sin meta, o una de las que la racha todavía no alcanza. La que ya está puesta
 * sigue en la lista aunque se haya cumplido, para que el control diga cuál es.
 */
function StreakGoalSetting() {
  const { progress, setProgress } = useGame();
  const goal = progress.streakGoal;
  const choices = goalChoices(currentStreak(progress, new Date()));
  const options = goal && !choices.includes(goal.days) ? [goal.days, ...choices] : choices;
  return (
    <label className="setting">
      <span>Meta de racha</span>
      <select
        value={goal ? String(goal.days) : ''}
        onChange={(e) => setProgress((p) => setStreakGoal(p, e.target.value === '' ? null : Number(e.target.value), new Date()))}
      >
        <option value="">Sin meta</option>
        {options.map((d) => (
          <option key={d} value={d}>
            {d} días{goal?.days === d && goal.reached ? ' (cumplida)' : ''}
          </option>
        ))}
      </select>
    </label>
  );
}
