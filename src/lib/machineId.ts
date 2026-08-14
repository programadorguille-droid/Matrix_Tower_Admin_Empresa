// Identificador de máquina estable por navegador (huella local).
// Se usa para vincular licencias por "MAC" y para mostrar al cliente
// su ID de máquina al activar el programa.

export function getMachineId(): string {
  if (typeof window === "undefined") return "";
  try {
    const stored = localStorage.getItem("mt_machine_id");
    if (stored) return stored;
    const seed = [
      navigator.userAgent,
      navigator.language,
      String(screen.width),
      String(screen.height),
      String(screen.colorDepth),
      Intl.DateTimeFormat().resolvedOptions().timeZone,
    ].join("|");
    let h = 0;
    for (let i = 0; i < seed.length; i++) {
      h = (h << 5) - h + seed.charCodeAt(i);
      h |= 0;
    }
    const id =
      "MT-" +
      Math.abs(h).toString(16).toUpperCase().padStart(8, "0") +
      "-" +
      Date.now().toString(36).toUpperCase();
    localStorage.setItem("mt_machine_id", id);
    return id;
  } catch {
    return "MT-DEMO";
  }
}
