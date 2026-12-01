"""El admin del progreso: para mirar, no para editar. Para sacar a alguien del ranking, se desactiva su usuario."""

import json

from django.contrib import admin
from django.utils.html import format_html

from .models import Certificate, Progress, XpEvent


class ReadOnlyAdmin(admin.ModelAdmin):
    # El progreso lo escribe el navegador del jugador; editarlo aquí lo descuadraría con sus XpEvent.
    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False


@admin.register(Progress)
class ProgressAdmin(ReadOnlyAdmin):
    list_display = ("user", "xp", "xp_changed_at", "updated_at")
    search_fields = ("user__username",)
    list_select_related = ("user",)
    ordering = ("-xp", "xp_changed_at")
    fields = ("user", "xp", "xp_changed_at", "updated_at", "pretty_data")
    readonly_fields = fields
    # En la lista no se carga el JSON de cada jugador, que puede pesar cientos de KB.
    list_per_page = 50

    def get_queryset(self, request):
        queryset = super().get_queryset(request)
        if request.resolver_match and request.resolver_match.url_name.endswith("changelist"):
            queryset = queryset.defer("data")
        return queryset

    @admin.display(description="progreso")
    def pretty_data(self, row):
        return format_html("<pre>{}</pre>", json.dumps(row.data, ensure_ascii=False, indent=2))


@admin.register(XpEvent)
class XpEventAdmin(ReadOnlyAdmin):
    list_display = ("user", "amount", "initial", "created_at")
    list_filter = ("created_at", "initial")
    search_fields = ("user__username",)
    list_select_related = ("user",)
    date_hierarchy = "created_at"


@admin.register(Certificate)
class CertificateAdmin(ReadOnlyAdmin):
    # Se emiten desde la app, con lo que respalda el progreso. Para anular uno, se borra (el permiso de borrar queda).
    list_display = ("code", "name", "track_id", "user", "issued_at", "created_at")
    list_filter = ("track_id",)
    search_fields = ("code", "name", "user__username")
    list_select_related = ("user",)
