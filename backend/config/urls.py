"""Las rutas: el admin en /admin/ y la API JSON en /api/."""

from django.contrib import admin
from django.urls import include, path

from . import views

admin.site.site_header = "Políglota · administración"
admin.site.site_title = "Políglota"
admin.site.index_title = "Contenido y jugadores"

urlpatterns = [
    path("admin/", admin.site.urls),
    # La responde HealthCheckMiddleware antes de mirar el Host; la ruta queda para reverse() y por si se saca.
    path("api/health/", views.health, name="health"),
    path("api/", include("accounts.urls")),
    path("api/", include("progress.urls")),
    path("api/", include("content.urls")),
]
