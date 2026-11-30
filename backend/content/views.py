"""La API del contenido, con ETag para que el navegador no vuelva a bajar lo que no cambió.

- `GET /api/tracks/`: todas las pistas completas.
- `GET /api/tracks/?summary=1`: todas las pistas, con cada nivel reducido a `{id, title, boss?, exerciseCount}`.
- `GET /api/tracks/<id>/`: una pista completa, para cargar el contenido de a una pista.

Cada respuesta se guarda en la caché ya convertida en JSON, con su ETag y la versión del contenido con que se armó
(content/version.py). Mientras la versión no cambie, servirla cuesta una consulta (la de la versión), y un 304 no
vuelve a armar el JSON para comparar la ETag: armar la lista completa son 4 consultas y unos 50 ms.
"""

import hashlib
import json
import re

from django.core.cache import cache
from django.http import HttpResponse, JsonResponse
from django.utils.cache import get_conditional_response

from config.api import allow

from . import version
from .serializers import all_tracks, summary_tracks, track_summary_to_dict, track_to_dict

NO_SUCH_TRACK = "No existe esa pista."
# La validez la da la versión, no el tiempo: esto solo libera la memoria de lo que nadie pide hace rato.
CACHE_SECONDS = 60 * 60
# Solo un id con la forma de los ids de pista se usa en la clave: lo demás lo escribe cualquiera en la URL.
TRACK_ID = re.compile(r"[a-z0-9]+(-[a-z0-9]+)*\Z")


def _cached_body(key: str | None, build) -> tuple[str, bytes] | None:
    """(etag, cuerpo) de la caché si se armó con la versión de ahora; si no, lo arma `build` y lo guarda.

    `build` devuelve el objeto de la respuesta, o None si no existe (eso no se guarda). La versión se lee antes que
    el contenido: si el contenido cambia entremedio, lo guardado es más nuevo que su versión, nunca más viejo, y la
    petición siguiente, que ya ve la versión nueva, lo vuelve a armar.
    """
    current = version.current()
    cached = cache.get(key) if key else None
    if cached is not None and cached[0] == current:
        return cached[1], cached[2]
    payload = build()
    if payload is None:
        return None
    body = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    # La ETag sale del cuerpo mismo: cada forma (completa, resumen, una pista) tiene su cuerpo y su propia ETag, y
    # una edición que no cambia lo publicado no obliga al navegador a bajarlo de nuevo.
    etag = '"%s"' % hashlib.sha256(body).hexdigest()[:32]
    if key:
        cache.set(key, (current, etag, body), CACHE_SECONDS)
    return etag, body


def _json_with_etag(request, etag: str, body: bytes) -> HttpResponse:
    response = HttpResponse(body, content_type="application/json")
    response["ETag"] = etag
    # El navegador puede guardarla, pero tiene que preguntar cada vez: con la ETag, la respuesta es un 304 sin cuerpo.
    response["Cache-Control"] = "no-cache"
    return get_conditional_response(request, etag=etag, response=response)


@allow("GET")
def tracks(request):
    if request.GET.get("summary") == "1":
        etag, body = _cached_body(
            "content:tracks:summary",
            lambda: {"tracks": [track_summary_to_dict(track) for track in summary_tracks()]},
        )
    else:
        etag, body = _cached_body(
            "content:tracks:full", lambda: {"tracks": [track_to_dict(track) for track in all_tracks()]}
        )
    return _json_with_etag(request, etag, body)


@allow("GET")
def track_detail(request, track_id: str):
    def build():
        track = all_tracks().filter(slug=track_id).first()
        return None if track is None else {"track": track_to_dict(track)}

    key = f"content:track:{track_id}" if len(track_id) <= 50 and TRACK_ID.match(track_id) else None
    found = _cached_body(key, build)
    if found is None:
        return JsonResponse({"error": NO_SUCH_TRACK}, status=404)
    return _json_with_etag(request, *found)
