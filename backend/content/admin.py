"""El admin del contenido: pistas con sus mundos, mundos con sus niveles y niveles con sus ejercicios."""

import json

from django import forms
from django.contrib import admin
from django.core.exceptions import ValidationError
from django.db import models
from django.db.models import Count
from django.forms.fields import InvalidJSONInput

from . import demo_rules, exercise_rules
from .models import ContentImport, Exercise, Level, Track, World

MONOSPACE = "font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 13px;"


class PrettyJSONField(forms.JSONField):
    """El JSON de `data` con sangría y en el orden de la API: así se lee y se edita mejor que en una sola línea."""

    def prepare_value(self, value):
        if isinstance(value, InvalidJSONInput):
            return value
        if isinstance(value, dict):
            known = [key for key in exercise_rules.DISPLAY_ORDER if key in value]
            value = {**{key: value[key] for key in known}, **value}
        return json.dumps(value, ensure_ascii=False, indent=2, cls=self.encoder)


class PrettyDemoField(forms.JSONField):
    """La animación de la lección con sangría y en el orden de la API (como `PrettyJSONField` con los ejercicios)."""

    def prepare_value(self, value):
        if isinstance(value, InvalidJSONInput):
            return value
        return json.dumps(demo_rules.ordered(value), ensure_ascii=False, indent=2, cls=self.encoder)


def small_textarea(rows: int, mono: bool = False) -> forms.Textarea:
    attrs = {"rows": rows, "cols": 60}
    if mono:
        attrs["style"] = MONOSPACE
    return forms.Textarea(attrs=attrs)


# ── Pistas ────────────────────────────────────────────────────────────────────


class WorldInline(admin.TabularInline):
    model = World
    fields = ("order", "slug", "title", "description")
    extra = 0
    show_change_link = True
    formfield_overrides = {models.TextField: {"widget": small_textarea(2)}}

    def get_queryset(self, request):
        # La tabla muestra cada mundo con su nombre, que lleva el de la pista (World.__str__), y el formset solo le
        # pone track_id: sin esto, una consulta por mundo.
        return super().get_queryset(request).select_related("track")


@admin.register(Track)
class TrackAdmin(admin.ModelAdmin):
    list_display = ("name", "slug", "area", "syntax", "order", "world_count")
    list_editable = ("order",)
    list_filter = ("area", "syntax")
    search_fields = ("name", "slug", "tagline")
    fields = ("order", "slug", "name", "glyph", "color", "tagline", "syntax", "area")
    inlines = [WorldInline]

    def get_queryset(self, request):
        return super().get_queryset(request).annotate(world_count=Count("worlds"))

    @admin.display(description="mundos", ordering="world_count")
    def world_count(self, track):
        return track.world_count


# ── Mundos ────────────────────────────────────────────────────────────────────


class LevelInlineFormSet(forms.BaseInlineFormSet):
    def clean(self):
        """Dos niveles nuevos con el mismo id en el mismo envío no chocan en la base todavía: se revisa aquí."""
        super().clean()
        seen = set()
        for form in self.forms:
            if not hasattr(form, "cleaned_data") or form.cleaned_data.get("DELETE"):
                continue
            slug = form.cleaned_data.get("slug")
            if slug and slug in seen:
                raise ValidationError(f"El id de nivel «{slug}» está repetido: los ids no se repiten en la pista.")
            seen.add(slug)


class LevelInline(admin.TabularInline):
    model = Level
    formset = LevelInlineFormSet
    fields = ("order", "slug", "title", "boss", "lesson")
    extra = 0
    show_change_link = True
    formfield_overrides = {models.TextField: {"widget": small_textarea(3, mono=True)}}

    def get_queryset(self, request):
        # Como en WorldInline: Level.__str__ lleva el nombre de la pista, a dos saltos (mundo y pista) por nivel.
        return super().get_queryset(request).select_related("world__track")


