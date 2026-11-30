from django.urls import path

from . import views

urlpatterns = [
    path("progress/", views.progress, name="progress"),
    path("leaderboard/", views.leaderboard_view, name="leaderboard"),
]
