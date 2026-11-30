from django.urls import path

from . import views

urlpatterns = [
    path("tracks/", views.tracks, name="tracks"),
    # <str:…> y no <slug:…>: un id que no es kebab-case también recibe el 404 en JSON, no la página de Django.
    path("tracks/<str:track_id>/", views.track_detail, name="track-detail"),
]
