# 🏢 Matrix Tower

Software empresarial **multinivel** con interfaz web en tiempo real, **blindaje de 6 lados**, IA **Zendaya** y dos modos de arranque (Ejemplo y Real).

> 📖 **¿Cómo instalarlo?** Lee **`COMO_INSTALAR.txt`** (guía paso a paso) o ejecuta el instalador automático:
> - Windows → doble clic en `instalar.bat`
> - Mac/Linux → `./instalar.sh`

## 🔐 Acceso

| Campo | Valor |
| --- | --- |
| Usuario administrador | `admin@matrixtower.com` |
| Contraseña maestra | `*240712` |
| Base de datos | PostgreSQL `127.0.0.1:5432/app_db` |
| Motor web | Next.js 16 (App Router) + Drizzle ORM |

## 🐍 Conexión desde tus módulos Python

Tus módulos de Python se conectan a la **misma** base de datos PostgreSQL (puerto `5432`) sin titubear:

```
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/app_db
```

Ejemplo con `psycopg2`:

```python
import psycopg2
conn = psycopg2.connect(
    host="127.0.0.1",
    port=5432,
    dbname="app_db",
    user="postgres",
    password="postgres",
)
```

> Las tablas de negocio (`transactions`, `products`, `invoices`, `invoice_items`, `accounts`, `journal_entries`, `employees`) llevan una columna `mode` (`demo` | `real`) que **separa el Modo Ejemplo del Modo Real**. Si tus módulos Python escriben, respeta ese campo para mantener el aislamiento.

## 🧪 Modos de arranque

- **Modo Ejemplo** (`demo`): datos de prueba precargados para explorar todos los módulos sin riesgo.
- **Modo Real** (`real`): entorno de trabajo real; todo se guarda directamente en PostgreSQL.

Se cambia desde la barra superior o en el login.

## 💜 IA Zendaya

- Aprende del usuario (nombre, empresa, preferencias) y lo recuerda en la base de datos.
- Ve en tiempo real inventario, ventas, facturas, contabilidad, empleados y seguridad.
- Detecta errores (stock bajo, facturas vencidas, asientos descuadrados) y sugiere cómo corregirlos.
- Si configuras `OPENAI_API_KEY` (o `ZENDAYA_API_KEY` + `OPENAI_BASE_URL` + `ZENDAYA_MODEL`), usa un LLM real; si no, opera con un cerebro local inteligente.

## 🛡️ Seguridad (blindaje de 6 lados)

Autenticación con `scrypt`, sesiones httpOnly, rate-limiting anti fuerza bruta, auditoría de accesos y eventos de seguridad en tiempo real.

## 🚀 Scripts

```bash
npx drizzle-kit push   # aplicar esquema
npm run build          # build de producción
npm run start          # servidor de producción
```
