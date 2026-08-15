# 🔑 Licencias de Matrix Tower

Carpeta con los **scripts de licencias** (independientes de la interfaz web,
pero con el mismo algoritmo, así que se integran sin problemas).

## Qué hace cada script

| Archivo | Función |
| --- | --- |
| `generar_licencia.py` | Genera una **clave personalizada** (única, no repetitiva) para un cliente. |
| `validar_licencia.py` | Valida una clave **offline** (firma + vigencia). |
| `activar_licencia.py` | **Quita los 30 días** de prueba y libera el programa (escribe en PostgreSQL). |

> ⚠️ `secret.txt` contiene la clave secreta que firma las licencias.
> Guárdala en un lugar seguro y no la compartas. Es lo que hace que nadie
> pueda falsificar una licencia.

## Requisitos

```bash
pip install psycopg2-binary   # solo lo necesita activar_licencia.py
```

## Uso

### 1. Generar una clave personalizada

```bash
python licencias/generar_licencia.py "Ana Martínez" empresarial "" 0 "ana@correo.com"
```

| Argumento | Ejemplo | Descripción |
| --- | --- | --- |
| 1 | "Ana Martínez" | Nombre del cliente (queda dentro de la clave) |
| 2 | empresarial | Plan: `empresarial`, `premium`, `distribuidor` |
| 3 | "" | MAC a vincular (vacío = libre, funciona en cualquier máquina) |
| 4 | 0 | Días de vigencia (0 = **perpetua**; 30, 90, 365…) |
| 5 | ana@correo.com | Correo (opcional) |

La clave sale con formato `MT-XXXXXX-XXXXXX-XXXXXX-…`. Cada vez que la generes
será **distinta** (usa un nonce aleatorio), aunque sea para el mismo cliente.

### 2. Vincular a una máquina (MAC)

```bash
python licencias/generar_licencia.py "Carlos Ríos" premium "AA:BB:CC:DD:EE:FF" 0
```

Con la MAC vinculada, la clave **solo funcionará en esa máquina**. El cliente
debe activar usando ese mismo ID de máquina (MAC).

### 3. Validar (offline)

```bash
python licencias/validar_licencia.py "MT-XXXXXX-XXXXXX-…"
```

### 4. Quitar los 30 días y liberar el programa

```bash
python licencias/activar_licencia.py "MT-XXXXXX-XXXXXX-…" "AA:BB:CC:DD:EE:FF"
```

Esto actualiza la tabla `instalaciones` y la web pasa a mostrar **"Licencia
activa"** de inmediato (la prueba de 30 días queda retirada).

## Igual que la web

Estos scripts usan el **mismo** secreto y el **mismo** algoritmo que el módulo
"Licencia" de la interfaz web (`src/lib/license.ts`). Por eso:

- Una clave generada en Python se activa desde la web y viceversa.
- La activación por MAC y la vigencia se validan igual en ambos lados.

## Prueba de 30 días

- La prueba comienza automáticamente en la primera instalación.
- La web muestra un contador de días restantes.
- Al vencer, el programa pide una clave (pantalla de activación).
- Con `activar_licencia.py` (o desde la web) se retira la prueba y queda liberado.