@admin.register(World)
class WorldAdmin(admin.ModelAdmin):
    list_display = ("title", "slug", "track", "order", "level_count")
    list_filter = ("track",)
    search_fields = ("title", "slug", "description")
    list_select_related = ("track",)
    ordering = ("track__order", "order", "id")
    fields = ("track", "order", "slug", "title", "description")
    inlines = [LevelInline]
    formfield_overrides = {models.TextField: {"widget": small_textarea(3)}}

    def get_queryset(self, request):
        return super().get_queryset(request).annotate(level_count=Count("levels"))

    @admin.display(description="niveles", ordering="level_count")
    def level_count(self, world):
        return world.level_count


# ── Niveles y ejercicios ──────────────────────────────────────────────────────


class ExerciseInline(admin.StackedInline):
    model = Exercise
    fields = ("order", "kind", "prompt", "explain", "hint", "data")
    extra = 0
    formfield_overrides = {
        models.TextField: {"widget": small_textarea(3)},
        models.JSONField: {"form_class": PrettyJSONField, "widget": small_textarea(10, mono=True)},
    }


@admin.register(Level)
class LevelAdmin(admin.ModelAdmin):
    list_display = ("title", "slug", "world", "boss", "order", "exercise_count")
    list_filter = ("world__track", "boss")
    search_fields = ("title", "slug", "lesson")
    list_select_related = ("world__track",)
    ordering = ("world__track__order", "world__order", "order", "id")
    fields = ("world", "order", "slug", "title", "boss", "lesson", "demo")
    inlines = [ExerciseInline]
    formfield_overrides = {
        models.TextField: {"widget": small_textarea(18, mono=True)},
        models.JSONField: {"form_class": PrettyDemoField, "widget": small_textarea(16, mono=True)},
    }

    def get_queryset(self, request):
        return super().get_queryset(request).annotate(exercise_count=Count("exercises"))

    def formfield_for_foreignkey(self, db_field, request, **kwargs):
        if db_field.name == "world":
            # El nombre de cada mundo lleva el de su pista: sin esto, una consulta por mundo en la lista.
            kwargs["queryset"] = World.objects.select_related("track").order_by("track__order", "order", "id")
        return super().formfield_for_foreignkey(db_field, request, **kwargs)

    @admin.display(description="ejercicios", ordering="exercise_count")
    def exercise_count(self, level):
        return level.exercise_count


@admin.register(Exercise)
class ExerciseAdmin(admin.ModelAdmin):
    """Para buscar entre todos los ejercicios; lo normal es editarlos dentro de su nivel."""

    list_display = ("__str__", "level", "kind", "order")
    list_filter = ("kind", "level__world__track")
    search_fields = ("prompt", "explain", "hint", "level__title", "level__slug")
    list_select_related = ("level__world__track",)
    ordering = ("level__world__track__order", "level__world__order", "level__order", "order", "id")
    fields = ("level", "order", "kind", "prompt", "explain", "hint", "data")
    formfield_overrides = {
        models.TextField: {"widget": small_textarea(4)},
        models.JSONField: {"form_class": PrettyJSONField, "widget": small_textarea(14, mono=True)},
    }

    def formfield_for_foreignkey(self, db_field, request, **kwargs):
        if db_field.name == "level":
            kwargs["queryset"] = Level.objects.select_related("world__track").order_by(
                "world__track__order", "world__order", "order", "id"
            )
        return super().formfield_for_foreignkey(db_field, request, **kwargs)


@admin.register(ContentImport)
class ContentImportAdmin(admin.ModelAdmin):
    """Solo para mirar: cada importación la anota `import_content` (también la del arranque)."""

    list_display = ("pk", "imported_at", "short_hash", "kept_previous")
    fields = ("imported_at", "seeds_hash", "kept_previous")
    readonly_fields = fields

    @admin.display(description="huella")
    def short_hash(self, obj):
        return obj.seeds_hash[:12]

    @admin.display(description="guardó lo reemplazado", boolean=True)
    def kept_previous(self, obj):
        return bool(obj.previous)

    def get_queryset(self, request):
        # La lista no necesita el contenido guardado, que puede pesar varios MB por fila.
        return super().get_queryset(request).defer("previous")

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False
