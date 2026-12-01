#!/bin/sh
# Arranque del contenedor: migra, carga el contenido si las semillas cambiaron y entrega el proceso al CMD (gunicorn).
set -eu

# Con POLIGLOTA_MIGRATE_ON_START=0 este paso se salta y se migra una vez, a mano, antes de levantar el backend (ver
# «Despliegue en internet» en README.md): para quien prefiere controlar cuándo corre una migración.
if [ "${POLIGLOTA_MIGRATE_ON_START:-1}" = "0" ]; then
    echo "POLIGLOTA_MIGRATE_ON_START=0: no migro ni cargo contenido al arrancar." >&2
    exec "$@"
fi

# PostgreSQL puede tardar unos segundos en aceptar conexiones aunque su contenedor ya esté arriba: se reintenta
# un rato antes de rendirse. Un error de verdad en una migración también termina aquí, después de los intentos.
# `migrate_locked` y no `migrate`: migra sin el tope de 10 s por consulta (crear un índice sobre una tabla grande
# tarda más) y bajo un candado de PostgreSQL, así que con varias réplicas migra una y las demás esperan.
attempt=1
until python manage.py migrate_locked; do
    if [ "$attempt" -ge 30 ]; then
        echo "migrate_locked falló $attempt veces: me rindo." >&2
        exit 1
    fi
    echo "migrate_locked falló (intento $attempt de 30); si la base está arrancando, reintento en 2 s." >&2
    attempt=$((attempt + 1))
    sleep 2
done

# El contenido de las semillas, si cambió desde la última importación: un `git pull` con contenido nuevo llega solo.
# Un reinicio con las mismas semillas no importa nada, así que no pisa lo editado en el admin; y si unas semillas
# nuevas pisan cambios del admin, la importación los guarda y el log dice cómo recuperarlos (ver «El contenido en
# producción» en README.md).
python manage.py import_content --if-changed

exec "$@"
