// El motor de Subredes: lee direcciones IPv4, máscaras y redes como la biblioteca `ipaddress` de Python (la prueba lo
// compara con casos que sacó Python, en ipv4.casos.json), arma la red de un puzzle con lo que escribió el jugador y
// sigue un paquete de equipo en equipo: entrega directa si el destino está en una red de la interfaz, y si no, la ruta
// de prefijo más largo hacia un siguiente salto que tiene que estar en una de sus redes. Un PC no reenvía.
// Es un modelo: sin ARP de verdad, cortafuegos, rp_filter, NAT ni IPv6. Lo que escribe el jugador nunca se ejecuta:
// se lee con expresiones ancladas y se compara como números.

/** 2^32: las direcciones son enteros de 0 a 2^32 − 1. Sin operadores de bits, que en JavaScript trabajan con signo. */
const SPACE = 2 ** 32;

/** Una IPv4 escrita con cuatro números de 0 a 255, sin ceros a la izquierda ni espacios, como `ipaddress.IPv4Address`. */
export function parseIPv4(text: string): number | null {
  const parts = text.split('.');
  if (parts.length !== 4) return null;
  let n = 0;
  for (const p of parts) {
    if (!/^[0-9]{1,3}$/.test(p)) return null;
    // Python rechaza `01` desde la 3.9.5: podría leerse como octal.
    if (p.length > 1 && p[0] === '0') return null;
    const v = Number(p);
    if (v > 255) return null;
    n = n * 256 + v;
  }
  return n;
}

export function formatIPv4(n: number): string {
  return [SPACE / 2 ** 8, SPACE / 2 ** 16, SPACE / 2 ** 24, 1].map((d) => Math.floor(n / d) % 256).join('.');
}

/** La máscara de un prefijo, como número: `/26` → 255.255.255.192. */
export const maskOf = (prefix: number): number => SPACE - 2 ** (32 - prefix);

export const networkOf = (ip: number, prefix: number): number => ip - (ip % 2 ** (32 - prefix));

export const broadcastOf = (ip: number, prefix: number): number => networkOf(ip, prefix) + 2 ** (32 - prefix) - 1;

/** Si `ip` cae en la red `net/prefix`. */
export const inNetwork = (ip: number, net: number, prefix: number): boolean => networkOf(ip, prefix) === net;

/**
 * Un prefijo escrito como número (`26`, también `026`, como Python) o como máscara en puntos (`255.255.255.192`). No
 * acepta la máscara invertida (`0.0.0.63`), que Python sí lee: en una interfaz nadie la escribe así.
 */
export function parsePrefix(text: string): number | null {
  if (/^[0-9]+$/.test(text)) {
    const n = Number(text);
    return n <= 32 ? n : null;
  }
  const v = parseIPv4(text);
  if (v === null) return null;
  for (let p = 0; p <= 32; p++) if (maskOf(p) === v) return p;
  return null;
}

export type NetworkRead = { ok: true; net: number; prefix: number } | { ok: false; hostBits?: { net: number; prefix: number } };

/**
 * Una red como la lee `ipaddress.IPv4Network` (estricta): `10.0.2.0/24`, `10.0.2.0/255.255.255.0` o `10.0.2.0` (un
 * `/32`). Si la dirección tiene bits de equipo (`10.0.2.5/24`) no es una red, y se dice cuál sería.
 */
export function parseNetwork(text: string): NetworkRead {
  const parts = text.split('/');
  if (parts.length > 2) return { ok: false };
  const ip = parseIPv4(parts[0]);
  const prefix = parts.length === 2 ? parsePrefix(parts[1]) : 32;
  if (ip === null || prefix === null) return { ok: false };
  const net = networkOf(ip, prefix);
  if (net !== ip) return { ok: false, hostBits: { net, prefix } };
  return { ok: true, net, prefix };
}

export const cidr = (net: number, prefix: number): string => `${formatIPv4(net)}/${prefix}`;

