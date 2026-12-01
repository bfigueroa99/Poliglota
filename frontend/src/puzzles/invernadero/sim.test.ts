// El simulador y el protocolo del bot: lo que responde cada orden, qué gasta batería y qué no, cómo crecen las
// plantas, el riego, la plaga y el código de repetición.

import { describe, expect, it } from 'vitest';
import { decodeReplay, encodeActions, encodeReplay, replay, ReplayError } from './replay';
import { Bay, MAX_COMMANDS, starsFor, type BayDef } from './sim';

const def = (over: Partial<BayDef> = {}): BayDef => ({ rows: ['.L#', '..:'], start: { x: 0, y: 0 }, goal: { lettuce: 1 }, battery: 20, ...over });

describe('el protocolo', () => {
  it('mirar es gratis y no deja pasar el tiempo', () => {
    const bay = new Bay(def());
    expect(bay.handle('look')).toBe('tray none none 0 0');
    expect(bay.handle('cell 1 0')).toBe('tray lettuce ripe 0 0');
    expect(bay.handle('cell 2 0')).toBe('pillar none none 0 0');
    expect(bay.handle('cell 2 1')).toBe('dark none none 0 0');
    expect(bay.handle('cell 3 0')).toBe('err range');
    expect(bay.handle('pos')).toBe('0 0');
    expect(bay.handle('size')).toBe('3 2');
    expect(bay.handle('battery')).toBe('20');
    expect(bay.handle('count lettuce')).toBe('0');
    expect(bay.handle('need lettuce')).toBe('1');
    expect(bay.handle('need tomato')).toBe('0');
    expect(bay.used).toBe(0);
  });

  it('una orden mal escrita responde un error y no gasta batería', () => {
    const bay = new Bay(def());
    expect(bay.handle('jump')).toBe('err command');
    expect(bay.handle('move up')).toBe('err direction');
    expect(bay.handle('move')).toBe('err direction');
    expect(bay.handle('plant banana')).toBe('err crop');
    expect(bay.handle('harvest now')).toBe('err args');
    expect(bay.handle('cell 1')).toBe('err args');
    expect(bay.handle('count')).toBe('err crop');
    expect(bay.used).toBe(0);
  });

  it('acepta mayúsculas, espacios de sobra y las direcciones cortas', () => {
    const bay = new Bay(def());
    expect(bay.handle('  MOVE   E  ')).toBe('ok');
    expect(bay.handle('pos')).toBe('1 0');
  });

  it('los bordes y los pilares bloquean, y chocar gasta batería', () => {
    const bay = new Bay(def({ rows: ['..#'], goal: { lettuce: 1 } }));
    expect(bay.handle('move north')).toBe('blocked');
    expect(bay.handle('move west')).toBe('blocked');
    expect(bay.handle('move east')).toBe('ok');
    expect(bay.handle('move east')).toBe('blocked');
    expect(bay.used).toBe(4);
    expect(bay.handle('pos')).toBe('1 0');
  });

  it('cosechar: madura da el cultivo, verde se pierde, vacía no da nada', () => {
    const bay = new Bay(def({ rows: ['Ll.'], goal: { lettuce: 5 } }));
    expect(bay.handle('harvest')).toBe('ok lettuce');
    expect(bay.handle('move east')).toBe('ok');
    expect(bay.handle('harvest')).toBe('lost');
    expect(bay.handle('harvest')).toBe('empty');
    expect(bay.handle('count lettuce')).toBe('1');
    expect(bay.lost).toBe(1);
  });

  it('cada cultivo se siembra en su piso y madura en sus tics', () => {
    const bay = new Bay(def({ rows: ['.:'], goal: { lettuce: 9 } }));
    expect(bay.handle('plant mushroom')).toBe('err floor');
    expect(bay.handle('plant lettuce')).toBe('ok');
    expect(bay.handle('plant tomato')).toBe('err occupied');
    // Sembrar dejó pasar un tic, y el intento de sembrar encima, otro: le faltan 3.
    expect(bay.handle('look')).toBe('tray lettuce growing 0 3');
    for (let i = 0; i < 3; i++) bay.handle('wait');
    expect(bay.handle('look')).toBe('tray lettuce ripe 0 0');
    expect(bay.handle('move east')).toBe('ok');
    expect(bay.handle('plant lettuce')).toBe('err floor');
    expect(bay.handle('plant mushroom')).toBe('ok');
  });

  it('se gana al cumplir la meta y después toda acción responde «end» (mirar sigue funcionando)', () => {
    const bay = new Bay(def());
    bay.handle('move east');
    expect(bay.handle('harvest')).toBe('ok lettuce');
    expect(bay.status).toBe('won');
    expect(bay.handle('move west')).toBe('end');
    expect(bay.handle('pos')).toBe('1 0');
    expect(bay.used).toBe(2);
  });

  it('se pierde al quedar sin batería', () => {
    const bay = new Bay(def({ battery: 3 }));
    bay.handle('wait');
    bay.handle('wait');
    expect(bay.status).toBe('running');
    bay.handle('wait');
    expect(bay.status).toBe('out');
    expect(bay.handle('wait')).toBe('end');
  });

  it('corta un programa que solo mira, sin hacer nada', () => {
    const bay = new Bay(def());
    for (let i = 0; i < MAX_COMMANDS; i++) bay.handle('look');
    expect(bay.handle('look')).toBe('end');
  });
});

