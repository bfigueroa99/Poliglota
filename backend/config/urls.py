"""Las rutas: el admin en /admin/ y la API JSON en /api/."""

from django.contrib import admin
from django.urls import include, path

from . import views

admin.site.site_header = "Políglota · administración"
admin.site.site_title = "Políglota"
admin.site.index_title = "Contenido y jugadores"

# Un 500 en /api/ responde JSON: el cliente lee cualquier otra cosa como «no hay servidor» (config/views.py).
handler500 = "config.views.server_error"
# Lo mismo con una ruta que no existe y con una petición que Django rechaza antes de llegar a una vista.
handler404 = "config.views.not_found"
handler400 = "config.views.bad_request"

urlpatterns = [
    path("admin/", admin.site.urls),
    # La responde HealthCheckMiddleware antes de mirar el Host; la ruta queda para reverse() y por si se saca.
    path("api/health/", views.health, name="health"),
    path("api/", include("accounts.urls")),
    path("api/", include("progress.urls")),
    path("api/", include("friends.urls")),
    path("api/", include("content.urls")),
]