/** La ruta que gana para `dest`: la de prefijo más largo; si empatan, la primera de la lista. */
export function longestMatch<R extends { net: number; prefix: number }>(routes: readonly R[], dest: number): R | null {
  let best: R | null = null;
  for (const r of routes) if (inNetwork(dest, r.net, r.prefix) && (best === null || r.prefix > best.prefix)) best = r;
  return best;
}

// ——— La red de un puzzle ———

/** Un campo: fijo (con su valor) o para que lo llene el jugador (`edit`). */
export interface Slot {
  value?: string;
  edit?: true;
}

export interface NetIface {
  /** `eth0`, `eth1`… */
  name: string;
  /** El switch o el cable al que está conectada (un id de `links`). */
  link: string;
  ip: Slot;
  mask: Slot;
}

export interface NetRoute {
  /** La red de destino; `0.0.0.0/0` (o `default`) es la ruta por defecto, la puerta de enlace de un PC. */
  dest: Slot;
  via: Slot;
}

/** Un PC (no reenvía), un router o internet: el router del proveedor, que reenvía como un router más. */
export type DeviceKind = 'pc' | 'router' | 'internet';

export interface NetDevice {
  id: string;
  kind: DeviceKind;
  ifaces: NetIface[];
  routes?: NetRoute[];
}

export interface NetLink {
  id: string;
  /** Como se nombra en una frase: «el switch S1», «el cable R1–R2». */
  name: string;
}

export interface Topology {
  links: NetLink[];
  devices: NetDevice[];
}

/** Lo que escribió el jugador, por campo (ver `ipKey` y compañía). */
export type Values = Readonly<Record<string, string>>;

export const ipKey = (dev: string, iface: string) => `${dev}.${iface}.ip`;
export const maskKey = (dev: string, iface: string) => `${dev}.${iface}.mask`;
export const destKey = (dev: string, k: number) => `${dev}.route${k}.dest`;
export const viaKey = (dev: string, k: number) => `${dev}.route${k}.via`;

/** Cada campo del jugador, en el orden de la pantalla: su clave y cómo lo oye un lector de pantalla. */
export function editableFields(topo: Topology): { key: string; label: string }[] {
  const out: { key: string; label: string }[] = [];
  for (const d of topo.devices) {
    for (const i of d.ifaces) {
      if (i.ip.edit) out.push({ key: ipKey(d.id, i.name), label: `IP en ${i.name} de ${d.id}` });
      if (i.mask.edit) out.push({ key: maskKey(d.id, i.name), label: `Máscara en ${i.name} de ${d.id}` });
    }
    (d.routes ?? []).forEach((r, k) => {
      if (isGateway(d, r)) {
        if (r.via.edit) out.push({ key: viaKey(d.id, k), label: `Puerta de enlace de ${d.id}` });
        return;
      }
      if (r.dest.edit) out.push({ key: destKey(d.id, k), label: `Destino de la ruta ${k + 1} de ${d.id}` });
      if (r.via.edit) out.push({ key: viaKey(d.id, k), label: `Siguiente salto de la ruta ${k + 1} de ${d.id}` });
    });
  }
  return out;
}

/** La ruta por defecto fija de un PC se muestra como «puerta de enlace». */
export const isGateway = (d: NetDevice, r: NetRoute): boolean => d.kind === 'pc' && !r.dest.edit && readDest(r.dest.value ?? '').ok === true && readDest(r.dest.value ?? '').prefix === 0;

/** Lo más largo que se lee de un campo (la pantalla no deja escribir más): lo demás no es una dirección. */
export const MAX_FIELD = 40;

