// Los iniciadores para armar la fábrica en cualquier lenguaje, con el puente de Node (bridge.ts): cada uno trae la
// biblioteca de la Fábrica para su lenguaje (las mismas funciones que en el navegador, sobre la entrada y la salida
// estándar) y un ejemplo que resuelve la primera cinta. Las pruebas (bridge.test.ts) compilan y corren cada uno con
// su compilador de verdad.
//
// Cualquier otro lenguaje sirve igual: escribir una orden por línea, vaciar la salida (flush) y leer una línea de
// respuesta.

import { PYTHON_BASE, PYTHON_STDIO } from '../codigo/python';
import type { Starter } from '../invernadero/starters';
import { PYTHON_LIB } from './python';

const PYTHON = `# La Fábrica, en Python. Córrelo con el puente:
#   node fabrica.mjs <puzzle> -- python3 fabrica.py
# Lo que imprimas con print(..., file=sys.stderr) aparece en tu terminal; la salida estándar es para hablar con la fábrica.
${PYTHON_BASE}${PYTHON_LIB}${PYTHON_STDIO}

# ── Tu programa ──────────────────────────────────────────────────────────────
width, height = size()
for x in range(1, width - 1):
    place("belt", x, 0, "east")
`;

const JS_IO = `import { readSync, writeSync } from 'node:fs';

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
  if (reply === null || reply === 'end') process.exit(0);
  return reply;
}`;

const JAVASCRIPT = `// La Fábrica, en JavaScript (Node 18 o más nuevo). Córrelo con el puente:
//   node fabrica.mjs <puzzle> -- node mi-fabrica.mjs
// Guárdalo con otro nombre que el puente (fabrica.mjs es el puente).
// console.error escribe en tu terminal; la salida estándar es para hablar con la fábrica.
${JS_IO}
function tileOf(reply) {
  const p = reply.split(' ');
  if (p[0] === 'source') return { kind: 'source', item: p[1], dir: p[2], every: Number(p[3]), recipe: null };
  return { kind: p[0], dir: p[1] ?? null, recipe: p[2] ?? null, item: null, every: null };
}

const place = (kind, x, y, dir, recipe) => ask(\`place \${kind} \${x} \${y} \${dir}\${recipe ? ' ' + recipe : ''}\`) === 'ok';
const remove = (x, y) => ask(\`remove \${x} \${y}\`) === 'ok';
const tile = (x, y) => { const r = ask(\`tile \${x} \${y}\`); return r === 'err range' ? null : tileOf(r); };
const size = () => { const [width, height] = ask('size').split(' ').map(Number); return { width, height }; };
const cost = () => Number(ask('cost'));
const goal = () => { const [item, count, ticks] = ask('goal').split(' '); return { item, count: Number(count), ticks: Number(ticks) }; };

// ── Tu programa ──────────────────────────────────────────────────────────────
const { width } = size();
for (let x = 1; x < width - 1; x++) place('belt', x, 0, 'east');
`;

const TYPESCRIPT = `// La Fábrica, en TypeScript (Node 22.18 o más nuevo corre .ts directo). Córrelo con el puente:
//   node fabrica.mjs <puzzle> -- node mi-fabrica.ts
// console.error escribe en tu terminal; la salida estándar es para hablar con la fábrica.
import { readSync, writeSync } from 'node:fs';

type Dir = 'north' | 'south' | 'east' | 'west';
type Kind = 'belt' | 'smelter' | 'press' | 'mixer';
interface Tile {
  kind: string;
  dir: string | null;
  item: string | null;
  every: number | null;
  recipe: string | null;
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
  if (reply === null || reply === 'end') process.exit(0);
  return reply;
}
function tileOf(reply: string): Tile {
  const p = reply.split(' ');
  if (p[0] === 'source') return { kind: 'source', item: p[1], dir: p[2], every: Number(p[3]), recipe: null };
  return { kind: p[0], dir: p[1] ?? null, recipe: p[2] ?? null, item: null, every: null };
}

const place = (kind: Kind, x: number, y: number, dir: Dir, recipe?: 'alloy' | 'module'): boolean =>
  ask(\`place \${kind} \${x} \${y} \${dir}\${recipe ? ' ' + recipe : ''}\`) === 'ok';
const remove = (x: number, y: number): boolean => ask(\`remove \${x} \${y}\`) === 'ok';
const tile = (x: number, y: number): Tile | null => { const r = ask(\`tile \${x} \${y}\`); return r === 'err range' ? null : tileOf(r); };
const size = (): { width: number; height: number } => { const [width, height] = ask('size').split(' ').map(Number); return { width, height }; };
const cost = (): number => Number(ask('cost'));
const goal = (): { item: string; count: number; ticks: number } => { const [item, count, ticks] = ask('goal').split(' '); return { item, count: Number(count), ticks: Number(ticks) }; };

// ── Tu programa ──────────────────────────────────────────────────────────────
const { width } = size();
for (let x = 1; x < width - 1; x++) place('belt', x, 0, 'east');
`;

