"""Los casos con que net.test.ts compara el motor de Subredes con la biblioteca `ipaddress` de Python.

Se corre desde la raíz del repo y reescribe `ipv4.casos.json` (con la misma semilla, los mismos bytes):

    python3 -I frontend/src/puzzles/subredes/casos_ipv4.py

Cada caso dice qué texto se leyó y qué sacó Python: la dirección, el prefijo, la red o `null` si la rechaza. La máscara
invertida (`0.0.0.255`, que Python lee como `/24`) queda como `null`: el puzzle no la acepta.
"""

import ipaddress
import json
import pathlib
import random
import sys

SALIDA = pathlib.Path(__file__).with_name("ipv4.casos.json")
rnd = random.Random(518)


def octeto() -> str:
    return str(rnd.choice([0, 1, 10, 63, 64, 127, 128, 172, 192, 254, 255, rnd.randrange(256)]))


def ip_al_azar() -> str:
    return ".".join(octeto() for _ in range(4))


def mutar(s: str) -> str:
    """Un texto que se parece a una IP o a una máscara, a veces roto."""
    partes = s.split(".")
    k = rnd.randrange(len(partes))
    truco = rnd.randrange(14)
    if truco == 0:
        partes[k] = "0" + partes[k]
    elif truco == 1:
        partes[k] = str(int(partes[k]) + 256) if partes[k].isdigit() else partes[k]
    elif truco == 2:
        partes.pop(k)
    elif truco == 3:
        partes.insert(k, octeto())
    elif truco == 4:
        partes[k] = ""
    elif truco == 5:
        partes[k] = " " + partes[k]
    elif truco == 6:
        partes[k] = partes[k] + "a"
    elif truco == 7:
        partes[k] = "١" if rnd.random() < 0.5 else "+" + partes[k]
    elif truco == 8:
        partes[k] = "-" + partes[k]
    elif truco == 9:
        partes[k] = partes[k] * 2
    elif truco == 10:
        partes[k] = "0x1"
    elif truco == 11:
        return s + "."
    return ".".join(partes)


def leer_ip(s: str):
    try:
        return int(ipaddress.IPv4Address(s))
    except ValueError:
        return None


def leer_prefijo(s: str):
    """El prefijo de `s` como lo lee Python, salvo la máscara invertida."""
    try:
        red = ipaddress.IPv4Network("0.0.0.0/" + s)
    except ValueError:
        return None
    if not (s.isascii() and s.isdigit()) and ipaddress.IPv4Address(s) != red.netmask:
        return None
    return red.prefixlen


def leer_red(s: str):
    """`[red, prefijo]`, `["bits", red, prefijo]` si sobran bits de equipo, o `None`."""
    try:
        red = ipaddress.IPv4Network(s)
    except ValueError:
        try:
            suelta = ipaddress.IPv4Network(s, strict=False)
        except ValueError:
            return None
        mascara = s.split("/")[1] if "/" in s else "32"
        if leer_prefijo(mascara) is None:
            return None
        return ["bits", int(suelta.network_address), suelta.prefixlen]
    mascara = s.split("/")[1] if "/" in s else "32"
    if leer_prefijo(mascara) is None:
        return None
    return [int(red.network_address), red.prefixlen]


def mascara_al_azar() -> str:
    p = rnd.randrange(33)
    forma = rnd.randrange(4)
    if forma == 0:
        return str(p)
    if forma == 1:
        return "0" + str(p)
    if forma == 2:
        return str(ipaddress.IPv4Network(f"0.0.0.0/{p}").netmask)
    if forma == 3:
        return mutar(str(ipaddress.IPv4Network(f"0.0.0.0/{p}").hostmask if rnd.random() < 0.5 else ipaddress.IPv4Network(f"0.0.0.0/{p}").netmask))
    return str(p)


def main() -> None:
    ips = []
    for _ in range(700):
        s = ip_al_azar()
        if rnd.random() < 0.6:
            s = mutar(s)
        ips.append([s, leer_ip(s)])
    for s in ["", "1.2.3", "1.2.3.4.5", "01.2.3.4", "1.2.3.04", "256.0.0.1", "0.0.0.0", "255.255.255.255", "1.2.3.4 ", " 1.2.3.4", "1..3.4", "1.2.3.4/24"]:
        ips.append([s, leer_ip(s)])

    prefijos = []
    for _ in range(500):
        s = mascara_al_azar()
        prefijos.append([s, leer_prefijo(s)])
    for s in ["", "33", "032", "-1", "/24", " 24", "24 ", "0.0.0.255", "255.255.255.255", "0.0.0.0", "255.0.255.0", "255.255.254.0", "00000000000024"]:
        prefijos.append([s, leer_prefijo(s)])

    # La red y el broadcast de una dirección con su prefijo, como `IPv4Interface`.
    redes = []
    for _ in range(500):
        ip = ip_al_azar()
        p = rnd.randrange(33)
        iface = ipaddress.IPv4Interface(f"{ip}/{p}")
        redes.append([ip, p, int(iface.network.network_address), int(iface.network.broadcast_address)])

    destinos = []
    for _ in range(500):
        ip = ip_al_azar()
        p = rnd.randrange(33)
        if rnd.random() < 0.5:
            ip = str(ipaddress.IPv4Interface(f"{ip}/{p}").network.network_address)
        s = f"{ip}/{mascara_al_azar() if rnd.random() < 0.3 else p}" if rnd.random() < 0.9 else ip
        if rnd.random() < 0.2:
            s = mutar(s)
        destinos.append([s, leer_red(s)])

    # Tablas de rutas al azar: gana la red de prefijo más largo que contiene el destino; si empatan, la primera.
    tablas = []
    for _ in range(300):
        base = ipaddress.IPv4Address(ip_al_azar())
        tabla = []
        for _ in range(rnd.randrange(1, 7)):
            p = rnd.choice([0, 8, 12, 16, 20, 23, 24, 25, 26, 28, 30, 32, rnd.randrange(33)])
            cerca = ipaddress.IPv4Address(int(base) ^ rnd.randrange(2 ** rnd.randrange(1, 33)))
            red = ipaddress.IPv4Interface(f"{cerca}/{p}").network
            tabla.append([int(red.network_address), red.prefixlen])
        destino = int(base) ^ rnd.randrange(2 ** rnd.randrange(1, 12))
        ganadora = None
        for k, (red, p) in enumerate(tabla):
            if ipaddress.IPv4Address(destino) in ipaddress.IPv4Network((red, p)):
                if ganadora is None or p > tabla[ganadora][1]:
                    ganadora = k
        tablas.append([tabla, destino, ganadora])

    datos = {
        "python": sys.version.split()[0],
        "ips": ips,
        "prefijos": prefijos,
        "redes": redes,
        "destinos": destinos,
        "tablas": tablas,
    }
    SALIDA.write_text(json.dumps(datos, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"{SALIDA.name}: {sum(len(v) for v in datos.values() if isinstance(v, list))} casos (Python {datos['python']})")


if __name__ == "__main__":
    main()
