#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Matrix Tower — Activador de licencia (quita la prueba de 30 días).

Este script:
  1. Valida la clave de licencia (integridad + vigencia + MAC).
  2. Actualiza la tabla `instalaciones` de PostgreSQL para dejar el
     programa LIBERADO (status "active" en la web), eliminando la
     limitación de los 30 días de prueba.

Uso:
    python activar_licencia.py "MT-XXXXXX-XXXXXX-…" [id_de_maquina_o_mac]

Variables de conexión (iguales a las de la web):
    MATRIX_DB_NAME / MATRIX_DB_USER / MATRIX_DB_PASSWORD
    MATRIX_DB_HOST / MATRIX_DB_PORT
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


def normalizar_mac(mac):
    return "".join(c for c in (mac or "").lower() if c in "0123456789abcdef")


def validar_clave(clave):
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
    if partes[4] and int(partes[4]) < int(time.time()):
        return None
    return {
        "cliente": partes[0],
        "email": partes[1],
        "mac": partes[2],
        "plan": partes[3],
        "expira": partes[4] or None,
    }


def main():
    if len(sys.argv) < 2:
        print('Uso: python activar_licencia.py "MT-XXXXXX-XXXXXX-…" [mac]')
        sys.exit(1)

    clave = sys.argv[1]
    maquina = sys.argv[2] if len(sys.argv) > 2 else ""

    datos = validar_clave(clave)
    if not datos:
        print("❌ Clave inválida o caducada. No se aplicó ningún cambio.")
        sys.exit(2)

    # Verificación de MAC (si la licencia está vinculada a una máquina)
    if datos["mac"] and normalizar_mac(maquina) != datos["mac"]:
        print("❌ El ID de máquina (MAC) no coincide con la licencia.")
        sys.exit(3)

    expira = time.strftime("%Y-%m-%d %H:%M:%S", time.localtime(int(datos["expira"]))) if datos["expira"] else None

    print("✅ Clave válida ->", datos["cliente"], "|", datos["plan"], "| MAC:", datos["mac"] or "libre")

    # 1) Intentar activar directamente en PostgreSQL (si psycopg2 está disponible)
    try:
        import psycopg2
        conn = psycopg2.connect(
            dbname=os.environ.get("MATRIX_DB_NAME", "app_db"),
            user=os.environ.get("MATRIX_DB_USER", "postgres"),
            password=os.environ.get("MATRIX_DB_PASSWORD", "postgres"),
            host=os.environ.get("MATRIX_DB_HOST", "127.0.0.1"),
            port=os.environ.get("MATRIX_DB_PORT", "5432"),
        )
        cur = conn.cursor()
        cur.execute(
            """
            UPDATE instalaciones
            SET machine_id = %s,
                license_key = %s,
                license_cliente = %s,
                license_plan = %s,
                license_mac = %s,
                license_expires_at = %s,
                activated_at = CURRENT_TIMESTAMP,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = (SELECT id FROM instalaciones LIMIT 1);
            """,
            (
                maquina or None,
                clave,
                datos["cliente"],
                datos["plan"],
                datos["mac"] or None,
                expira,
            ),
        )
        conn.commit()
        cur.close()
        conn.close()
        print("🔓 Programa LIBERADO: los 30 días de prueba fueron retirados.")
        print("   Recarga la interfaz web y verás 'Licencia activa'.")
        sys.exit(0)
    except ImportError:
        pass  # psycopg2 no instalado -> mostrar el SQL manual
    except Exception as error:
        print("⚠️ No se pudo escribir en PostgreSQL:", error)

    # 2) Fallback: imprimir el SQL para ejecutarlo manualmente
    print("\nEjecuta este SQL manualmente en PostgreSQL para activar:")
    print("--" * 30)
    print("UPDATE instalaciones SET")
    print("  machine_id = %s," % ("'%s'" % maquina if maquina else "NULL"))
    print("  license_key = '%s'," % clave.replace("'", ""))
    print("  license_cliente = '%s'," % datos["cliente"].replace("'", ""))
    print("  license_plan = '%s'," % datos["plan"])
    print("  license_mac = %s," % ("'%s'" % datos["mac"] if datos["mac"] else "NULL"))
    print("  license_expires_at = %s," % ("'%s'" % expira if expira else "NULL"))
    print("  activated_at = CURRENT_TIMESTAMP,")
    print("  updated_at = CURRENT_TIMESTAMP;")
    print("--" * 30)


if __name__ == "__main__":
    main()
