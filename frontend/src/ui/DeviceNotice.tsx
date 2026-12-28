// El aviso bajo la barra de arriba (issue #169): sin red, que se puede seguir jugando, dónde queda el progreso y qué
// tiene que esperar; con una versión nueva publicada, el botón para pasar a ella. App.tsx no lo muestra en plena partida.

import type { Device } from '../pwa/device';
import { useGame } from '../state';

export function DeviceNotice({ device: { offline, saved, outdated, python } }: { device: Device }) {
  const { lastAccount } = useGame();
  // La región está siempre, vacía si no hay nada que decir: una que nace con su texto casi nunca se anuncia.
  return (
    <div className="device-notice" aria-live="polite">
      {offline && (
        <div className="banner offline">
          <p>
            <strong>{saved ? 'Estás sin conexión, pero puedes seguir jugando.' : 'Estás sin conexión y la app no alcanzó a guardarse entera en este dispositivo.'}</strong>
          </p>
          {!saved && <p>Lo que ya abriste funciona; lo demás puede no cargar hasta que vuelva la conexión.</p>}
          <p>
            {lastAccount
              ? `Tu progreso queda guardado en este dispositivo y se suma a la cuenta de ${lastAccount} cuando vuelva la conexión (o al volver a entrar, si la sesión venció).`
              : 'Tu progreso queda guardado en este dispositivo.'}
          </p>
          {saved && (
            <details>
              <summary>Qué funciona y qué no</summary>
              <ul>
                {/* Python, si quedó guardado entero (desde el perfil o de tanto usarlo), funciona como lo demás (#412). */}
                <li><strong>Funciona:</strong> las lecciones, la práctica, el reto del día, los puzzles, los talleres y los exámenes{python.state === 'saved' ? '; también Python, en los puzzles y en los talleres' : ''}.</li>
                {python.state !== 'saved' && (
                  <li><strong>Solo si ya lo usaste con conexión, o lo guardaste en Perfil › Ajustes:</strong> Python, en los puzzles y en los talleres.</li>
                )}
                <li><strong>Espera a la conexión:</strong> el ranking, entrar a tu cuenta o crearla, el código para comprobar un certificado y reportar un error.</li>
              </ul>
            </details>
          )}
        </div>
      )}
      {outdated && (
        <div className="banner offline update">
          <p>Hay una versión nueva de Políglota. Tu progreso sigue guardado.</p>
          <button className="btn primary" type="button" onClick={() => window.location.reload()}>Actualizar</button>
        </div>
      )}
    </div>
  );
}
