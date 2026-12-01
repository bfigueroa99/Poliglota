"""Las monedas y las medallas, calculadas en el servidor igual que en el navegador.

Es la misma cuenta que `frontend/src/core/coins.ts` (`coinsEarned`, `coinsSpent`) y `frontend/src/core/medals.ts`
(`medalGrade`), escrita de nuevo y por separado: los casos de `progress/tests/fixtures/economia.json` los recorren las
pruebas de los dos lados, así que si una cambia sin la otra, alguna falla. El navegador muestra el saldo y la medalla;
el servidor los vuelve a calcular para no guardar una compra sin saldo ni mostrar en el ranking una medalla que el
progreso no respalda.

El contenido llega como un índice (`content_index()`): pista → mundos → (nivel, si es jefe), en el orden del
contenido. Con eso alcanzan las dos cuentas, sin leer ejercicios ni lecciones.

Todo supone un progreso que ya pasó `validate_progress`.
"""

from django.core.cache import cache

from content import version
from content.models import Level

from .validation import SHOP_ITEMS, format_int

GRADES = ("bronce", "plata", "oro", "epica")
COINS_PER_QUEST = 5
COINS_PER_GRADE = 10
# La validez la da la versión del contenido, no el tiempo: esto solo libera la memoria si nadie lo pide en un rato.
INDEX_CACHE_SECONDS = 60 * 60
INDEX_CACHE_KEY = "progress:content-index"

Worlds = list[list[tuple[str, bool]]]


def content_index() -> dict[str, Worlds]:
    """Pista → mundos → `(nivel, jefe)`, en el orden del contenido (`order` y después `id`, como en la API).

    Sale de una sola consulta a los niveles, así que un mundo o una pista sin niveles no aparece: no dan monedas ni
    medalla. Se guarda en la caché junto a la versión del contenido y se vuelve a armar cuando la versión cambia (en
    el admin, al importar o en otro proceso). La versión se lee antes que los niveles, como en `content/views.py`: si
    el contenido cambia entremedio, lo guardado es más nuevo que su versión, nunca más viejo.
    """
    current = version.current()
    cached = cache.get(INDEX_CACHE_KEY)
    if cached is not None and cached[0] == current:
        return cached[1]
    rows = Level.objects.order_by(
        "world__track__order", "world__track__id", "world__order", "world__id", "order", "id"
    ).values_list("world__track__slug", "world_id", "slug", "boss")
    index: dict[str, Worlds] = {}
    last_world = None
    for track, world, level, boss in rows:
        if world != last_world:
            index.setdefault(track, []).append([])
            last_world = world
        index[track][-1].append((level, boss))
    cache.set(INDEX_CACHE_KEY, (current, index), INDEX_CACHE_SECONDS)
    return index


def _played(record: dict | None) -> bool:
    # «Jugado» = terminado y no saltado con la prueba para saltar mundos: lo saltado no se jugó.
    return record is not None and not record.get("skipped", False)


def medal_grade(progress: dict, worlds: Worlds, track: str) -> int:
    """El grado de la medalla de la pista `track`: 0 sin medalla, 1 bronce, 2 plata, 3 oro, 4 épica.

    Bronce: jugado el jefe del primer mundo con niveles (o su último nivel, si no tiene jefe). Plata: todos jugados.
    Oro: todos con 3 estrellas. Épica: además, todos los jefes en legendario; una pista sin jefes llega con el oro.
    `track` hace falta para leer el progreso (`pista/nivel`): dos pistas pueden tener niveles con el mismo id.
    """
    first = next((levels for levels in worlds if levels), None)
    if first is None:
        return 0
    records = {level: progress["levels"].get(f"{track}/{level}") for world in worlds for level, _ in world}
    bronze = next((level for level, boss in first if boss), first[-1][0])
    if not _played(records[bronze]):
        return 0
    if not all(_played(record) for record in records.values()):
        return 1
    if not all(record["stars"] >= 3 for record in records.values()):
        return 2
    bosses = [level for world in worlds for level, boss in world if boss]
    # Aquí todos los niveles están jugados: cada jefe tiene su registro.
    if not all(records[level].get("legendary", False) for level in bosses):
        return 3
    return 4