/** Lo escrito, sin espacios en los bordes. La máscara acepta la barra delante: `/26`. */
const clean = (s: string) => s.trim();
const fits = (s: string) => clean(s).length <= MAX_FIELD;
export const readMask = (s: string): number | null => (fits(s) ? parsePrefix(clean(s).replace(/^\//, '')) : null);
export const readIp = (s: string): number | null => (fits(s) ? parseIPv4(clean(s)) : null);
export function readDest(s: string): NetworkRead & { prefix?: number } {
  if (!fits(s)) return { ok: false };
  const t = clean(s);
  if (t.toLowerCase() === 'default') return { ok: true, net: 0, prefix: 0 };
  return parseNetwork(t);
}

export interface Iface {
  dev: string;
  name: string;
  link: string;
  ip: number;
  prefix: number;
  net: number;
}

export interface Route {
  dev: string;
  net: number;
  prefix: number;
  via: number;
}

export interface Problem {
  /** El campo del jugador que lo causa, si hay uno. */
  key?: string;
  text: string;
}

export interface Net {
  topo: Topology;
  ifaces: Iface[];
  routes: Route[];
  /** Lo que no se puede usar: un campo vacío o que no se lee, una dirección reservada o repetida, una red mal escrita. */
  problems: Problem[];
}

/** Para repetir lo que escribió el jugador dentro de un mensaje sin romper el `código`: corto y sin comillas invertidas. */
export const echo = (s: string): string => {
  const t = clean(s.slice(0, 200)).replace(/`/g, "'");
  return t.length > 24 ? `${t.slice(0, 23)}…` : t;
};

export const IP_HELP = 'son cuatro números de 0 a 255 separados por puntos';
export const MASK_HELP = 'escríbela como `/20`, `20` o `255.255.240.0`';
export const DEST_HELP = 'escribe la dirección de red con su prefijo, como `172.16.0.0/12`, o `default`';

/** Lo que se lee de cada campo, con su problema si lo tiene. Los campos vacíos no se usan, y si son del jugador faltan. */
export function buildNet(topo: Topology, values: Values): Net {
  const problems: Problem[] = [];
  const get = (slot: Slot, key: string) => (slot.edit ? (values[key] ?? '') : (slot.value ?? ''));
  const labels = new Map(editableFields(topo).map((f) => [f.key, f.label]));
  const ifaces: Iface[] = [];
  const routes: Route[] = [];

  for (const d of topo.devices) {
    for (const i of d.ifaces) {
      const kIp = ipKey(d.id, i.name);
      const kMask = maskKey(d.id, i.name);
      const rawIp = get(i.ip, kIp);
      const rawMask = get(i.mask, kMask);
      const ip = readIp(rawIp);
      const prefix = readMask(rawMask);
      if (i.ip.edit && clean(rawIp) === '') problems.push({ key: kIp, text: `Falta llenar «${labels.get(kIp)}».` });
      else if (ip === null && clean(rawIp) !== '') problems.push({ key: kIp, text: `\`${echo(rawIp)}\` no es una IPv4: ${IP_HELP}.` });
      if (i.mask.edit && clean(rawMask) === '') problems.push({ key: kMask, text: `Falta llenar «${labels.get(kMask)}».` });
      else if (prefix === null && clean(rawMask) !== '') problems.push({ key: kMask, text: `\`${echo(rawMask)}\` no es una máscara: ${MASK_HELP}.` });
      if (ip === null || prefix === null) continue;
      const blame = i.ip.edit ? kIp : i.mask.edit ? kMask : undefined;
      if (prefix < 1 || prefix > 30) {
        problems.push({ key: i.mask.edit ? kMask : blame, text: `En este puzzle, la máscara de una interfaz va de \`/1\` a \`/30\`; la de ${d.id} en ${i.name} es \`/${prefix}\`.` });
        continue;
      }
      const net = networkOf(ip, prefix);
      if (ip === net) {
        problems.push({ key: blame, text: `\`${formatIPv4(ip)}\` es la dirección de red de \`${cidr(net, prefix)}\`: no se le da a un equipo.` });
        continue;
      }
      if (ip === broadcastOf(ip, prefix)) {
        problems.push({ key: blame, text: `\`${formatIPv4(ip)}\` es el broadcast de \`${cidr(net, prefix)}\`: no se le da a un equipo.` });
        continue;
      }
      ifaces.push({ dev: d.id, name: i.name, link: i.link, ip, prefix, net });
    }
  }

  // Una dirección repetida no se usa en ninguna de sus interfaces: nadie sabría a cuál llega el paquete.
  const owners = new Map<number, Iface[]>();
  for (const i of ifaces) owners.set(i.ip, [...(owners.get(i.ip) ?? []), i]);
  for (const [ip, list] of owners) {
    if (list.length < 2) continue;
    const key = list.map((i) => ipKey(i.dev, i.name)).find((k) => labels.has(k));
    problems.push({ key, text: `\`${formatIPv4(ip)}\` está repetida: la tienen ${list.map((i) => `${i.dev} (${i.name})`).join(' y ')}.` });
  }
  const unique = ifaces.filter((i) => owners.get(i.ip)!.length === 1);

  for (const d of topo.devices) {
    (d.routes ?? []).forEach((r, k) => {
      const kDest = destKey(d.id, k);
      const kVia = viaKey(d.id, k);
      const rawDest = get(r.dest, kDest);
      const rawVia = get(r.via, kVia);
      const dest = readDest(rawDest);
      const via = readIp(rawVia);
      const bare = dest.ok && !clean(rawDest).includes('/') && clean(rawDest).toLowerCase() !== 'default';
      if (r.dest.edit && clean(rawDest) === '') problems.push({ key: kDest, text: `Falta llenar «${labels.get(kDest)}».` });
      else if (!dest.ok && dest.hostBits)
        problems.push({ key: kDest, text: `\`${echo(rawDest)}\` no es el comienzo de su red: la red es \`${cidr(dest.hostBits.net, dest.hostBits.prefix)}\`.` });
      else if (!dest.ok) problems.push({ key: kDest, text: `\`${echo(rawDest)}\` no es una red: ${DEST_HELP}.` });
      else if (bare) {
        // Sin prefijo se leería como /32, una sola dirección: casi siempre falta la barra.
        const zero = dest.net === 0;
        problems.push({
          key: kDest,
          text: zero
            ? `\`${echo(rawDest)}\` no lleva prefijo: para la ruta por defecto, escribe \`0.0.0.0/0\` o \`default\`.`
            : `\`${echo(rawDest)}\` no lleva prefijo: se leería como \`/32\`, una sola dirección. Escribe la red con su barra.`,
        });
      }
      if (r.via.edit && clean(rawVia) === '') problems.push({ key: kVia, text: `Falta llenar «${labels.get(kVia)}».` });
      else if (via === null) problems.push({ key: kVia, text: `\`${echo(rawVia)}\` no es una IPv4: ${IP_HELP}.` });
      if (dest.ok && !bare && via !== null) routes.push({ dev: d.id, net: dest.net, prefix: dest.prefix, via });
    });
  }
  return { topo, ifaces: unique, routes, problems };
}