const RUST = `// La Fábrica, en Rust. Compílala y córrela con el puente:
//   rustc -O fabrica.rs
//   node fabrica.mjs <puzzle> -- ./fabrica
// eprintln! escribe en tu terminal; la salida estándar es para hablar con la fábrica.
#![allow(dead_code)]
use std::io::{self, BufRead, Write};

fn ask(line: &str) -> String {
    let mut out = io::stdout().lock();
    writeln!(out, "{line}").expect("no pude escribirle a la fábrica");
    out.flush().expect("no pude escribirle a la fábrica");
    let mut reply = String::new();
    if io::stdin().lock().read_line(&mut reply).unwrap_or(0) == 0 {
        std::process::exit(0);
    }
    let reply = reply.trim().to_string();
    if reply == "end" {
        std::process::exit(0);
    }
    reply
}

#[derive(Debug)]
struct Tile {
    kind: String,
    dir: Option<String>,
    item: Option<String>,
    every: Option<u32>,
    recipe: Option<String>,
}

fn tile_of(reply: &str) -> Tile {
    let p: Vec<&str> = reply.split(' ').collect();
    let at = |i: usize| p.get(i).map(|s| s.to_string());
    if p[0] == "source" {
        Tile { kind: p[0].to_string(), item: at(1), dir: at(2), every: p.get(3).and_then(|s| s.parse().ok()), recipe: None }
    } else {
        Tile { kind: p[0].to_string(), dir: at(1), recipe: at(2), item: None, every: None }
    }
}

fn numbers(reply: &str) -> (i32, i32) {
    let mut it = reply.split(' ').map(|n| n.parse().unwrap_or(0));
    (it.next().unwrap_or(0), it.next().unwrap_or(0))
}

/// recipe: Some("alloy") o Some("module") para una mezcladora; None para lo demás.
fn place(kind: &str, x: i32, y: i32, dir: &str, recipe: Option<&str>) -> bool {
    let extra = recipe.map(|r| format!(" {r}")).unwrap_or_default();
    ask(&format!("place {kind} {x} {y} {dir}{extra}")) == "ok"
}
fn remove(x: i32, y: i32) -> bool { ask(&format!("remove {x} {y}")) == "ok" }
fn tile(x: i32, y: i32) -> Option<Tile> {
    let reply = ask(&format!("tile {x} {y}"));
    if reply == "err range" { None } else { Some(tile_of(&reply)) }
}
fn size() -> (i32, i32) { numbers(&ask("size")) }
fn cost() -> i32 { ask("cost").parse().unwrap_or(0) }

// ── Tu programa ──────────────────────────────────────────────────────────────
fn main() {
    let (width, _height) = size();
    for x in 1..width - 1 {
        place("belt", x, 0, "east", None);
    }
}
`;

