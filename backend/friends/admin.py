"""El admin de la racha con amigos: para mirar y, si alguien pide ayuda, borrar. Los códigos vigentes no se muestran."""

from django.contrib import admin

from progress.admin import ReadOnlyAdmin

from .models import FriendBlock, FriendOptOut, Friendship


@admin.register(Friendship)
class FriendshipAdmin(ReadOnlyAdmin):
    list_display = ("inviter", "guest", "created_at", "accepted_on")
    search_fields = ("inviter__username", "guest__username")
    list_select_related = ("inviter", "guest")


@admin.register(FriendBlock)
class FriendBlockAdmin(ReadOnlyAdmin):
    list_display = ("blocker", "blocked", "created_at")
    search_fields = ("blocker__username", "blocked__username")
    list_select_related = ("blocker", "blocked")


@admin.register(FriendOptOut)
class FriendOptOutAdmin(ReadOnlyAdmin):
    list_display = ("user", "created_at")
    search_fields = ("user__username",)
    list_select_related = ("user",)
