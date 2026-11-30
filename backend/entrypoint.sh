#!/bin/sh
# Arranque del contenedor: migra, carga el contenido si la base está vacía y entrega el proceso al CMD (gunicorn).
set -eu

# Con varias réplicas del backend, cada una migraría a la vez al arrancar: Django no se bloquea entre procesos, y una
# migración de datos podría correr dos veces. Con POLIGLOTA_MIGRATE_ON_START=0 este paso se salta y se migra una vez,
# a mano, antes de levantarlas (ver «Despliegue en internet» en README.md).
if [ "${POLIGLOTA_MIGRATE_ON_START:-1}" = "0" ]; then
    echo "POLIGLOTA_MIGRATE_ON_START=0: no migro ni cargo contenido al arrancar." >&2
    exec "$@"
fi

# PostgreSQL puede tardar unos segundos en aceptar conexiones aunque su contenedor ya esté arriba: se reintenta
# migrate un rato antes de rendirse. Un error de verdad en una migración también termina aquí, después de los intentos.
attempt=1
until python manage.py migrate --noinput; do
    if [ "$attempt" -ge 30 ]; then
        echo "migrate falló $attempt veces: me rindo." >&2
        exit 1
    fi
    echo "migrate falló (intento $attempt de 30); si la base está arrancando, reintento en 2 s." >&2
    attempt=$((attempt + 1))
    sleep 2
done

# Solo si no hay ninguna pista: lo que se edite en el admin no se pisa al reiniciar el contenedor. Por eso las
# semillas de una versión nueva no llegan solas a la base (ver «El contenido en producción» en README.md).
python manage.py import_content --if-empty

exec "$@"