const GO = `// La Fábrica, en Go. Córrela con el puente:
//   node fabrica.mjs <puzzle> -- go run fabrica.go
// fmt.Fprintln(os.Stderr, ...) escribe en tu terminal; la salida estándar es para hablar con la fábrica.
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
	fmt.Println(line)
	reply, err := in.ReadString('\\n')
	if err != nil && reply == "" {
		os.Exit(0)
	}
	reply = strings.TrimSpace(reply)
	if reply == "end" {
		os.Exit(0)
	}
	return reply
}

type Tile struct {
	Kind, Dir, Item, Recipe string // vacíos si no aplican
	Every                   int
}

func tileOf(reply string) Tile {
	p := strings.Split(reply, " ")
	at := func(i int) string {
		if i < len(p) {
			return p[i]
		}
		return ""
	}
	if p[0] == "source" {
		every, _ := strconv.Atoi(at(3))
		return Tile{Kind: "source", Item: at(1), Dir: at(2), Every: every}
	}
	return Tile{Kind: p[0], Dir: at(1), Recipe: at(2)}
}

func numbers(reply string) (int, int) {
	p := strings.Split(reply, " ")
	a, _ := strconv.Atoi(p[0])
	b, _ := strconv.Atoi(p[1])
	return a, b
}

// place: recipe es "alloy" o "module" para una mezcladora, y "" para lo demás.
func place(kind string, x, y int, dir, recipe string) bool {
	line := fmt.Sprintf("place %s %d %d %s", kind, x, y, dir)
	if recipe != "" {
		line += " " + recipe
	}
	return ask(line) == "ok"
}
func remove(x, y int) bool  { return ask(fmt.Sprintf("remove %d %d", x, y)) == "ok" }
func size() (int, int)      { return numbers(ask("size")) }
func cost() int             { n, _ := strconv.Atoi(ask("cost")); return n }

// tile devuelve false si la casilla está fuera de la cubierta.
func tile(x, y int) (Tile, bool) {
	reply := ask(fmt.Sprintf("tile %d %d", x, y))
	if reply == "err range" {
		return Tile{}, false
	}
	return tileOf(reply), true
}

// ── Tu programa ──────────────────────────────────────────────────────────────
func main() {
	width, _ := size()
	for x := 1; x < width-1; x++ {
		place("belt", x, 0, "east", "")
	}
}
`;

const C = `/* La Fábrica, en C. Compílala y córrela con el puente:
 *   cc -O2 -o fabrica fabrica.c
 *   node fabrica.mjs <puzzle> -- ./fabrica
 * fprintf(stderr, ...) escribe en tu terminal; la salida estándar es para hablar con la fábrica. */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static char reply[128];

static const char *ask(const char *line) {
    printf("%s\\n", line);
    fflush(stdout); /* sin esto, la orden se queda guardada y la fábrica nunca la ve */
    if (!fgets(reply, sizeof reply, stdin)) exit(0);
    reply[strcspn(reply, "\\r\\n")] = '\\0';
    if (strcmp(reply, "end") == 0) exit(0);
    return reply;
}

typedef struct {
    char kind[12], dir[8], item[10], recipe[8]; /* vacíos si no aplican */
    int every;
} Tile;

/* recipe: "alloy" o "module" para una mezcladora; NULL para lo demás. */
int place(const char *kind, int x, int y, const char *dir, const char *recipe) {
    char line[96];
    snprintf(line, sizeof line, "place %s %d %d %s%s%s", kind, x, y, dir, recipe ? " " : "", recipe ? recipe : "");
    return strcmp(ask(line), "ok") == 0;
}
int remove_at(int x, int y) {
    char line[48];
    snprintf(line, sizeof line, "remove %d %d", x, y);
    return strcmp(ask(line), "ok") == 0;
}
/* Devuelve 0 si la casilla está fuera de la cubierta. */
int tile(int x, int y, Tile *t) {
    char line[48];
    snprintf(line, sizeof line, "tile %d %d", x, y);
    const char *r = ask(line);
    if (strcmp(r, "err range") == 0) return 0;
    memset(t, 0, sizeof *t);
    if (strncmp(r, "source ", 7) == 0) {
        sscanf(r, "%11s %9s %7s %d", t->kind, t->item, t->dir, &t->every);
    } else {
        sscanf(r, "%11s %7s %7s", t->kind, t->dir, t->recipe);
    }
    return 1;
}
void size(int *width, int *height) { sscanf(ask("size"), "%d %d", width, height); }
int cost(void) { return atoi(ask("cost")); }

/* ── Tu programa ─────────────────────────────────────────────────────────── */
int main(void) {
    int width, height;
    size(&width, &height);
    for (int x = 1; x < width - 1; x++) place("belt", x, 0, "east", NULL);
    return 0;
}
`;

