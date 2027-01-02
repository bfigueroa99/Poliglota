// El motor de Subredes. Primero, contra Python: ipv4.casos.json trae miles de casos que sacó la biblioteca `ipaddress`
// (casos_ipv4.py), también textos rotos, y el motor tiene que leer lo mismo. Después, una prueba por cada regla de la
// red: misma red, direcciones reservadas, IP repetida, ruta más específica, ruta por defecto, la puerta de enlace fuera
// de la red, un PC que no reenvía, la vuelta que falta y el paquete que da vueltas.

import { describe, expect, it } from 'vitest';
import casos from './ipv4.casos.json';
import {
  broadcastOf,
  buildNet,
  formatIPv4,
  longestMatch,
  networkOf,
  parseIPv4,
  parseNetwork,
  parsePrefix,
  reaches,
  readMask,
  send,
  talk,
  type NetDevice,
  type Topology,
  type Values,
} from './net';

interface Casos {
  python: string;
  ips: [string, number | null][];
  prefijos: [string, number | null][];
  redes: [string, number, number, number][];
  destinos: [string, [number, number] | ['bits', number, number] | null][];
  tablas: [[number, number][], number, number | null][];
}
const C = casos as unknown as Casos;

describe('el motor lee IPv4 como ipaddress de Python', () => {
  it(`las direcciones (${C.ips.length} casos de Python ${C.python}, la mitad rotos)`, () => {
    expect(C.ips.filter(([, v]) => v === null).length).toBeGreaterThan(100);
    for (const [text, want] of C.ips) expect(parseIPv4(text), JSON.stringify(text)).toBe(want);
  });

  it(`los prefijos y las máscaras en puntos (${C.prefijos.length} casos)`, () => {
    for (const [text, want] of C.prefijos) expect(parsePrefix(text), JSON.stringify(text)).toBe(want);
  });

  it(`la red y el broadcast de una dirección con su prefijo (${C.redes.length} casos, de /0 a /32)`, () => {
    for (const [ip, prefix, net, bc] of C.redes) {
      const n = parseIPv4(ip)!;
      expect([networkOf(n, prefix), broadcastOf(n, prefix)], `${ip}/${prefix}`).toEqual([net, bc]);
    }
  });

  it(`las redes de destino de una ruta, estrictas (${C.destinos.length} casos)`, () => {
    for (const [text, want] of C.destinos) {
      const got = parseNetwork(text);
      const mine = got.ok ? [got.net, got.prefix] : got.hostBits ? ['bits', got.hostBits.net, got.hostBits.prefix] : null;
      expect(mine, JSON.stringify(text)).toEqual(want);
    }
  });

  it(`gana la ruta de prefijo más largo; si empatan, la primera (${C.tablas.length} tablas)`, () => {
    for (const [table, dest, want] of C.tablas) {
      const routes = table.map(([net, prefix], k) => ({ net, prefix, k }));
      expect(longestMatch(routes, dest)?.k ?? null, `${formatIPv4(dest)} en ${JSON.stringify(table)}`).toBe(want);
    }
  });

  it('en la pantalla, la máscara acepta la barra delante y los espacios en los bordes', () => {
    expect(readMask('/26')).toBe(26);
    expect(readMask(' 255.255.255.192 ')).toBe(26);
    expect(readMask('//26')).toBeNull();
    expect(readMask('0.0.0.63')).toBeNull();
  });
});

// Una red chica para las reglas: dos switches unidos por R1, y lo que cada prueba cambie.
const pc = (id: string, link: string, ip: string, mask: string, gateway?: string): NetDevice => ({
  id,
  kind: 'pc',
  ifaces: [{ name: 'eth0', link, ip: { value: ip }, mask: { value: mask } }],
  routes: gateway ? [{ dest: { value: '0.0.0.0/0' }, via: { value: gateway } }] : [],
});
const router = (id: string, ifaces: [string, string, string][], routes: [string, string][] = []): NetDevice => ({
  id,
  kind: 'router',
  ifaces: ifaces.map(([name, link, cidrText]) => ({ name, link, ip: { value: cidrText.split('/')[0] }, mask: { value: `/${cidrText.split('/')[1]}` } })),
  routes: routes.map(([dest, via]) => ({ dest: { value: dest }, via: { value: via } })),
});
const topo = (...devices: NetDevice[]): Topology => ({
  links: [
    { id: 'S1', name: 'el switch S1' },
    { id: 'S2', name: 'el switch S2' },
    { id: 'S3', name: 'el switch S3' },
    { id: 'L1', name: 'el cable R1–R2' },
  ],
  devices,
});
const net = (t: Topology, values: Values = {}) => buildNet(t, values);

