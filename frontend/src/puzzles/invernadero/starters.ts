// Los iniciadores para programar el bot en cualquier lenguaje, con el puente de Node (bridge.ts): cada uno trae la
// biblioteca del bot para su lenguaje (las mismas funciones que en el navegador, sobre la entrada y la salida
// estándar) y un ejemplo que resuelve la primera fila. Las pruebas (bridge.test.ts) compilan y corren cada uno con su
// compilador de verdad.
//
// El protocolo es tan simple que cualquier otro lenguaje sirve igual: escribir una orden por línea, vaciar la salida
// (flush) y leer una línea de respuesta.

import { PYTHON_BASE, PYTHON_STDIO } from '../codigo/python';
import { PYTHON_LIB } from './python';

export type StarterId = 'python' | 'javascript' | 'typescript' | 'rust' | 'go' | 'c' | 'bash' | 'ruby';

export interface Starter {
  id: StarterId;
  name: string;
  file: string;
  /** Cómo se prepara, si hace falta compilar, y cómo se corre con el puente (`<puzzle>` va en su lugar). */
  build?: string;
  run: string;
  code: string;
}

const PYTHON = `# El bot del Invernadero, en Python. Córrelo con el puente:
#   node invernadero.mjs <puzzle> -- python3 bot.py
# Lo que imprimas con print(..., file=sys.stderr) aparece en tu terminal; la salida estándar es para hablar con el bot.
${PYTHON_BASE}${PYTHON_LIB}${PYTHON_STDIO}

# ── Tu programa ──────────────────────────────────────────────────────────────
while need("lettuce") > 0:
    if not move("east"):
        break
    harvest()
`;

const JAVASCRIPT = `// El bot del Invernadero, en JavaScript (Node 18 o más nuevo). Córrelo con el puente:
//   node invernadero.mjs <puzzle> -- node bot.mjs
// console.error escribe en tu terminal; la salida estándar es para hablar con el bot.
import { readSync, writeSync } from 'node:fs';

const byte = Buffer.alloc(1);
function readLine() {
  let line = '';
  for (;;) {
    let n;
    try {
      n = readSync(0, byte, 0, 1, null);
    } catch (e) {
      if (e.code === 'EAGAIN') continue;
      throw e;
    }
    if (n === 0) return null;
    const ch = byte.toString('latin1');
    if (ch === '\\n') return line.trim();
    line += ch;
  }
}
function ask(line) {
  writeSync(1, line + '\\n');
  const reply = readLine();
  if (reply === null || reply === 'end') process.exit(0); // la corrida terminó
  return reply;
}
const cellOf = (reply) => {
  const [floor, crop, state, water, left] = reply.split(' ');
  return { floor, crop: crop === 'none' ? null : crop, state, water: Number(water), left: Number(left) };
};

const move = (dir) => ask('move ' + dir) === 'ok';
const harvest = () => ask('harvest').replace(/^ok /, '');
const plant = (crop) => ask('plant ' + crop) === 'ok';
const water = () => ask('water') === 'ok';
const refill = () => ask('refill') === 'ok';
const wait = () => void ask('wait');
const look = () => cellOf(ask('look'));
const cell = (x, y) => { const r = ask(\`cell \${x} \${y}\`); return r === 'err range' ? null : cellOf(r); };
const pos = () => { const [x, y] = ask('pos').split(' ').map(Number); return { x, y }; };
const size = () => { const [width, height] = ask('size').split(' ').map(Number); return { width, height }; };
const battery = () => Number(ask('battery'));
const tank = () => Number(ask('tank'));
const count = (crop) => Number(ask('count ' + crop));
const need = (crop) => Number(ask('need ' + crop));

// ── Tu programa ──────────────────────────────────────────────────────────────
while (need('lettuce') > 0) {
  if (!move('east')) break;
  harvest();
}
`;

