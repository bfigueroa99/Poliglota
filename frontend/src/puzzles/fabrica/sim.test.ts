// El simulador de la Fábrica: el protocolo para construir, cómo avanzan las piezas por las cintas (de a una, sin
// entrar por el frente, esperando cuando adelante está lleno), cómo trabajan las máquinas, las fuentes que pierden
// piezas y el código de la fábrica.

import { describe, expect, it } from 'vitest';
import { buildFactory, decodeLayout, encodeLayout, LayoutError } from './layout';
import { Factory, MAX_COMMANDS, starsFor, type FactoryDef } from './sim';

const row = (over: Partial<FactoryDef> = {}): FactoryDef => ({
  rows: ['S....R'],
  sources: [{ x: 0, y: 0, item: 'ore', dir: 'east', every: 1 }],
  goal: { item: 'ore', count: 3 },
  ticks: 30,
  ...over,
});

describe('construir', () => {
  it('pone y saca edificios, y dice qué hay en cada casilla', () => {
    const f = new Factory({ ...row(), rows: ['S.#.R'] });
    expect(f.handle('size')).toBe('5 1');
    expect(f.handle('goal')).toBe('ore 3 30');
    expect(f.handle('tile 0 0')).toBe('source ore east 1');
    expect(f.handle('tile 2 0')).toBe('wall');
    expect(f.handle('tile 4 0')).toBe('receiver');
    expect(f.handle('tile 1 0')).toBe('floor');
    expect(f.handle('tile 9 0')).toBe('err range');
    expect(f.handle('place belt 1 0 east')).toBe('ok');
    expect(f.handle('tile 1 0')).toBe('belt east');
    expect(f.handle('place mixer 3 0 w alloy')).toBe('ok');
    expect(f.handle('tile 3 0')).toBe('mixer west alloy');
    expect(f.handle('cost')).toBe('7');
    expect(f.handle('remove 1 0')).toBe('ok');
    expect(f.handle('remove 1 0')).toBe('err empty');
    expect(f.handle('cost')).toBe('6');
  });

  it('no deja construir sobre muros, fuentes, la bodega ni otro edificio', () => {
    const f = new Factory({ ...row(), rows: ['S.#.R'] });
    expect(f.handle('place belt 2 0 east')).toBe('err wall');
    expect(f.handle('place belt 0 0 east')).toBe('err occupied');
    expect(f.handle('place belt 4 0 east')).toBe('err occupied');
    f.handle('place belt 1 0 east');
    expect(f.handle('place smelter 1 0 east')).toBe('err occupied');
    expect(f.handle('place belt 7 0 east')).toBe('err range');
  });

  it('explica lo mal escrito, sin construir nada', () => {
    const f = new Factory(row());
    expect(f.handle('place cinta 1 0 east')).toBe('err kind');
    expect(f.handle('place belt 1 0 up')).toBe('err direction');
    expect(f.handle('place mixer 1 0 east')).toBe('err recipe');
    expect(f.handle('place mixer 1 0 east soup')).toBe('err recipe');
    expect(f.handle('place belt 1 0 east alloy')).toBe('err recipe');
    expect(f.handle('place belt one 0 east')).toBe('err args');
    expect(f.handle('build')).toBe('err command');
    expect(f.cost).toBe(0);
  });

  it('corta un programa que nunca termina', () => {
    const f = new Factory(row());
    for (let i = 0; i < MAX_COMMANDS; i++) f.handle('cost');
    expect(f.handle('cost')).toBe('end');
  });

  it('una vez que la fábrica corre, ya no se construye', () => {
    const f = new Factory(row());
    f.step();
    expect(f.handle('place belt 1 0 east')).toBe('end');
    expect(f.handle('tile 1 0')).toBe('floor');
  });
});