describe('las reglas de la red', () => {
  it('misma red: dos equipos se hablan directo si la máscara de cada uno pone al otro en su red', () => {
    const n = net(topo(pc('A', 'S1', '10.0.1.130', '/25'), pc('B', 'S1', '10.0.1.5', '/25')));
    expect(talk(n, 'A', 'B')).toEqual({ ok: false, why: 'De A a B: A no tiene una ruta hacia `10.0.1.5`: no está en su red, `10.0.1.128/25` y no tiene puerta de enlace.' });
    const ok = net(topo(pc('A', 'S1', '10.0.1.130', '/24'), pc('B', 'S1', '10.0.1.5', '/24')));
    expect(talk(ok, 'A', 'B')).toEqual({ ok: true });
    // En la misma red, pero en otro switch: nadie contesta.
    const apart = net(topo(pc('A', 'S1', '10.0.1.130', '/24'), pc('B', 'S2', '10.0.1.5', '/24')));
    expect(reaches(apart, 'A', 'B')).toMatchObject({ ok: false, why: 'A busca a `10.0.1.5` en el switch S1, pero ahí nadie tiene esa dirección.' });
  });

  it('una máscara distinta deja el camino de ida y no el de vuelta', () => {
    const n = net(topo(pc('A', 'S1', '10.0.0.5', '/25'), pc('C', 'S1', '10.0.0.70', '/26')));
    expect(reaches(n, 'A', 'C')?.ok).toBe(true);
    expect(talk(n, 'A', 'C')).toEqual({ ok: false, why: 'La ida llega, pero la respuesta no vuelve: C no tiene una ruta hacia `10.0.0.5`: no está en su red, `10.0.0.64/26` y no tiene puerta de enlace.' });
  });

  it('direcciones reservadas: la de red y el broadcast no se le dan a un equipo', () => {
    const t = topo(pc('A', 'S1', '10.0.0.5', '/24'), { ...pc('B', 'S1', '', '/26'), ifaces: [{ name: 'eth0', link: 'S1', ip: { edit: true }, mask: { value: '/26' } }] });
    expect(net(t, { 'B.eth0.ip': '10.0.0.64' }).problems).toEqual([{ key: 'B.eth0.ip', text: '`10.0.0.64` es la dirección de red de `10.0.0.64/26`: no se le da a un equipo.' }]);
    expect(net(t, { 'B.eth0.ip': '10.0.0.127' }).problems).toEqual([{ key: 'B.eth0.ip', text: '`10.0.0.127` es el broadcast de `10.0.0.64/26`: no se le da a un equipo.' }]);
    expect(net(t, { 'B.eth0.ip': '10.0.0.65' }).problems).toEqual([]);
    expect(net(t, { 'B.eth0.ip': '10.0.0.065' }).problems).toEqual([{ key: 'B.eth0.ip', text: '`10.0.0.065` no es una IPv4: son cuatro números de 0 a 255 separados por puntos.' }]);
  });

  it('una IP repetida no sirve en ninguna de las dos interfaces', () => {
    const t = topo(pc('A', 'S1', '10.0.0.5', '/24'), { ...pc('B', 'S1', '', '/24'), ifaces: [{ name: 'eth0', link: 'S1', ip: { edit: true }, mask: { value: '/24' } }] });
    const n = net(t, { 'B.eth0.ip': '10.0.0.5' });
    expect(n.problems).toEqual([{ key: 'B.eth0.ip', text: '`10.0.0.5` está repetida: la tienen A (eth0) y B (eth0).' }]);
    expect(n.ifaces).toEqual([]);
  });

  it('en una ruta, la red de destino empieza en su dirección de red, como en `IPv4Network` estricta de Python', () => {
    const t = topo({ ...router('R1', [['eth0', 'S1', '10.0.1.1/24']]), routes: [{ dest: { edit: true }, via: { value: '10.0.1.2' } }] });
    expect(net(t, { 'R1.route0.dest': '10.0.2.5/24' }).problems).toEqual([{ key: 'R1.route0.dest', text: '`10.0.2.5/24` no es el comienzo de su red: la red es `10.0.2.0/24`.' }]);
    expect(net(t, { 'R1.route0.dest': 'default' }).routes).toEqual([{ dev: 'R1', net: 0, prefix: 0, via: parseIPv4('10.0.1.2') }]);
    expect(net(t, { 'R1.route0.dest': '10.0.2.0/255.255.255.0' }).routes[0]).toMatchObject({ net: parseIPv4('10.0.2.0'), prefix: 24 });
    // Sin barra sería un /32: se avisa en vez de usarla.
    expect(net(t, { 'R1.route0.dest': '0.0.0.0' })).toMatchObject({
      routes: [],
      problems: [{ key: 'R1.route0.dest', text: '`0.0.0.0` no lleva prefijo: para la ruta por defecto, escribe `0.0.0.0/0` o `default`.' }],
    });
    expect(net(t, { 'R1.route0.dest': '10.0.2.0' }).problems[0].text).toBe('`10.0.2.0` no lleva prefijo: se leería como `/32`, una sola dirección. Escribe la red con su barra.');
  });

  // A en S1, R1 entre S1 y S2, R2 en S2 con una tercera red detrás, B en S3.
  const twoRouters = (r1: [string, string][]) =>
    net(
      topo(
        pc('A', 'S1', '10.0.1.10', '/24', '10.0.1.1'),
        router('R1', [['eth0', 'S1', '10.0.1.1/24'], ['eth1', 'S2', '10.0.2.1/24']], r1),
        router('R2', [['eth0', 'S2', '10.0.2.2/24'], ['eth1', 'S3', '10.0.3.1/24']], [['0.0.0.0/0', '10.0.2.1']]),
        pc('B', 'S3', '10.0.3.7', '/24', '10.0.3.1'),
      ),
    );

  it('la ruta más específica gana, también a la ruta por defecto', () => {
    // Por defecto a un lado que no es, pero con la ruta a 10.0.3.0/24 hacia R2: gana la de /24.
    const n = twoRouters([['0.0.0.0/0', '10.0.1.99'], ['10.0.3.0/24', '10.0.2.2']]);
    expect(send(n, 'A', parseIPv4('10.0.3.7')!)).toMatchObject({ ok: true, path: ['A', 'R1', 'R2', 'B'] });
    expect(talk(n, 'A', 'B')).toEqual({ ok: true });
  });

  it('la ruta por defecto lleva lo que ninguna otra incluye', () => {
    expect(talk(twoRouters([['0.0.0.0/0', '10.0.2.2']]), 'A', 'B')).toEqual({ ok: true });
    expect(talk(twoRouters([]), 'A', 'B')).toEqual({
      ok: false,
      why: 'De A a B: R1 no tiene una ruta hacia `10.0.3.7`: no está en sus redes, `10.0.1.0/24` y `10.0.2.0/24` y ninguna de sus rutas la incluye.',
    });
  });

  it('el siguiente salto tiene que estar en una red del que lo manda', () => {
    const n = twoRouters([['10.0.3.0/24', '10.0.3.1']]);
    expect(talk(n, 'A', 'B')).toEqual({
      ok: false,
      why: 'De A a B: R1 manda el paquete a `10.0.3.1`, el siguiente salto de su ruta, pero esa dirección no está en sus redes, `10.0.1.0/24` y `10.0.2.0/24`.',
    });
    const off = net(topo(pc('A', 'S1', '10.0.1.10', '/24', '10.0.2.1'), pc('B', 'S1', '10.0.2.7', '/24')));
    expect(reaches(off, 'A', 'B')).toMatchObject({ ok: false, why: 'A manda el paquete a `10.0.2.1`, su puerta de enlace, pero esa dirección no está en su red, `10.0.1.0/24`.' });
  });

  it('una puerta de enlace que es la propia dirección del PC lo dice así', () => {
    const n = net(topo(pc('A', 'S1', '10.0.1.10', '/24', '10.0.1.10'), pc('B', 'S1', '10.0.2.7', '/24')));
    expect(reaches(n, 'A', 'B')).toMatchObject({ ok: false, why: 'A manda el paquete a `10.0.1.10`, su puerta de enlace, pero esa es su propia dirección: tiene que ser la de otro equipo.' });
  });

  it('un PC no reenvía: una puerta de enlace que es otro PC no saca el paquete', () => {
    const n = net(topo(pc('A', 'S1', '10.0.1.10', '/24', '10.0.1.20'), pc('P', 'S1', '10.0.1.20', '/24'), pc('B', 'S1', '10.0.2.7', '/24')));
    expect(reaches(n, 'A', 'B')).toMatchObject({ ok: false, path: ['A', 'P'], why: 'P recibe el paquete, pero no es un router: no se lo pasa a nadie.' });
  });

  it('un paquete que va y vuelve entre dos routers se pierde cuando se acaba el TTL', () => {
    // R1 manda a R2 todo lo de 10.0.0.0/16 y R2 se lo devuelve: nadie tiene 10.0.9.9.
    const n = net(
      topo(
        pc('A', 'S1', '10.0.1.10', '/24', '10.0.1.1'),
        router('R1', [['eth0', 'S1', '10.0.1.1/24'], ['eth1', 'L1', '10.0.0.1/30']], [['10.0.0.0/16', '10.0.0.2']]),
        router('R2', [['eth0', 'L1', '10.0.0.2/30']], [['0.0.0.0/0', '10.0.0.1']]),
      ),
    );
    expect(send(n, 'A', parseIPv4('10.0.9.9')!)).toMatchObject({ ok: false, why: 'El paquete da vueltas (A → R1 → R2 → R1 → R2 → …) hasta que se le acaba el TTL.' });
  });

  it('lo que escribe el jugador se repite corto y sin comillas invertidas, que romperían el mensaje', () => {
    const t = topo({ ...pc('B', 'S1', '', '/24'), ifaces: [{ name: 'eth0', link: 'S1', ip: { edit: true }, mask: { value: '/24' } }] });
    expect(net(t, { 'B.eth0.ip': '`**hola**` y un texto larguísimo' }).problems[0].text).toBe("`'**hola**' y un texto l…` no es una IPv4: son cuatro números de 0 a 255 separados por puntos.");
  });
});
