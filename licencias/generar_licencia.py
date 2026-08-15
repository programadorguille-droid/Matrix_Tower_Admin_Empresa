#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Matrix Tower — Generador de claves de licencia personalizadas.

Cada clave es ÚNICA y PERSONAL: incluye el nombre del cliente, el plan, un
nonce aleatorio y (opcionalmente) una MAC vinculada. Aunque generes dos veces
para el mismo cliente, las claves serán distintas.

Uso:
    python generar_licencia.py "Nombre Cliente" [plan] [mac] [dias] [email]

    - plan:  empresarial | premium | distribuidor  (por defecto: empresarial)
    - mac:   dirección MAC a vincular (opcional; "libre" si se omite)
    - dias:  0 o vacío = perpetua; cualquier número = días de vigencia
    - email: correo del cliente (opcional)

El algoritmo es idéntico al de la interfaz web, por lo que las claves
generadas aquí se pueden activar desde el módulo "Licencia" de la web.
"""

import os
import sys
import time
import hmac
import hashlib
import base64
import secrets


def leer_secreto():
    env = os.environ.get("MATRIX_LICENSE_SECRET")
    if env:
        return env.strip()
    ruta = os.path.join(os.path.dirname(os.path.abspath(__file__)), "secret.txt")
    if os.path.exists(ruta):
        with open(ruta, "r", encoding="utf-8") as f:
            return f.read().strip()
    raise SystemExit(
        "No se encontró el secreto. Define MATRIX_LICENSE_SECRET "
        "o crea el archivo licencias/secret.txt"
    )


SECRETO = leer_secreto()


def normalizar_mac(mac):
    return "".join(c for c in (mac or "").lower() if c in "0123456789abcdef")


def sanitizar(v):
    return (v or "").replace("\n", " ").replace("\r", " ").replace("|", " ").strip()


def generar_clave(cliente, email="", mac="", plan="empresarial", dias=None):
    cliente = sanitizar(cliente)
    email = sanitizar(email)
    plan = sanitizar(plan) or "empresarial"
    mac = normalizar_mac(mac) if mac else ""

    expira = str(int(time.time() + dias * 86400)) if dias else ""
    emitida = str(int(time.time()))
    nonce = secrets.token_hex(8)

    partes = [cliente, email, mac, plan, expira, emitida, nonce]
    canonico = "|".join(partes)

    firma = hmac.new(SECRETO.encode(), canonico.encode(), hashlib.sha256).hexdigest()[:16]
    b64 = base64.b64encode(canonico.encode()).decode()
    crudo = b64 + firma

    clave = "MT-" + "-".join(crudo[i:i + 6] for i in range(0, len(crudo), 6))
    return clave, partes


if __name__ == "__main__":
    cliente = sys.argv[1] if len(sys.argv) > 1 else "Cliente Ejemplo"
    plan = sys.argv[2] if len(sys.argv) > 2 else "empresarial"
    mac = sys.argv[3] if len(sys.argv) > 3 else ""
    dias_arg = sys.argv[4] if len(sys.argv) > 4 else "0"
    email = sys.argv[5] if len(sys.argv) > 5 else ""

    try:
        dias = int(dias_arg) if int(dias_arg) > 0 else None
    except ValueError:
        dias = None

    clave, partes = generar_clave(cliente, email, mac, plan, dias)

    print("=" * 64)
    print("CLAVE DE LICENCIA PERSONALIZADA (Matrix Tower):")
    print(clave)
    print("=" * 64)
    print("Cliente :", partes[0] or "(sin nombre)")
    print("Email   :", partes[1] or "(sin correo)")
    print("Plan    :", partes[3])
    print("MAC     :", partes[2] or "libre (funciona en cualquier máquina)")
    print("Expira  :", time.strftime("%Y-%m-%d %H:%M", time.localtime(int(partes[4]))) if partes[4] else "perpetua")
    print("=" * 64)
