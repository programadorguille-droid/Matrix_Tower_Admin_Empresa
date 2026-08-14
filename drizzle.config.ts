import "dotenv/config";
import { defineConfig } from "drizzle-kit";

// En Render (y en tu hosting) la base de datos se entrega por la variable
// de entorno DATABASE_URL. Localmente usamos el valor por defecto.
const url =
  process.env.DATABASE_URL ??
  "postgresql://postgres:postgres@127.0.0.1:5432/app_db";

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { url },
});
