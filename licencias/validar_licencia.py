#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Matrix Tower — Validador de claves de licencia (offline).

Verifica la integridad (firma HMAC-SHA256) y la vigencia de una clave.
Uso:
    python validar_licencia.py "MT-XXXXXX-XXXXXX-…"
"""

import os
import sys
import time
import hmac
import hashlib
import base64


def leer_secreto():
    env = os.environ.get("MATRIX_LICENSE_SECRET")
    if env:
        return env.strip()
    ruta = os.path.join(os.path.dirname(os.path.abspath(__file__)), "secret.txt")
    if os.path.exists(ruta):
        with open(ruta, "r", encoding="utf-8") as f:
            return f.read().strip()
    raise SystemExit("No se encontró el secreto.")


SECRETO = leer_secreto()


def validar_clave(clave):
    try:
        limpia = clave.strip().replace(" ", "")
        if limpia.upper().startswith("MT-"):
            limpia = limpia[3:]
        unido = limpia.replace("-", "")
        if len(unido) < 20:
            return None

        firma = unido[-16:]
        b64 = unido[:-16]
        canonico = base64.b64decode(b64).decode("utf-8")

        esperado = hmac.new(SECRETO.encode(), canonico.encode(), hashlib.sha256).hexdigest()[:16]
        if not hmac.compare_digest(esperado.lower(), firma.lower()):
            return None

        partes = canonico.split("|")
        if len(partes) != 7:
            return None

        expira = partes[4]
        if expira and int(expira) < int(time.time()):
            return None

        return {
            "cliente": partes[0],
            "email": partes[1],
            "mac": partes[2],
            "plan": partes[3],
            "expira": expira,
            "emitida": partes[5],
        }
    except Exception:
        return None


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Uso: python validar_licencia.py \"MT-XXXXXX-XXXXXX-…\"")
        sys.exit(1)

    datos = validar_clave(sys.argv[1])
    if datos:
        print("✅ Clave VÁLIDA")
        print("   Cliente:", datos["cliente"] or "(sin nombre)")
        print("   Plan   :", datos["plan"])
        print("   MAC    :", datos["mac"] or "libre")
        print("   Expira :", time.strftime("%Y-%m-%d %H:%M", time.localtime(int(datos["expira"]))) if datos["expira"] else "perpetua")
    else:
        print("❌ Clave INVÁLIDA o caducada")
        sys.exit(2)