const TYPESCRIPT = `// El bot del Invernadero, en TypeScript (Node 22.18 o más nuevo corre .ts directo). Córrelo con el puente:
//   node invernadero.mjs <puzzle> -- node bot.ts
// console.error escribe en tu terminal; la salida estándar es para hablar con el bot.
import { readSync, writeSync } from 'node:fs';

type Dir = 'north' | 'south' | 'east' | 'west';
type Crop = 'lettuce' | 'tomato' | 'mushroom';
interface Cell {
  floor: 'tray' | 'dark' | 'pillar';
  crop: Crop | null;
  state: 'none' | 'growing' | 'ripe' | 'pest';
  water: number;
  left: number;
}

const byte = Buffer.alloc(1);
function readLine(): string | null {
  let line = '';
  for (;;) {
    let n: number;
    try {
      n = readSync(0, byte, 0, 1, null);
    } catch (e) {
      if ((e as { code?: string }).code === 'EAGAIN') continue;
      throw e;
    }
    if (n === 0) return null;
    const ch = byte.toString('latin1');
    if (ch === '\\n') return line.trim();
    line += ch;
  }
}
function ask(line: string): string {
  writeSync(1, line + '\\n');
  const reply = readLine();
  if (reply === null || reply === 'end') process.exit(0); // la corrida terminó
  return reply;
}
function cellOf(reply: string): Cell {
  const [floor, crop, state, water, left] = reply.split(' ');
  return { floor: floor as Cell['floor'], crop: crop === 'none' ? null : (crop as Crop), state: state as Cell['state'], water: Number(water), left: Number(left) };
}

const move = (dir: Dir): boolean => ask('move ' + dir) === 'ok';
const harvest = (): string => ask('harvest').replace(/^ok /, '');
const plant = (crop: Crop): boolean => ask('plant ' + crop) === 'ok';
const water = (): boolean => ask('water') === 'ok';
const refill = (): boolean => ask('refill') === 'ok';
const wait = (): void => void ask('wait');
const look = (): Cell => cellOf(ask('look'));
const cell = (x: number, y: number): Cell | null => { const r = ask(\`cell \${x} \${y}\`); return r === 'err range' ? null : cellOf(r); };
const pos = (): { x: number; y: number } => { const [x, y] = ask('pos').split(' ').map(Number); return { x, y }; };
const size = (): { width: number; height: number } => { const [width, height] = ask('size').split(' ').map(Number); return { width, height }; };
const battery = (): number => Number(ask('battery'));
const tank = (): number => Number(ask('tank'));
const count = (crop: Crop): number => Number(ask('count ' + crop));
const need = (crop: Crop): number => Number(ask('need ' + crop));

// ── Tu programa ──────────────────────────────────────────────────────────────
while (need('lettuce') > 0) {
  if (!move('east')) break;
  harvest();
}
`;

