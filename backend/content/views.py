"""La API del contenido, con ETag para que el navegador no vuelva a bajar lo que no cambió.

- `GET /api/tracks/`: todas las pistas completas.
- `GET /api/tracks/?summary=1`: todas las pistas, con cada nivel reducido a `{id, title, boss?, exerciseCount}`.
- `GET /api/tracks/<id>/`: una pista completa, para cargar el contenido de a una pista.
"""

import hashlib
import json

from django.http import HttpResponse, JsonResponse
from django.utils.cache import get_conditional_response

from config.api import allow

from .serializers import all_tracks, summary_tracks, track_summary_to_dict, track_to_dict

NO_SUCH_TRACK = "No existe esa pista."


def _json_with_etag(request, payload: dict) -> HttpResponse:
    body = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    # La ETag sale del cuerpo mismo: cambia con cualquier edición en el admin o importación, sin llevar versiones. Cada
    # forma (completa, resumen, una pista) tiene su cuerpo y por eso su propia ETag.
    etag = '"%s"' % hashlib.sha256(body).hexdigest()[:32]
    response = HttpResponse(body, content_type="application/json")
    response["ETag"] = etag
    # El navegador puede guardarla, pero tiene que preguntar cada vez: con la ETag, la respuesta es un 304 sin cuerpo.
    response["Cache-Control"] = "no-cache"
    return get_conditional_response(request, etag=etag, response=response)


@allow("GET")
def tracks(request):
    if request.GET.get("summary") == "1":
        return _json_with_etag(request, {"tracks": [track_summary_to_dict(track) for track in summary_tracks()]})
    return _json_with_etag(request, {"tracks": [track_to_dict(track) for track in all_tracks()]})


@allow("GET")
def track_detail(request, track_id: str):
    track = all_tracks().filter(slug=track_id).first()
    if track is None:
        return JsonResponse({"error": NO_SUCH_TRACK}, status=404)
    return _json_with_etag(request, {"track": track_to_dict(track)})
