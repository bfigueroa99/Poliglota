// Sonidos cortos hechos con WebAudio (sin archivos). Se pueden apagar desde el perfil; la preferencia es de
// cada navegador.

const KEY = 'poliglota:sonido';
let ctx: AudioContext | null = null;

export function soundEnabled(): boolean {
  try {
    return localStorage.getItem(KEY) !== 'no';
  } catch {
    return true;
  }
}

export function setSoundEnabled(on: boolean): void {
  try {
    localStorage.setItem(KEY, on ? 'si' : 'no');
  } catch {
    // Sin almacenamiento: vale para esta visita.
  }
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', gain = 0.07) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  g.gain.setValueAtTime(0, ctx.currentTime + start);
  g.gain.linearRampToValueAtTime(gain, ctx.currentTime + start + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(ctx.currentTime + start);
  osc.stop(ctx.currentTime + start + dur + 0.02);
}

export function play(kind: 'good' | 'bad' | 'win' | 'tick'): void {
  if (!soundEnabled()) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    return;
  }
  switch (kind) {
    case 'good':
      tone(660, 0, 0.12, 'triangle');
      tone(990, 0.08, 0.18, 'triangle');
      break;
    case 'bad':
      tone(220, 0, 0.22, 'sawtooth', 0.04);
      break;
    case 'win':
      [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.25, 'triangle'));
      break;
    case 'tick':
      tone(1200, 0, 0.03, 'square', 0.015);
      break;
  }
}