const RUST = `// El bot del Invernadero, en Rust. Compílalo y córrelo con el puente:
//   rustc -O bot.rs
//   node invernadero.mjs <puzzle> -- ./bot
// eprintln! escribe en tu terminal; la salida estándar es para hablar con el bot.
// \`move\` es palabra reservada en Rust: aquí la orden de moverse se llama \`go\`.
#![allow(dead_code)]
use std::io::{self, BufRead, Write};

fn ask(line: &str) -> String {
    let mut out = io::stdout().lock();
    writeln!(out, "{line}").expect("no pude escribirle al bot");
    out.flush().expect("no pude escribirle al bot");
    let mut reply = String::new();
    if io::stdin().lock().read_line(&mut reply).unwrap_or(0) == 0 {
        std::process::exit(0);
    }
    let reply = reply.trim().to_string();
    if reply == "end" {
        std::process::exit(0); // la corrida terminó
    }
    reply
}

#[derive(Debug)]
struct Cell {
    floor: String,
    crop: Option<String>,
    state: String,
    water: u32,
    left: u32,
}

fn cell_of(reply: &str) -> Cell {
    let p: Vec<&str> = reply.split(' ').collect();
    Cell {
        floor: p[0].to_string(),
        crop: if p[1] == "none" { None } else { Some(p[1].to_string()) },
        state: p[2].to_string(),
        water: p[3].parse().unwrap_or(0),
        left: p[4].parse().unwrap_or(0),
    }
}

fn numbers(reply: &str) -> (i32, i32) {
    let mut it = reply.split(' ').map(|n| n.parse().unwrap_or(0));
    (it.next().unwrap_or(0), it.next().unwrap_or(0))
}

fn go(dir: &str) -> bool { ask(&format!("move {dir}")) == "ok" }
fn harvest() -> String { ask("harvest").trim_start_matches("ok ").to_string() }
fn plant(crop: &str) -> bool { ask(&format!("plant {crop}")) == "ok" }
fn water() -> bool { ask("water") == "ok" }
fn refill() -> bool { ask("refill") == "ok" }
fn wait() { ask("wait"); }
fn look() -> Cell { cell_of(&ask("look")) }
fn cell(x: i32, y: i32) -> Option<Cell> {
    let reply = ask(&format!("cell {x} {y}"));
    if reply == "err range" { None } else { Some(cell_of(&reply)) }
}
fn pos() -> (i32, i32) { numbers(&ask("pos")) }
fn size() -> (i32, i32) { numbers(&ask("size")) }
fn battery() -> i32 { ask("battery").parse().unwrap_or(0) }
fn tank() -> i32 { ask("tank").parse().unwrap_or(0) }
fn count(crop: &str) -> i32 { ask(&format!("count {crop}")).parse().unwrap_or(0) }
fn need(crop: &str) -> i32 { ask(&format!("need {crop}")).parse().unwrap_or(0) }

// ── Tu programa ──────────────────────────────────────────────────────────────
fn main() {
    while need("lettuce") > 0 {
        if !go("east") {
            break;
        }
        harvest();
    }
}
`;

const GO = `// El bot del Invernadero, en Go. Córrelo con el puente:
//   node invernadero.mjs <puzzle> -- go run bot.go
// fmt.Fprintln(os.Stderr, ...) escribe en tu terminal; la salida estándar es para hablar con el bot.
package main

import (
	"bufio"
	"fmt"
	"os"
	"strconv"
	"strings"
)

var in = bufio.NewReader(os.Stdin)

func ask(line string) string {
	fmt.Println(line) // os.Stdout no guarda nada: la orden sale al tiro
	reply, err := in.ReadString('\\n')
	if err != nil && reply == "" {
		os.Exit(0)
	}
	reply = strings.TrimSpace(reply)
	if reply == "end" {
		os.Exit(0) // la corrida terminó
	}
	return reply
}

type Cell struct {
	Floor, Crop, State string // Crop es "" si no hay planta
	Water, Left        int
}

func cellOf(reply string) Cell {
	p := strings.Split(reply, " ")
	c := Cell{Floor: p[0], Crop: p[1], State: p[2]}
	if c.Crop == "none" {
		c.Crop = ""
	}
	c.Water, _ = strconv.Atoi(p[3])
	c.Left, _ = strconv.Atoi(p[4])
	return c
}

func number(reply string) int { n, _ := strconv.Atoi(reply); return n }

func numbers(reply string) (int, int) {
	p := strings.Split(reply, " ")
	return number(p[0]), number(p[1])
}

func move(dir string) bool     { return ask("move "+dir) == "ok" }
func harvest() string          { return strings.TrimPrefix(ask("harvest"), "ok ") }
func plant(crop string) bool   { return ask("plant "+crop) == "ok" }
func water() bool              { return ask("water") == "ok" }
func refill() bool             { return ask("refill") == "ok" }
func wait()                    { ask("wait") }
func look() Cell               { return cellOf(ask("look")) }
func pos() (int, int)          { return numbers(ask("pos")) }
func size() (int, int)         { return numbers(ask("size")) }
func battery() int             { return number(ask("battery")) }
func tank() int                { return number(ask("tank")) }
func count(crop string) int    { return number(ask("count " + crop)) }
func need(crop string) int     { return number(ask("need " + crop)) }

// cell devuelve false si la casilla está fuera de la bahía.
func cell(x, y int) (Cell, bool) {
	reply := ask(fmt.Sprintf("cell %d %d", x, y))
	if reply == "err range" {
		return Cell{}, false
	}
	return cellOf(reply), true
}

// ── Tu programa ──────────────────────────────────────────────────────────────
func main() {
	for need("lettuce") > 0 {
		if !move("east") {
			break
		}
		harvest()
	}
}
`;

