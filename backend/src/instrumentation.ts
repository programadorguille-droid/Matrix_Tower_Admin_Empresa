/**
 * Next.js ejecuta `register()` automáticamente cada vez que arranca el
 * servidor (antes de atender peticiones). Aquí preparamos la base de datos
 * para que el programa funcione sin pasos manuales en cualquier hosting.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { runDatabaseSetup } = await import("./db/setup");
    try {
      await runDatabaseSetup();
    } catch (err) {
      console.error("[Matrix Tower] Error durante la inicialización:", err);
    }
  }
}
