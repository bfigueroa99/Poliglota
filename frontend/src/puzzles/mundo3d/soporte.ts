// Si la vista 3D se puede usar, sin bajar el motor: la pregunta es barata y la respuesta se guarda para toda la
// visita. El motor (motor.ts, un paquete aparte) se baja solo si hay un adaptador WebGPU.

/** Si el navegador tiene la API de WebGPU (en jsdom y en navegadores viejos, no). */
export function hayWebGPU(): boolean {
  return typeof navigator !== 'undefined' && 'gpu' in navigator && Boolean((navigator as Navigator & { gpu?: GPU }).gpu);
}

let adaptador: Promise<boolean> | null = null;

/** Si hay un adaptador de verdad (con la API puede no haberlo: GPU en la lista negra, sin controlador). */
export function hayAdaptador(): Promise<boolean> {
  adaptador ??= hayWebGPU()
    ? navigator.gpu.requestAdapter().then(
        (a) => Boolean(a),
        () => false,
      )
    : Promise.resolve(false);
  return adaptador;
}

/** La preferencia del jugador, en este navegador: el 3D por omisión. */
const CLAVE = 'poliglota.vista3d';

export function prefiere3D(): boolean {
  try {
    return window.localStorage.getItem(CLAVE) !== '2d';
  } catch {
    return true;
  }
}

export function guardarPreferencia(tresD: boolean): void {
  try {
    window.localStorage.setItem(CLAVE, tresD ? '3d' : '2d');
  } catch {
    // Sin almacenamiento: vale mientras la página esté abierta.
  }
}

/** Si el jugador pidió menos movimiento: entonces nada se anima solo y los cambios son de una vez. */
export function movimientoReducido(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
}