const C = `/* El bot del Invernadero, en C. Compílalo y córrelo con el puente:
 *   cc -O2 -o bot bot.c
 *   node invernadero.mjs <puzzle> -- ./bot
 * fprintf(stderr, ...) escribe en tu terminal; la salida estándar es para hablar con el bot.
 * \`wait\` ya existe en POSIX: aquí la orden de esperar se llama \`wait_tick\`. */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static char reply[128];

static const char *ask(const char *line) {
    printf("%s\\n", line);
    fflush(stdout); /* sin esto, la orden se queda guardada y el bot nunca la ve */
    if (!fgets(reply, sizeof reply, stdin)) exit(0);
    reply[strcspn(reply, "\\r\\n")] = '\\0';
    if (strcmp(reply, "end") == 0) exit(0); /* la corrida terminó */
    return reply;
}

static const char *askf(const char *format, const char *arg) {
    char line[64];
    snprintf(line, sizeof line, format, arg);
    return ask(line);
}

typedef struct {
    char floor[8], crop[10], state[8]; /* crop es "none" si no hay planta */
    int water, left;
} Cell;

static Cell cell_of(const char *r) {
    Cell c = {0};
    sscanf(r, "%7s %9s %7s %d %d", c.floor, c.crop, c.state, &c.water, &c.left);
    return c;
}

int move(const char *dir) { return strcmp(askf("move %s", dir), "ok") == 0; }
const char *harvest(void) { const char *r = ask("harvest"); return strncmp(r, "ok ", 3) == 0 ? r + 3 : r; }
int plant(const char *crop) { return strcmp(askf("plant %s", crop), "ok") == 0; }
int water(void) { return strcmp(ask("water"), "ok") == 0; }
int refill(void) { return strcmp(ask("refill"), "ok") == 0; }
void wait_tick(void) { ask("wait"); }
Cell look(void) { return cell_of(ask("look")); }
/* Devuelve 0 si la casilla está fuera de la bahía. */
int cell(int x, int y, Cell *out) {
    char line[32];
    snprintf(line, sizeof line, "cell %d %d", x, y);
    const char *r = ask(line);
    if (strcmp(r, "err range") == 0) return 0;
    *out = cell_of(r);
    return 1;
}
void pos(int *x, int *y) { sscanf(ask("pos"), "%d %d", x, y); }
void size(int *width, int *height) { sscanf(ask("size"), "%d %d", width, height); }
int battery(void) { return atoi(ask("battery")); }
int tank(void) { return atoi(ask("tank")); }
int count(const char *crop) { return atoi(askf("count %s", crop)); }
int need(const char *crop) { return atoi(askf("need %s", crop)); }

/* ── Tu programa ─────────────────────────────────────────────────────────── */
int main(void) {
    while (need("lettuce") > 0) {
        if (!move("east")) break;
        harvest();
    }
    return 0;
}
`;

