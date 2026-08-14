"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Badge, LiveDot } from "@/components/ui";

export type ShellUser = {
  id: number;
  name: string;
  role: string;
};

const NAV = [
  { href: "/dashboard", label: "Panel", icon: "📊" },
  { href: "/transactions", label: "Transacciones", icon: "💸" },
  { href: "/inventory", label: "Inventario", icon: "📦" },
  { href: "/invoices", label: "Facturación", icon: "🧾" },
  { href: "/accounting", label: "Contabilidad", icon: "🧮" },
  { href: "/employees", label: "Empleados", icon: "👥" },
  { href: "/audit", label: "Auditoría", icon: "📜" },
  { href: "/security", label: "Seguridad", icon: "🛡️" },
  { href: "/license", label: "Licencia", icon: "🔑" },
];

export function Shell({
  user,
  mode,
  children,
}: {
  user: ShellUser;
  mode: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [switching, setSwitching] = useState(false);
  const pathname = usePathname();
  const isDemo = mode === "demo";

  const current = NAV.find((n) => pathname === n.href || pathname.startsWith(n.href + "/"));

  async function switchMode(next: string) {
    if (switching || next === mode) return;
    setSwitching(true);
    try {
      await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "mode", mode: next }),
      });
      window.location.reload();
    } finally {
      setSwitching(false);
    }
  }

  async function logout() {
    await fetch("/api/auth", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "logout" }) });
    window.location.href = "/login";
  }

  return (
    <div className="min-h-screen">
      {/* Overlay móvil */}
      {open && (
        <div className="fixed inset-0 z-30 bg-slate-950/60 backdrop-blur-sm lg:hidden" onClick={() => setOpen(false)} />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-white/10 bg-[#0a0e1c]/95 backdrop-blur-xl transition-transform duration-300 lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex items-center gap-3 border-b border-white/10 px-5 py-4">
          <img src="/logo.png" alt="Matrix Tower" className="h-10 w-10 rounded-xl object-cover ring-1 ring-fuchsia-400/40" />
          <div className="min-w-0">
            <p className="gradient-text truncate text-lg font-extrabold leading-tight">Matrix Tower</p>
            <p className="text-[11px] text-slate-400">Software multinivel blindado</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {NAV.map((item) => {
            const active = pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className={cn(
                  "btn-float flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition",
                  active
                    ? "bg-brand-gradient-soft text-white ring-1 ring-fuchsia-400/30"
                    : "text-slate-400 hover:bg-white/5 hover:text-white",
                )}
              >
                <span className="text-lg">{item.icon}</span>
                <span className="truncate">{item.label}</span>
                {active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-fuchsia-400" />}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-gradient text-sm font-bold text-white">
              {user.name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-white">{user.name}</p>
              <p className="truncate text-xs capitalize text-slate-400">{user.role}</p>
            </div>
            <button
              onClick={logout}
              title="Cerrar sesión"
              className="btn-float flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-slate-300 hover:bg-rose-500/20 hover:text-rose-200"
            >
              ⏻
            </button>
          </div>
        </div>
      </aside>

      {/* Contenido */}
      <div className="flex min-h-screen flex-col lg:pl-64">
        {/* Barra superior */}
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-white/10 bg-[#0a0e1c]/80 px-4 py-3 backdrop-blur-xl sm:px-6">
          <button
            onClick={() => setOpen(true)}
            className="btn-float flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-white lg:hidden"
            aria-label="Abrir menú"
          >
            ☰
          </button>

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-white sm:text-base">{current?.label ?? "Matrix Tower"}</p>
            <p className="hidden items-center gap-1.5 text-[11px] text-slate-400 sm:flex">
              <LiveDot /> Conexión en tiempo real con PostgreSQL
            </p>
          </div>

          {/* Selector de modo */}
          <div className="flex items-center gap-1 rounded-full border border-white/10 bg-white/5 p-1">
            <button
              onClick={() => switchMode("demo")}
              disabled={switching}
              className={cn(
                "btn-float rounded-full px-3 py-1.5 text-xs font-semibold",
                isDemo ? "bg-brand-gradient text-white" : "text-slate-400 hover:text-white",
              )}
            >
              🧪 Ejemplo
            </button>
            <button
              onClick={() => switchMode("real")}
              disabled={switching}
              className={cn(
                "btn-float rounded-full px-3 py-1.5 text-xs font-semibold",
                !isDemo ? "bg-brand-gradient text-white" : "text-slate-400 hover:text-white",
              )}
            >
              🚀 Real
            </button>
          </div>

          <Badge tone={isDemo ? "warning" : "success"} className="hidden sm:inline-flex">
            {isDemo ? "MODO EJEMPLO" : "MODO REAL"}
          </Badge>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">{children}</main>

        <footer className="px-4 pb-4 text-center text-xs text-slate-600">
          Matrix Tower · Blindaje de 6 lados · IA Zendaya · PostgreSQL puerto 5432
        </footer>
      </div>
    </div>
  );
}
