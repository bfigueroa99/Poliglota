#!/usr/bin/env bash
# Deja el checkout listo para la puerta y termina con `loop.py entorno` (LISTO o lo que falta). Idempotente.
# La skill lo manda correr en el paso 0: el hook de inicio no corre si la sesión arranca fuera del repo
# (por ejemplo, una rotación con varios repos). Nunca tumba la sesión: cada paso tiene su tope y, si falla,
# la falta la dice `loop.py entorno`, que decide (con pruebas) si el entorno está listo.
# Nada se instala en rutas compartidas del PATH: node_modules y backend/.venv viven dentro del repo.
set -u
cd "$(dirname "$0")/.."

# Historia completa sin pagar el clon entero: un clon superficial rompe las comprobaciones por ancestría.
if [ "$(git rev-parse --is-shallow-repository 2>/dev/null)" = "true" ]; then
  timeout 300 git fetch -q --unshallow --filter=blob:none origin || echo "entorno: no pude completar la historia"
fi
# Con el refspec entero: en un clon de una sola rama (`git clone --depth 1`, como en la nube), `git fetch origin dev`
# no crea ni mueve origin/dev.
timeout 120 git fetch -q origin "+refs/heads/dev:refs/remotes/origin/dev" || echo "entorno: no pude traer origin/dev"
# La rama dev local, igual a origin/dev sin mover el HEAD: sin `+`, no pisa commits propios ni una rama
# que tenga un worktree (en esos casos git sale distinto de 0 y aquí solo se avisa).
git fetch -q . refs/remotes/origin/dev:refs/heads/dev 2>/dev/null || echo "entorno: no adelanté la rama dev local (tiene commits propios o está en un worktree)"

if [ ! -d frontend/node_modules ]; then
  timeout 900 npm --prefix frontend ci --no-audit --no-fund >/dev/null 2>&1 || echo "entorno: npm ci falló"
fi
if [ ! -x backend/.venv/bin/python ]; then
  PY=$(command -v python3.13 || command -v python3)
  timeout 900 "$PY" -m venv backend/.venv && \
    timeout 900 backend/.venv/bin/pip install -q -r backend/requirements.txt >/dev/null 2>&1 || echo "entorno: el venv del backend falló"
fi

python3 loop/loop.py entorno