describe('el riego', () => {
  const watered = (): BayDef => def({ rows: ['.t'], goal: { tomato: 1 }, battery: 60, rules: { water: { tank: 2, fill: 5 } } });

  it('sin agua no crece; un riego alcanza para «fill» tics', () => {
    const bay = new Bay(watered());
    bay.handle('move east');
    expect(bay.handle('look')).toBe('tray tomato growing 0 10');
    expect(bay.handle('water')).toBe('ok');
    // El riego dejó pasar el primer tic con agua.
    expect(bay.handle('look')).toBe('tray tomato growing 4 9');
    for (let i = 0; i < 6; i++) bay.handle('wait');
    expect(bay.handle('look')).toBe('tray tomato growing 0 5');
    expect(bay.handle('tank')).toBe('1');
  });

  it('el tanque se vacía y solo se recarga en el muelle', () => {
    const bay = new Bay(watered());
    bay.handle('water');
    bay.handle('water');
    expect(bay.handle('water')).toBe('err tank-empty');
    bay.handle('move east');
    expect(bay.handle('refill')).toBe('err not-at-dock');
    bay.handle('move west');
    expect(bay.handle('refill')).toBe('ok');
    expect(bay.handle('tank')).toBe('2');
  });

  it('sin la regla de riego, regar no hace nada', () => {
    const bay = new Bay(def());
    expect(bay.handle('water')).toBe('err no-tank');
    expect(bay.handle('refill')).toBe('err no-tank');
  });
});

describe('la plaga', () => {
  it('cada «every» tics salta a las vecinas con planta, y sacarla la limpia', () => {
    const bay = new Bay(def({ rows: ['xt.', 'tTt'], goal: { tomato: 5 }, battery: 50, rules: { pests: { every: 2 } } }));
    expect(bay.handle('cell 1 0').split(' ')[2]).toBe('growing');
    bay.handle('wait');
    bay.handle('wait');
    expect(bay.handle('cell 1 0').split(' ')[2]).toBe('pest');
    expect(bay.handle('cell 0 1').split(' ')[2]).toBe('pest');
    // La madura del medio no era vecina de la primera: sigue sana hasta el próximo salto.
    expect(bay.handle('cell 1 1').split(' ')[2]).toBe('ripe');
    expect(bay.handle('harvest')).toBe('pest');
    expect(bay.cleaned).toBe(1);
    expect(bay.handle('look')).toBe('tray none none 0 0');
  });
});

describe('las estrellas', () => {
  it('tres dentro del par, dos hasta un 30 % más, una si se cumplió', () => {
    expect(starsFor(10, 10)).toBe(3);
    expect(starsFor(13, 10)).toBe(2);
    expect(starsFor(14, 10)).toBe(1);
  });
});

describe('el código de repetición', () => {
  it('comprime las rachas y vuelve a dar las mismas acciones', () => {
    const bay = new Bay(def({ rows: ['.....'], battery: 99, goal: { lettuce: 9 } }));
    for (const line of ['move east', 'move east', 'move east', 'harvest', 'plant lettuce', 'wait', 'wait', 'move west']) bay.handle(line);
    expect(encodeActions(bay.actions)).toBe('E3HlZ2W');
    const code = encodeReplay('primera-fila', bay.actions);
    expect(code).toBe('inv1.primera-fila.8.E3HlZ2W');
    expect(decodeReplay(code).actions).toEqual(bay.actions);
  });

  it('acepta el código partido en líneas, como queda al copiarlo de una terminal', () => {
    expect(decodeReplay('inv1.primera-fila.4.E2\n  H\r\nW ').actions).toHaveLength(4);
  });

  it('explica un código cortado o que no es del Invernadero', () => {
    expect(() => decodeReplay('hola')).toThrow(ReplayError);
    expect(() => decodeReplay('inv1.primera-fila.9.E3H')).toThrow(/se cortó/);
    expect(() => decodeReplay('inv1.primera-fila.2.E?')).toThrow(/no es una acción|posición/);
  });

  it('repetir las acciones da exactamente la misma bahía', () => {
    const d = def({ rows: ['xt.', 'tTt'], goal: { tomato: 1 }, battery: 50, rules: { pests: { every: 2 } } });
    const bay = new Bay(d);
    for (const line of ['move south', 'move east', 'wait', 'harvest']) bay.handle(line);
    const again = replay(d, decodeReplay(encodeReplay('x', bay.actions)).actions);
    expect(again.cells).toEqual(bay.cells);
    expect(again.status).toBe(bay.status);
    expect(again.used).toBe(bay.used);
  });
});
