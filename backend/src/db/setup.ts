import path from "path";
import { migrate } from "drizzle-orm/node-postgres/migrator";

/**
 * Inicializa la base de datos automáticamente al arrancar el servidor:
 *   1. Crea todas las tablas (si no existen) usando las migraciones SQL.
 *   2. Siembra el usuario administrador y los datos del Modo Ejemplo.
 *
 * Es idempotente: puede ejecutarse en cada arranque sin riesgo (drizzle
 * registra las migraciones ya aplicadas y el seed solo corre si la tabla
 * de usuarios está vacía). Esto resuelve el error "relation does not exist"
 * cuando se despliega en hosting (Render, Railway, Vercel, etc.).
 */
export async function runDatabaseSetup(): Promise<void> {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.warn("[Matrix Tower] DATABASE_URL no está definida; se omite la creación de tablas.");
    return;
  }

  // Import dinámico para no fallar en entornos sin DATABASE_URL.
  const { db } = await import("@/db");

  try {
    await migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
    console.log("[Matrix Tower] ✓ Base de datos lista (tablas creadas/actualizadas).");
  } catch (err) {
    console.error(
      "[Matrix Tower] ✗ No se pudieron crear las tablas. Revisa DATABASE_URL y que PostgreSQL esté corriendo.",
      err,
    );
    throw err;
  }

  const { ensureSeed } = await import("@/lib/seed");
  await ensureSeed();
  console.log("[Matrix Tower] ✓ Datos iniciales listos (admin@matrixtower.com · *240712).");
}
