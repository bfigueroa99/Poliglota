"""Las rutas: el admin en /admin/ y la API JSON en /api/."""

from django.contrib import admin
from django.urls import include, path

admin.site.site_header = "Políglota · administración"
admin.site.site_title = "Políglota"
admin.site.index_title = "Contenido y jugadores"

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", include("accounts.urls")),
    path("api/", include("progress.urls")),
    path("api/", include("content.urls")),
]