// ——— Un paquete de equipo en equipo ———

export type Trip = { ok: true; path: string[]; src: number } | { ok: false; path: string[]; why: string };

/** Los saltos que aguanta un paquete antes de darse por perdido, como un TTL corto. */
const MAX_HOPS = 16;

const kindOf = (net: Net, dev: string) => net.topo.devices.find((d) => d.id === dev)!.kind;
const linkName = (net: Net, link: string) => net.topo.links.find((l) => l.id === link)?.name ?? link;

/** «su red, `10.0.1.0/24`» o «sus redes, `10.0.1.0/24` y `10.0.0.0/30`». */
function netsOf(list: readonly Iface[]): string {
  const names = list.map((i) => `\`${cidr(i.net, i.prefix)}\``);
  if (names.length === 1) return `su red, ${names[0]}`;
  return `sus redes, ${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`;
}

/** Sigue un paquete de `from` hacia la dirección `to`. */
export function send(net: Net, from: string, to: number): Trip {
  const path = [from];
  let cur = from;
  let src: number | null = null;
  for (let hop = 0; hop <= MAX_HOPS; hop++) {
    const mine = net.ifaces.filter((i) => i.dev === cur);
    if (mine.some((i) => i.ip === to)) return { ok: true, path, src: src ?? to };
    if (cur !== from && kindOf(net, cur) === 'pc') {
      return { ok: false, path, why: `${cur} recibe el paquete, pero no es un router: no se lo pasa a nadie.` };
    }
    if (mine.length === 0) return { ok: false, path, why: `${cur} no tiene una dirección que sirva.` };
    // Las redes de sus interfaces son rutas más; con el mismo prefijo, la de la interfaz va primero.
    const table = [
      ...mine.map((i) => ({ net: i.net, prefix: i.prefix, iface: i, via: null as number | null })),
      ...net.routes.filter((r) => r.dev === cur).map((r) => ({ net: r.net, prefix: r.prefix, iface: null as Iface | null, via: r.via })),
    ];
    const route = longestMatch(table, to);
    if (!route) {
      const gw = kindOf(net, cur) === 'pc' ? ' y no tiene puerta de enlace' : ' y ninguna de sus rutas la incluye';
      return { ok: false, path, why: `${cur} no tiene una ruta hacia \`${formatIPv4(to)}\`: no está en ${netsOf(mine)}${gw}.` };
    }
    let out: Iface;
    let next: number;
    if (route.iface) {
      out = route.iface;
      next = to;
    } else {
      const hopTo = route.via!;
      const on = longestMatch(mine, hopTo);
      const what = kindOf(net, cur) === 'pc' && route.prefix === 0 ? 'su puerta de enlace' : 'el siguiente salto de su ruta';
      if (!on) return { ok: false, path, why: `${cur} manda el paquete a \`${formatIPv4(hopTo)}\`, ${what}, pero esa dirección no está en ${netsOf(mine)}.` };
      out = on;
      next = hopTo;
    }
    if (next === out.ip) {
      const what = kindOf(net, cur) === 'pc' && route.prefix === 0 ? 'su puerta de enlace' : 'el siguiente salto de su ruta';
      return { ok: false, path, why: `${cur} manda el paquete a \`${formatIPv4(next)}\`, ${what}, pero esa es su propia dirección: tiene que ser la de otro equipo.` };
    }
    if (src === null) src = out.ip;
    const peer = net.ifaces.find((i) => i.link === out.link && i.ip === next && i.dev !== cur);
    if (!peer) {
      const looking = route.iface ? `busca a \`${formatIPv4(next)}\` en ${linkName(net, out.link)}` : `le pasa el paquete a \`${formatIPv4(next)}\`, por ${linkName(net, out.link)}`;
      return { ok: false, path, why: `${cur} ${looking}, pero ahí nadie tiene esa dirección.` };
    }
    cur = peer.dev;
    path.push(cur);
  }
  return { ok: false, path, why: `El paquete da vueltas (${path.slice(0, 5).join(' → ')} → …) hasta que se le acaba el TTL.` };
}