def coins_earned(progress: dict, index: dict[str, Worlds]) -> int:
    """1 por estrella de nivel jugado (no saltado) y de puzzle, 5 por misión cumplida y 10 por grado de medalla.

    Solo cuentan los niveles que están en el contenido: uno que se borró ya no da monedas, como en el navegador.
    """
    stars = 0
    grades = 0
    for track, worlds in index.items():
        for world in worlds:
            for level, _ in world:
                record = progress["levels"].get(f"{track}/{level}")
                if _played(record):
                    stars += record["stars"]
        grades += medal_grade(progress, worlds, track)
    stars += sum(puzzle["stars"] for puzzle in progress.get("puzzles", {}).values())
    quests = sum(month["quests"] for month in progress.get("monthly", {}).values())
    return stars + quests * COINS_PER_QUEST + grades * COINS_PER_GRADE


def coins_spent(progress: dict) -> int:
    """La suma de lo que costó cada compra cuando se hizo (no de lo que cuesta hoy)."""
    return sum(purchase["price"] for purchase in progress.get("purchases", {}).values())


def new_purchases(new: dict, stored: dict | None) -> list[str]:
    """Las compras de `new` que no estaban en el progreso guardado (`stored`, o None si no hay)."""
    old = (stored or {}).get("purchases") or {}
    return [item for item in new.get("purchases", {}) if item not in old]


def keep_stored_purchases(new: dict, stored: dict | None) -> dict:
    """`new` con el registro guardado (fecha y precio) de cada compra que ya estaba guardada.

    Lo guardado manda: si el cliente pudiera reescribir el precio de una compra vieja (por ejemplo, a 0), lo gastado
    bajaría y esas monedas servirían para comprar otra cosa. No se rechaza un registro distinto, porque un cliente
    honesto también puede mandarlo: al fusionar dos dispositivos, `mergePurchases` (frontend/src/core/game.ts) se queda
    con el más temprano. Una compra guardada que `new` no trae no se agrega: el resto del progreso va como viene.
    """
    old = (stored or {}).get("purchases") or {}
    purchases = new.get("purchases")
    if not purchases or not old:
        return new
    return {**new, "purchases": {item: old.get(item, record) for item, record in purchases.items()}}


def validate_purchases(new: dict, stored: dict | None, index: dict[str, Worlds]) -> list[str]:
    """Los problemas de las compras nuevas (las que no estaban en `stored`). Lista vacía si valen.

    Una compra nueva tiene que pagar el precio de hoy (`SHOP_ITEMS`), y lo gastado con ella no puede pasar de lo
    ganado. Lo ya gastado se cuenta con el precio guardado de cada compra vieja, nunca con el que manda el cliente
    (ver `keep_stored_purchases`). Las compras viejas no se revisan otra vez: si el contenido cambió y lo ganado bajó
    de lo gastado, lo comprado sigue siendo del jugador (el navegador muestra el saldo en 0) y su progreso se sigue
    guardando.
    """
    fresh = new_purchases(new, stored)
    if not fresh:
        return []
    old = (stored or {}).get("purchases") or {}
    errors = []
    for item in fresh:
        price = SHOP_ITEMS[item]
        if new["purchases"][item]["price"] != price:
            errors.append(f"«purchases.{item}.price» tiene que ser {format_int(price)}, lo que cuesta hoy.")
    # Lo ya gastado, con el precio guardado; lo nuevo, a lo que cuesta hoy (otro precio ya tiene su error arriba).
    spent = sum(old[item]["price"] for item in new["purchases"] if item in old)
    cost = sum(SHOP_ITEMS[item] for item in fresh)
    earned = coins_earned(new, index)
    if spent + cost > earned:
        names = ", ".join(f"«{item}»" for item in fresh)
        verb = "cuesta" if len(fresh) == 1 else "cuestan"
        # El saldo de antes de estas compras: lo ganado menos lo ya gastado, nunca negativo.
        balance = max(0, earned - spent)
        errors.append(
            f"No te alcanzan las monedas para {names}: {verb} {format_int(cost)} y tienes {format_int(balance)}."
        )
    return errors


def featured_medal(progress: dict, index: dict[str, Worlds]) -> str:
    """La medalla que el jugador destaca (`look.medal`) como `"pista:grado"`, o `""` si el progreso no la respalda."""
    track = (progress.get("look") or {}).get("medal")
    if not track:
        return ""
    grade = medal_grade(progress, index.get(track, []), track)
    return f"{track}:{GRADES[grade - 1]}" if grade else ""
