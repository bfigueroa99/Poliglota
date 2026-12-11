"""Las monedas y las medallas, calculadas en el servidor igual que en el navegador.

Es la misma cuenta que `frontend/src/core/coins.ts` (`coinsEarned`, `coinsSpent`) y `frontend/src/core/medals.ts`
(`medalGrade`), escrita de nuevo y por separado: los casos de `progress/tests/fixtures/economia.json` los recorren las
pruebas de los dos lados, así que si una cambia sin la otra, alguna falla. El navegador muestra el saldo y la medalla;
el servidor los vuelve a calcular para no guardar una compra sin saldo ni mostrar en el ranking una medalla que el
progreso no respalda. Lo que no vale de las compras y del look no rechaza el progreso: se limpia
(`settle_purchases`, `wearable_look`) y el navegador adopta lo que se guardó.

El contenido llega como un índice (`content_index()`): pista → mundos → (nivel, si es jefe), en el orden del
contenido. Con eso alcanzan las dos cuentas, sin leer ejercicios ni lecciones.

Todo supone un progreso que ya pasó `validate_progress`.
"""

from django.core.cache import cache

from content import version
from content.models import Level

from .validation import DEFAULT_LOOK, MASCOT_UNLOCK, SHOP_ITEMS, THEME_UNLOCK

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
    Oro: todos con 3 estrellas. Épica: además, todos los jefes en legendario; una pista sin jefes no tiene a quién
    vencer, así que pasa a épica en cuanto tiene el oro (como `medalGrade` en el navegador).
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
    """La suma de lo que costó cada compra cuando se hizo (no de lo que cuesta hoy). Lo que ya no se vende
    (`RETIRED_SHOP_ITEMS`) no cuenta: el jugador recupera esas monedas."""
    return sum(purchase["price"] for item, purchase in progress.get("purchases", {}).items() if item in SHOP_ITEMS)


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


def settle_purchases(new: dict, stored: dict | None, index: dict[str, Worlds]) -> dict:
    """`new` con sus compras nuevas (las que no estaban en `stored`) cobradas o quitadas.

    Cada compra nueva paga lo que cuesta hoy (`SHOP_ITEMS`), no lo que dice el cliente, en el orden en que viene,
    mientras lo gastado no pase de lo ganado; la que no alcanza se quita. Lo ya gastado se cuenta con el precio guardado
    de cada compra vieja, nunca con el que manda el cliente (`keep_stored_purchases` ya lo puso). No se rechaza el
    progreso: un precio cambiado entre una pestaña y el servidor, o un saldo que el servidor calcula distinto, dejaría
    sin guardar también la XP, los niveles y la racha de cada guardado siguiente. El navegador adopta lo que se guardó.

    Las compras viejas no se revisan otra vez: si el contenido cambió y lo ganado bajó de lo gastado, lo comprado sigue
    siendo del jugador (el navegador muestra el saldo en 0).
    """
    fresh = new_purchases(new, stored)
    if not fresh:
        return new
    old = (stored or {}).get("purchases") or {}
    purchases = dict(new["purchases"])
    spent = sum(old[item]["price"] for item in purchases if item in old and item in SHOP_ITEMS)
    earned = coins_earned(new, index)
    for item in fresh:
        if item not in SHOP_ITEMS:
            # Un artículo que ya no se vende (lo pide un navegador que todavía no recargó): no se compra.
            del purchases[item]
            continue
        price = SHOP_ITEMS[item]
        if spent + price <= earned:
            purchases[item] = {**purchases[item], "price": price}
            spent += price
        else:
            del purchases[item]
    settled = {**new, "purchases": purchases}
    if not purchases:
        # Como lo arma el navegador: sin compras, no hay campo.
        del settled["purchases"]
    return settled


def owns(unlock, progress: dict) -> bool:
    """Si el progreso tiene lo que abre ese desbloqueo: el logro en `achievements` o la compra en `purchases`."""
    if unlock is None:
        return True
    kind, key = unlock
    return key in progress.get("achievements" if kind == "achievement" else "purchases", {})


def wearable_look(progress: dict) -> dict:
    """`progress` con el tema y la mascota puestos que el jugador no tiene cambiados por lo de entrada (`DEFAULT_LOOK`), y
    el accesorio que no compró, por ninguno (`None`).

    Es lo mismo que muestra el navegador (`currentLook`): un archivo importado con algo que no se tiene, o el tema de
    una compra que `settle_purchases` quitó, se ven como lo de entrada. Va después de las compras, que deciden qué se
    tiene. La medalla se deja: que su pista tenga grado depende del contenido (`featured_medal`).
    """
    look = progress.get("look")
    if not look:
        return progress
    worn = {
        # Un tema o una mascota de antes (RETIRED_THEMES, RETIRED_MASCOTS) no está en el catálogo: vuelve a lo de entrada.
        field: look[field] if look[field] in unlocks and owns(unlocks[look[field]], progress) else DEFAULT_LOOK[field]
        for field, unlocks in (("theme", THEME_UNLOCK), ("mascot", MASCOT_UNLOCK))
    }
    # Un accesorio se abre con su compra, que tiene su mismo id. Un look sin el campo queda sin él.
    accessory = look.get("accessory")
    if accessory is not None and not owns(("shop", accessory), progress):
        worn["accessory"] = None
    if all(look.get(field) == value for field, value in worn.items()):
        return progress
    return {**progress, "look": {**look, **worn}}


def featured_medal(progress: dict, index: dict[str, Worlds]) -> str:
    """La medalla que el jugador destaca (`look.medal`) como `"pista:grado"`, o `""` si el progreso no la respalda."""
    track = (progress.get("look") or {}).get("medal")
    if not track:
        return ""
    grade = medal_grade(progress, index.get(track, []), track)
    return f"{track}:{GRADES[grade - 1]}" if grade else ""