/** La primera dirección que sirve de un equipo: la de PCs e internet, que tienen una sola interfaz. */
export const addressOf = (net: Net, dev: string): number | null => net.ifaces.find((i) => i.dev === dev)?.ip ?? null;

export type Talk = { ok: true } | { ok: false; why: string };

/** Si `a` y `b` se hablan: el paquete de `a` llega a `b` y la respuesta de `b` vuelve a la dirección de la que salió. */
export function talk(net: Net, a: string, b: string): Talk {
  const to = addressOf(net, b);
  if (to === null) return { ok: false, why: `${b} no tiene una dirección que sirva.` };
  if (addressOf(net, a) === null) return { ok: false, why: `${a} no tiene una dirección que sirva.` };
  const there = send(net, a, to);
  if (!there.ok) return { ok: false, why: `De ${a} a ${b}: ${there.why}` };
  const back = send(net, b, there.src);
  if (!back.ok) return { ok: false, why: `La ida llega, pero la respuesta no vuelve: ${back.why}` };
  return { ok: true };
}

/** Si algo de `a` le llega a `b` (aunque la respuesta no vuelva). */
export function reaches(net: Net, a: string, b: string): Trip | null {
  const to = addressOf(net, b);
  if (to === null || addressOf(net, a) === null) return null;
  return send(net, a, to);
}