const BASH = `#!/usr/bin/env bash
# El bot del Invernadero, en Bash. Córrelo con el puente:
#   node invernadero.mjs <puzzle> -- bash bot.sh
# echo "..." >&2 escribe en tu terminal; la salida estándar es para hablar con el bot.
# Cada función deja la respuesta en $REPLY; move, plant, water y refill además dicen si se pudo (su código de salida).

ask() {
  printf '%s\\n' "$*"
  IFS= read -r REPLY || exit 0
  REPLY=\${REPLY%$'\\r'}
  [[ $REPLY == end ]] && exit 0 # la corrida terminó
  return 0
}

move() { ask move "$1"; [[ $REPLY == ok ]]; }
harvest() { ask harvest; REPLY=\${REPLY#ok }; }
plant() { ask plant "$1"; [[ $REPLY == ok ]]; }
water() { ask water; [[ $REPLY == ok ]]; }
refill() { ask refill; [[ $REPLY == ok ]]; }
wait() { ask wait; }
# look y cell dejan además FLOOR, CROP, STATE, WATER y LEFT.
look() { ask look; read -r FLOOR CROP STATE WATER LEFT <<< "$REPLY"; }
cell() { ask cell "$1" "$2"; [[ $REPLY != "err range" ]] && read -r FLOOR CROP STATE WATER LEFT <<< "$REPLY"; }
pos() { ask pos; read -r X Y <<< "$REPLY"; }
size() { ask size; read -r WIDTH HEIGHT <<< "$REPLY"; }
battery() { ask battery; }
tank() { ask tank; }
count() { ask count "$1"; }
need() { ask need "$1"; }

# ── Tu programa ──────────────────────────────────────────────────────────────
while need lettuce; (( REPLY > 0 )); do
  move east || break
  harvest
done
`;

const RUBY = `# El bot del Invernadero, en Ruby. Córrelo con el puente:
#   node invernadero.mjs <puzzle> -- ruby bot.rb
# warn "..." escribe en tu terminal; la salida estándar es para hablar con el bot.
$stdout.sync = true

def ask(line)
  puts line
  reply = $stdin.gets
  exit 0 if reply.nil?
  reply = reply.strip
  exit 0 if reply == 'end' # la corrida terminó
  reply
end

Cell = Struct.new(:floor, :crop, :state, :water, :left)

def cell_of(reply)
  floor, crop, state, water, left = reply.split(' ')
  Cell.new(floor, crop == 'none' ? nil : crop, state, water.to_i, left.to_i)
end

def move(dir) = ask("move #{dir}") == 'ok'
def harvest = ask('harvest').delete_prefix('ok ')
def plant(crop) = ask("plant #{crop}") == 'ok'
def water = ask('water') == 'ok'
def refill = ask('refill') == 'ok'
def wait = ask('wait')
def look = cell_of(ask('look'))
def cell(x, y)
  reply = ask("cell #{x} #{y}")
  reply == 'err range' ? nil : cell_of(reply)
end
def pos = ask('pos').split(' ').map(&:to_i)
def size = ask('size').split(' ').map(&:to_i)
def battery = ask('battery').to_i
def tank = ask('tank').to_i
def count(crop) = ask("count #{crop}").to_i
def need(crop) = ask("need #{crop}").to_i

# ── Tu programa ──────────────────────────────────────────────────────────────
while need('lettuce') > 0
  break unless move('east')
  harvest
end
`;

export const STARTERS: readonly Starter[] = [
  { id: 'python', name: 'Python', file: 'bot.py', run: 'python3 bot.py', code: PYTHON },
  { id: 'javascript', name: 'JavaScript (Node)', file: 'bot.mjs', run: 'node bot.mjs', code: JAVASCRIPT },
  { id: 'typescript', name: 'TypeScript (Node)', file: 'bot.ts', run: 'node bot.ts', code: TYPESCRIPT },
  { id: 'rust', name: 'Rust', file: 'bot.rs', build: 'rustc -O bot.rs', run: './bot', code: RUST },
  { id: 'go', name: 'Go', file: 'bot.go', run: 'go run bot.go', code: GO },
  { id: 'c', name: 'C', file: 'bot.c', build: 'cc -O2 -o bot bot.c', run: './bot', code: C },
  { id: 'bash', name: 'Bash', file: 'bot.sh', run: 'bash bot.sh', code: BASH },
  { id: 'ruby', name: 'Ruby', file: 'bot.rb', run: 'ruby bot.rb', code: RUBY },
];

/** El nombre del archivo del puente que se descarga desde el puzzle. */
export const BRIDGE_FILE = 'invernadero.mjs';
