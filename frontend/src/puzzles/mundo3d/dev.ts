// El banco de pruebas de la vista 3D (dev/mundo3d.html, solo en desarrollo): escenas fijas de cada puzzle, una por pose,
// y `window.__mundo`, el contrato con que `capturar.mjs` de la skill mundo-procedural saca las capturas para el crítico
// visual y mide el recorrido con los timestamps de la GPU. Nada de esto llega al build de la app.

import '../../styles.css';
import '../../themes/atlas.css';
import type { Escena } from './escena';
import { crearMotor, type Motor } from './motor';
import { cargarPoses } from './dev-poses';

declare global {
  interface Window {
    __mundo?: unknown;
  }
}

const lienzo = document.getElementById('lienzo') as HTMLCanvasElement;
const dosCuadros = () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));

async function arrancar() {
  const POSES = await cargarPoses();
  const motor: Motor = await crearMotor(lienzo, { movimientoReducido: false, alPerder: (m) => console.error('perdido:', m) });
  const mostrar = (escena: Escena) => {
    motor.poner(escena);
    motor.centrar();
    motor.terminarAnimaciones();
  };
  const pedida = Number(new URLSearchParams(location.search).get('pose') ?? 0);
  mostrar(POSES[pedida % POSES.length].escena());
  await dosCuadros();
  console.info(`mundo3d: ${motor.adaptador}, timestamps ${motor.timestamps ? 'sí' : 'no'}`);

  window.__mundo = {
    listo: Promise.resolve(),
    poses: POSES.length,
    async pose(i: number) {
      // Las capturas, siempre a resolución completa: el renderizador por software la bajaría por lento.
      motor.fijarResolucion(1);
      const pose = POSES[i];
      mostrar(pose.escena());
      if (pose.orbita) motor.orbitar(pose.orbita[0], pose.orbita[1]);
      if (pose.zoom) motor.acercar(pose.zoom);
      motor.congelar(10);
      motor.terminarAnimaciones();
      await dosCuadros();
      return motor.foto();
    },
    async secuencia(n: number) {
      // Las reproducciones de cada puzzle, una tras otra (cuadros seguidos del mismo puzzle), con la cámara paseando.
      const pasos = POSES.filter((p) => p.paso);
      const porPuzzle = Math.ceil(n / pasos.length);
      motor.fijarResolucion(1);
      motor.congelar(null);
      motor.pasear(true);
      const out: string[] = [];
      for (let k = 0; k < n; k++) {
        const p = pasos[Math.floor(k / porPuzzle)];
        if (p.paso) motor.poner(p.paso(k % porPuzzle + 4));
        // Un paso de la reproducción dura lo que dura en la app: la foto se saca cuando ya avanzó.
        await new Promise((r) => setTimeout(r, 140));
        out.push(await motor.foto());
      }
      motor.pasear(false);
      motor.fijarResolucion(null);
      return out;
    },
    async recorrido(s: number) {
      motor.fijarResolucion(1);
      motor.congelar(null);
      const pasos = POSES.filter((p) => p.paso);
      mostrar(pasos[0].escena());
      motor.pasear(true);
      motor.grabar(true);
      const t0 = performance.now();
      let k = 0;
      while (performance.now() - t0 < s * 1000) {
        const p = pasos[Math.floor(k / 20) % pasos.length];
        if (p.paso) motor.poner(p.paso(k));
        k++;
        await new Promise((r) => setTimeout(r, 120));
      }
      const datos = motor.grabar(false);
      motor.pasear(false);
      motor.fijarResolucion(null);
      return datos;
    },
  };
}

arrancar().catch((e) => console.error('mundo3d:', e));
