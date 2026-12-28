from django.urls import path

from . import views

urlpatterns = [
    path("friends/", views.friends, name="friends"),
    path("friends/invite/", views.invite, name="friends-invite"),
    path("friends/redeem/", views.redeem, name="friends-redeem"),
    path("friends/opt-out/", views.opt_out, name="friends-opt-out"),
    path("friends/blocks/<uuid:public_id>/", views.blocked, name="friends-blocked"),
    path("friends/<uuid:public_id>/", views.friendship, name="friends-one"),
    path("friends/<uuid:public_id>/accept/", views.accept, name="friends-accept"),
    path("friends/<uuid:public_id>/block/", views.block, name="friends-block"),
]