const BASH = `#!/usr/bin/env bash
# La Fábrica, en Bash. Córrela con el puente:
#   node fabrica.mjs <puzzle> -- bash fabrica.sh
# echo "..." >&2 escribe en tu terminal; la salida estándar es para hablar con la fábrica.
# Cada función deja la respuesta en $REPLY; place y remove además dicen si se pudo (su código de salida).

ask() {
  printf '%s\\n' "$*"
  IFS= read -r REPLY || exit 0
  REPLY=\${REPLY%$'\\r'}
  [[ $REPLY == end ]] && exit 0
  return 0
}

# place belt 3 0 east   ·   place mixer 4 2 east alloy
place() { ask place "$@"; [[ $REPLY == ok ]]; }
remove() { ask remove "$1" "$2"; [[ $REPLY == ok ]]; }
# tile deja KIND y lo demás en $REPLY (por ejemplo «source ore east 2» o «belt east»).
tile() { ask tile "$1" "$2"; KIND=\${REPLY%% *}; }
size() { ask size; read -r WIDTH HEIGHT <<< "$REPLY"; }
cost() { ask cost; }

# ── Tu programa ──────────────────────────────────────────────────────────────
size
for (( x = 1; x < WIDTH - 1; x++ )); do
  place belt "$x" 0 east
done
`;

const RUBY = `# La Fábrica, en Ruby. Córrela con el puente:
#   node fabrica.mjs <puzzle> -- ruby fabrica.rb
# warn "..." escribe en tu terminal; la salida estándar es para hablar con la fábrica.
$stdout.sync = true

def ask(line)
  puts line
  reply = $stdin.gets
  exit 0 if reply.nil?
  reply = reply.strip
  exit 0 if reply == 'end'
  reply
end

Tile = Struct.new(:kind, :dir, :item, :every, :recipe)

def tile_of(reply)
  p = reply.split(' ')
  return Tile.new('source', p[2], p[1], p[3].to_i, nil) if p[0] == 'source'
  Tile.new(p[0], p[1], nil, nil, p[2])
end

# recipe: 'alloy' o 'module' para una mezcladora; nil para lo demás.
def place(kind, x, y, dir, recipe = nil) = ask("place #{kind} #{x} #{y} #{dir}#{recipe ? " #{recipe}" : ''}") == 'ok'
def remove(x, y) = ask("remove #{x} #{y}") == 'ok'
def tile(x, y)
  reply = ask("tile #{x} #{y}")
  reply == 'err range' ? nil : tile_of(reply)
end
def size = ask('size').split(' ').map(&:to_i)
def cost = ask('cost').to_i

# ── Tu programa ──────────────────────────────────────────────────────────────
width, _height = size
(1...width - 1).each { |x| place('belt', x, 0, 'east') }
`;

export const STARTERS: readonly Starter[] = [
  { id: 'python', name: 'Python', file: 'fabrica.py', run: 'python3 fabrica.py', code: PYTHON },
  { id: 'javascript', name: 'JavaScript (Node)', file: 'mi-fabrica.mjs', run: 'node mi-fabrica.mjs', code: JAVASCRIPT },
  { id: 'typescript', name: 'TypeScript (Node)', file: 'mi-fabrica.ts', run: 'node mi-fabrica.ts', code: TYPESCRIPT },
  { id: 'rust', name: 'Rust', file: 'fabrica.rs', build: 'rustc -O fabrica.rs', run: './fabrica', code: RUST },
  { id: 'go', name: 'Go', file: 'fabrica.go', run: 'go run fabrica.go', code: GO },
  { id: 'c', name: 'C', file: 'fabrica.c', build: 'cc -O2 -o fabrica fabrica.c', run: './fabrica', code: C },
  { id: 'bash', name: 'Bash', file: 'fabrica.sh', run: 'bash fabrica.sh', code: BASH },
  { id: 'ruby', name: 'Ruby', file: 'fabrica.rb', run: 'ruby fabrica.rb', code: RUBY },
];

/** El nombre del archivo del puente que se descarga desde el puzzle. */
export const BRIDGE_FILE = 'fabrica.mjs';