describe('producir', () => {
  const belts = (f: Factory, xs: number[], dir = 'east', y = 0) => xs.forEach((x) => expect(f.handle(`place belt ${x} ${y} ${dir}`)).toBe('ok'));

  it('una pieza avanza una casilla por tic y la bodega la recibe', () => {
    const f = new Factory(row({ goal: { item: 'ore', count: 1 } }));
    belts(f, [1, 2, 3, 4]);
    f.step(); // la mina deja la primera pieza en (1, 0)
    expect(f.items()).toEqual([{ id: 1, x: 1, y: 0, item: 'ore', machine: false }]);
    f.step();
    f.step();
    f.step();
    expect(f.delivered.ore).toBe(0);
    expect(f.step()).toBe('won');
    expect(f.tick).toBe(5);
  });

  it('cada pieza lleva un número que no cambia mientras avanza (la vista 3D la anima de casilla en casilla)', () => {
    const f = new Factory(row({ goal: { item: 'ore', count: 9 }, ticks: 20 }));
    belts(f, [1, 2, 3, 4]);
    f.step();
    f.step();
    // La primera pieza va en (2, 0) y la segunda acaba de salir de la mina.
    expect(f.items().map(({ id, x }) => [id, x])).toEqual([
      [2, 1],
      [1, 2],
    ]);
    f.step();
    expect(f.items().find((i) => i.id === 1)?.x).toBe(3);
    expect(f.items().find((i) => i.id === 2)?.x).toBe(2);
  });

  it('lo que sale de una máquina es una pieza nueva, con su propio número', () => {
    const f = new Factory(row({ goal: { item: 'metal', count: 1 }, ticks: 30 }));
    belts(f, [1]);
    expect(f.handle('place smelter 2 0 east')).toBe('ok');
    belts(f, [3, 4]);
    const vistas = new Set<number>();
    while (f.step() === 'running') for (const i of f.items()) if (i.item === 'metal') vistas.add(i.id);
    expect(f.status).toBe('won');
    // El mineral que entró al horno no sigue como metal: el metal es otra pieza.
    expect([...vistas].every((id) => id > 1)).toBe(true);
  });

  it('una fila llena avanza entera: una pieza por tic llega a la bodega', () => {
    const f = new Factory(row({ goal: { item: 'ore', count: 99 }, ticks: 20 }));
    belts(f, [1, 2, 3, 4]);
    f.run();
    // La primera llega en el tic 5 y después una por tic: 16 en 20 tics.
    expect(f.delivered.ore).toBe(16);
    expect(f.lost).toBe(0);
  });

  it('si adelante no hay lugar, la pieza espera y la mina pierde lo que no puede entregar', () => {
    const f = new Factory(row({ rows: ['S..#R'], goal: { item: 'ore', count: 1 }, ticks: 6 }));
    belts(f, [1, 2]);
    expect(f.run()).toBe('out');
    expect(f.items()).toHaveLength(2);
    expect(f.lost).toBe(4);
  });

  it('una cinta no recibe por su frente', () => {
    const f = new Factory(row({ goal: { item: 'ore', count: 1 }, ticks: 5 }));
    // La cinta de (1, 0) mira hacia la mina: la mina no le puede entregar.
    f.handle('place belt 1 0 west');
    f.run();
    expect(f.items()).toEqual([]);
    expect(f.lost).toBe(5);
  });

  it('dos caminos se juntan por el costado de una cinta', () => {
    const f = new Factory({
      rows: ['S...', '...R'],
      sources: [{ x: 0, y: 0, item: 'ore', dir: 'east', every: 2 }],
      goal: { item: 'ore', count: 2 },
      ticks: 20,
    });
    f.handle('place belt 1 0 south');
    belts(f, [1, 2], 'east', 1);
    expect(f.run()).toBe('won');
  });

  it('el horno hace metal en 2 tics y lo entrega hacia donde mira', () => {
    const f = new Factory(row({ goal: { item: 'metal', count: 1 } }));
    f.handle('place smelter 1 0 east');
    belts(f, [2, 3, 4]);
    f.step(); // tic 1: la mina deja mineral en el horno
    expect(f.machineState(1, 0)).toEqual({ inputs: ['ore'], making: null, busy: 0 });
    f.step(); // tic 2: el horno empieza
    expect(f.machineState(1, 0)?.making).toBe('metal');
    f.run();
    expect(f.status).toBe('won');
    expect(f.delivered.ore).toBe(0);
  });

  it('una máquina no recibe lo que no usa', () => {
    const f = new Factory(row({ goal: { item: 'metal', count: 1 }, ticks: 4 }));
    f.handle('place press 1 0 east');
    f.run();
    expect(f.machineState(1, 0)).toEqual({ inputs: [], making: null, busy: 0 });
    expect(f.lost).toBe(4);
  });

  it('la mezcladora espera sus dos entradas', () => {
    const f = new Factory({
      rows: ['S...', 'S.R.'],
      sources: [
        { x: 0, y: 0, item: 'metal', dir: 'east', every: 1 },
        { x: 0, y: 1, item: 'ice', dir: 'east', every: 1 },
      ],
      goal: { item: 'alloy', count: 2 },
      ticks: 20,
    });
    f.handle('place belt 1 0 south');
    f.handle('place mixer 1 1 east alloy');
    expect(f.run()).toBe('won');
  });

  it('sin edificios, el tiempo se acaba', () => {
    const f = new Factory(row({ ticks: 3 }));
    expect(f.run()).toBe('out');
    expect(f.tick).toBe(3);
  });
});

describe('las estrellas', () => {
  it('tres costando el par o menos, dos hasta un 30 % más, una si cumple', () => {
    expect(starsFor(10, 10)).toBe(3);
    expect(starsFor(13, 10)).toBe(2);
    expect(starsFor(14, 10)).toBe(1);
  });
});

describe('el código de la fábrica', () => {
  it('guarda los edificios en orden de lectura y los vuelve a dar', () => {
    const f = new Factory({ ...row(), rows: ['S.....', '......', '.....R'] });
    f.handle('place belt 2 1 south');
    f.handle('place smelter 1 0 east');
    f.handle('place mixer 3 2 e module');
    const code = encodeLayout('primera-cinta', f.layout());
    expect(code).toBe('fab1.primera-cinta.3.s1,0e;b2,1s;m3,2em');
    expect(decodeLayout(code).layout).toEqual(f.layout());
  });

  it('acepta el código partido en líneas y explica uno cortado o ajeno', () => {
    expect(decodeLayout('fab1.primera-cinta.2.b1,0e;\n  b2,0e').layout).toHaveLength(2);
    expect(() => decodeLayout('inv1.primera-fila.1.H')).toThrow(LayoutError);
    expect(() => decodeLayout('fab1.primera-cinta.3.b1,0e')).toThrow(/se cortó/);
    expect(() => decodeLayout('fab1.primera-cinta.1.x1,0e')).toThrow(/no se entiende/);
  });

  it('armar la fábrica de un código aplica las mismas reglas que construir', () => {
    expect(() => buildFactory(row(), [{ kind: 'belt', x: 0, y: 0, dir: 'east' }])).toThrow(/no se puede poner/);
  });

  it('una fábrica rearmada de su código produce exactamente lo mismo', () => {
    const f = new Factory(row({ goal: { item: 'ore', count: 4 } }));
    belts(f);
    const again = buildFactory(row({ goal: { item: 'ore', count: 4 } }), decodeLayout(encodeLayout('x', f.layout())).layout);
    expect(again.run()).toBe(f.run());
    expect(again.tick).toBe(f.tick);
    function belts(fx: Factory) {
      for (const x of [1, 2, 3, 4]) fx.handle(`place belt ${x} 0 east`);
    }
  });
});
