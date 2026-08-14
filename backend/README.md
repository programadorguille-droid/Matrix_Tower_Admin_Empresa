# 🐍 Backend Python — Matrix Tower

Aquí viven los módulos de lógica pesada escritos en Python. Cada módulo se
conecta **directamente a PostgreSQL** (puerto `5432`) y comparte tablas con la
interfaz web (Next.js + Drizzle), de modo que todo se actualiza **en tiempo
real** sin duplicar datos.

## Conexión

```
dbname   = app_db
user     = postgres
password = postgres        (clave maestra de acceso: *240712)
host     = 127.0.0.1
port     = 5432
```

## Módulos

| Archivo | Tabla PostgreSQL | Módulo web equivalente |
| --- | --- | --- |
| `registro_empleados.py` | `registro_empleados` | Empleados 👥 |

### `registro_empleados.py`

Clase `RegistroEmpleados` con:
- `conectar()` → abre la conexión con `psycopg2`.
- `registrar_empleado(empresa_id, nombre, cargo, cedula)` → INSERT.
- `obtener_empleados_por_empresa(empresa_id)` → SELECT.
- `cerrar_conexion()` → cierra la conexión de forma segura.

Ejecutar:

```bash
pip install psycopg2-binary
python backend/registro_empleados.py
```

## Convención de la columna `mode`

Las tablas de negocio llevan una columna `mode` (`demo` | `real`) que separa el
**Modo Ejemplo** del **Modo Real**. La web la asigna automáticamente. Si un
módulo Python escribe y quiere respetar el aislamiento, puede incluir `mode`
en su INSERT; si no la incluye, el valor por defecto es `real`.
