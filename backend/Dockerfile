# El backend de Políglota: Django con gunicorn, archivos estáticos del admin servidos por WhiteNoise.
# Versión exacta de Python (y de la imagen): la imagen no cambia por debajo entre dos builds. Para actualizar, subir
# el número a la última 3.13.x-slim de https://hub.docker.com/_/python y correr los tests.
FROM python:3.13.18-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /app

RUN useradd --system --uid 10001 --home-dir /app --shell /usr/sbin/nologin poliglota

# Primero solo las dependencias: así una capa cacheada sirve mientras requirements.txt no cambie.
COPY requirements.txt .
RUN pip install -r requirements.txt

COPY . .

# collectstatic no firma nada: la clave de mentira solo vive en este paso y no queda en la imagen.
# El código queda de root (solo lectura para el servicio); la carpeta /app es del servicio solo para que el
# respaldo SQLite (sin POSTGRES_HOST) pueda crear db.sqlite3. Con PostgreSQL no se escribe nada aquí.
RUN DJANGO_SECRET_KEY=solo-para-collectstatic python manage.py collectstatic --noinput \
    && chmod +x entrypoint.sh \
    && chown poliglota /app

USER poliglota

EXPOSE 8000

ENTRYPOINT ["./entrypoint.sh"]
# --worker-tmp-dir: gunicorn marca que cada worker sigue vivo tocando un archivo cada pocos segundos. En /dev/shm
# (memoria) eso no se traba con el disco del contenedor, y sigue andando si el sistema de archivos es de solo lectura.
CMD ["gunicorn", "config.wsgi", "--bind", "0.0.0.0:8000", "--worker-tmp-dir", "/dev/shm"]
