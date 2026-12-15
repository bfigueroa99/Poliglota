// La vista 3D de un puzzle, con el tablero de siempre como respaldo. Si el navegador tiene WebGPU, baja el motor
// (un paquete aparte) y dibuja la escena; si no (o en jsdom, o si el jugador eligió 2D, o si la GPU falla), muestra el
// tablero en 2D, que dice lo mismo. Las reglas no cambian: la escena es otra forma de mirar el mismo estado.
//
// Para quien no ve el lienzo: el marco es una imagen con la misma descripción en palabras que el tablero en 2D, y la
// cámara se maneja también con botones. El foco del teclado nunca se queda en el lienzo: el puzzle (el editor Vim, la
// carrera) sigue siendo dueño de las teclas.

import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import type { Escena } from './escena';
import type { Motor } from './motor';
import { guardarPreferencia, hayAdaptador, hayWebGPU, movimientoReducido, prefiere3D } from './soporte';
import './vista3d.css';

interface Props {
  escena: Escena;
  /** El tablero en palabras (la misma descripción que el 2D). Sin ella, el lienzo es decorativo y se oculta. */
  etiqueta?: string;
  /** El tablero de siempre: sin WebGPU, si el jugador elige 2D o si la GPU falla. */
  plano: ReactNode;
  /** Una clase más para el marco (el alto de cada puzzle). */
  className?: string;
}

type Estado = 'cargando' | 'listo';

/** Los botones de la cámara: lo que muestran, su nombre y qué hacen. Arrastrar sobre el mundo también la gira. */
const CAMARA: [string, string, (m: Motor) => void][] = [
  ['⟲', 'Girar la cámara a la izquierda', (m) => m.orbitar(0.35, 0)],
  ['⟳', 'Girar la cámara a la derecha', (m) => m.orbitar(-0.35, 0)],
  ['+', 'Acercar la cámara', (m) => m.acercar(1.2)],
  ['−', 'Alejar la cámara', (m) => m.acercar(1 / 1.2)],
  ['◎', 'Volver la cámara al comienzo', (m) => m.centrar()],
];

export function Vista3D({ escena, etiqueta, plano, className }: Props) {
  // Sin la API, ni siquiera se ofrece: el puzzle se ve exactamente como antes.
  const [api] = useState(hayWebGPU);
  const [disponible, setDisponible] = useState(false);
  const [tresD, setTresD] = useState(prefiere3D);
  const [aviso, setAviso] = useState('');

  useEffect(() => {
    if (!api) return;
    let vivo = true;
    void hayAdaptador().then((si) => vivo && setDisponible(si));
    return () => {
      vivo = false;
    };
  }, [api]);

  if (!api || !disponible) return <>{plano}</>;

  const cambiar = () => {
    const siguiente = !tresD;
    setTresD(siguiente);
    guardarPreferencia(siguiente);
    setAviso('');
  };

  return (
    <div className="m3d">
      {tresD && !aviso ? (
        <Lienzo escena={escena} etiqueta={etiqueta} className={className} alFallar={setAviso} cambiar={cambiar} />
      ) : (
        <>
          <div className="m3d-barra">
            <button type="button" className="btn ghost m3d-modo" onClick={cambiar}>
              Ver en 3D
            </button>
          </div>
          {aviso && (
            <p className="m3d-aviso" role="status">
              {aviso}
            </p>
          )}
          {plano}
        </>
      )}
    </div>
  );
}

function Lienzo({
  escena,
  etiqueta,
  className,
  alFallar,
  cambiar,
}: {
  escena: Escena;
  etiqueta?: string;
  className?: string;
  alFallar: (aviso: string) => void;
  cambiar: () => void;
}) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const motor = useRef<Motor | null>(null);
  const ultima = useRef(escena);
  const arrastre = useRef<{ id: number; x: number; y: number } | null>(null);
  const [estado, setEstado] = useState<Estado>('cargando');

  ultima.current = escena;

  useEffect(() => {
    const el = lienzo.current;
    if (!el) return;
    let vivo = true;
    import('./motor')
      .then(({ crearMotor }) =>
        crearMotor(el, {
          movimientoReducido: movimientoReducido(),
          alPerder: () => vivo && alFallar('La vista 3D se detuvo (la GPU dejó de responder): sigue en 2D.'),
        }),
      )
      .then((m) => {
        if (!vivo) {
          m.destruir();
          return;
        }
        motor.current = m;
        m.poner(ultima.current);
        setEstado('listo');
      })
      .catch((e: unknown) => {
        console.error('mundo3d:', e);
        if (vivo) alFallar('No se pudo abrir la vista 3D en este navegador: se ve en 2D.');
      });
    return () => {
      vivo = false;
      motor.current?.destruir();
      motor.current = null;
    };
  }, [alFallar]);

  useEffect(() => {
    motor.current?.poner(escena);
  }, [escena]);

  const abajo = (e: PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    arrastre.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const mueve = (e: PointerEvent<HTMLCanvasElement>) => {
    const a = arrastre.current;
    if (!a || a.id !== e.pointerId) return;
    motor.current?.orbitar(-(e.clientX - a.x) * 0.008, (e.clientY - a.y) * 0.006);
    a.x = e.clientX;
    a.y = e.clientY;
  };
  const suelta = (e: PointerEvent<HTMLCanvasElement>) => {
    if (arrastre.current?.id === e.pointerId) arrastre.current = null;
  };

  return (
    <>
      <div className="m3d-barra" role="group" aria-label="Cámara del mundo 3D">
        {CAMARA.map(([texto, nombre, hacer]) => (
          <button
            key={nombre}
            type="button"
            className="btn ghost m3d-cam"
            aria-label={nombre}
            title={nombre}
            onClick={() => motor.current && hacer(motor.current)}
            // Un clic no le quita el foco al puzzle (el editor, la carrera): las teclas siguen yendo allá.
            onMouseDown={(e) => e.preventDefault()}
            disabled={estado !== 'listo'}
          >
            <span aria-hidden="true">{texto}</span>
          </button>
        ))}
        <button type="button" className="btn ghost m3d-modo" onClick={cambiar}>
          Ver en 2D
        </button>
      </div>
      <div
        className={`m3d-marco is-${estado}${className ? ` ${className}` : ''}`}
        {...(etiqueta ? { role: 'img', 'aria-label': etiqueta } : { 'aria-hidden': true })}
      >
        <canvas
          ref={lienzo}
          className="m3d-lienzo"
          aria-hidden="true"
          onPointerDown={abajo}
          // Arrastrar para girar tampoco le quita el foco al puzzle.
          onMouseDown={(e) => e.preventDefault()}
          onPointerMove={mueve}
          onPointerUp={suelta}
          onPointerCancel={suelta}
        />
        {estado === 'cargando' && <span className="m3d-carga">Armando el mundo 3D…</span>}
      </div>
    </>
  );
}
