"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Field, Input } from "@/components/ui";
import { cn } from "@/lib/utils";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"demo" | "real">("demo");
  const [error, setError] = useState("");
  const [hint, setHint] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setHint("");
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "login", email, password, mode }),
      });
      const data = await res.json();
      if (res.ok) {
        router.push("/dashboard");
        router.refresh();
      } else {
        setError(data.error ?? "No fue posible iniciar sesión.");
        setHint(data.hint ?? "");
      }
    } catch {
      setError("Error de conexión con el servidor.");
    } finally {
      setLoading(false);
    }
  }

  function fillDemo() {
    setEmail("admin@matrixtower.com");
    setPassword("*240712");
  }

  return (
    <main className="relative min-h-screen overflow-hidden">
      <div className="mx-auto grid min-h-screen max-w-6xl items-center gap-10 px-4 py-10 lg:grid-cols-2 lg:gap-16">
        {/* Panel de marca */}
        <div className="animate-fade-up hidden lg:block">
          <div className="flex items-center gap-4">
            <img src="/logo.png" alt="Matrix Tower" className="animate-floaty h-20 w-20 rounded-2xl object-cover ring-2 ring-fuchsia-400/40" />
            <div>
              <h1 className="gradient-text text-4xl font-extrabold leading-tight">Matrix Tower</h1>
              <p className="text-slate-400">Software empresarial multinivel</p>
            </div>
          </div>

          <p className="mt-6 max-w-md text-lg text-slate-300">
            Tu operación completa en <span className="font-semibold text-fuchsia-300">tiempo real</span>: transacciones,
            inventario, facturación, contabilidad y empleados.
          </p>

          <div className="mt-6 grid grid-cols-2 gap-3">
            {[
              { icon: "🛡️", text: "Blindaje de 6 lados" },
              { icon: "💜", text: "IA Zendaya que aprende" },
              { icon: "⚡", text: "Actualización en vivo" },
              { icon: "🔐", text: "PostgreSQL · puerto 5432" },
            ].map((f) => (
              <div key={f.text} className="glass flex items-center gap-2.5 rounded-xl px-3.5 py-3 text-sm text-slate-200">
                <span className="text-xl">{f.icon}</span>
                {f.text}
              </div>
            ))}
          </div>

          <div className="glass mt-6 flex items-center gap-3 rounded-2xl p-4">
            <img src="/zendaya.png" alt="Zendaya" className="h-12 w-12 rounded-full object-cover ring-2 ring-fuchsia-400/50" />
            <div>
              <p className="text-sm font-semibold text-white">Hola, soy Zendaya 👋</p>
              <p className="text-xs text-slate-400">Te acompañaré en cada módulo, aprenderé de ti y corregiré errores en tiempo real.</p>
            </div>
          </div>
        </div>

        {/* Formulario */}
        <div className="animate-fade-up mx-auto w-full max-w-md">
          <div className="glass-strong rounded-3xl p-6 sm:p-8">
            <div className="mb-6 flex items-center gap-3 lg:hidden">
              <img src="/logo.png" alt="Matrix Tower" className="h-12 w-12 rounded-xl object-cover ring-2 ring-fuchsia-400/40" />
              <div>
                <h1 className="gradient-text text-2xl font-extrabold">Matrix Tower</h1>
                <p className="text-xs text-slate-400">Acceso blindado</p>
              </div>
            </div>

            <h2 className="text-xl font-bold text-white">Bienvenido de vuelta</h2>
            <p className="mt-1 text-sm text-slate-400">Ingresa tus credenciales y elige tu modo de arranque.</p>

            {/* Selector de modo */}
            <div className="mt-5 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setMode("demo")}
                className={cn(
                  "btn-float rounded-2xl border p-4 text-left transition",
                  mode === "demo" ? "border-fuchsia-400/60 bg-fuchsia-500/10" : "border-white/10 bg-white/5 hover:bg-white/10",
                )}
              >
                <span className="text-2xl">🧪</span>
                <p className="mt-1 text-sm font-bold text-white">Modo Ejemplo</p>
                <p className="text-[11px] text-slate-400">Explora sin miedo con datos de prueba</p>
              </button>
              <button
                type="button"
                onClick={() => setMode("real")}
                className={cn(
                  "btn-float rounded-2xl border p-4 text-left transition",
                  mode === "real" ? "border-blue-400/60 bg-blue-500/10" : "border-white/10 bg-white/5 hover:bg-white/10",
                )}
              >
                <span className="text-2xl">🚀</span>
                <p className="mt-1 text-sm font-bold text-white">Modo Real</p>
                <p className="text-[11px] text-slate-400">Trabaja con tus datos reales en PostgreSQL</p>
              </button>
            </div>

            <form onSubmit={submit} className="mt-5 space-y-4">
              <Field label="Correo electrónico">
                <Input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@matrixtower.com"
                  autoComplete="username"
                />
              </Field>
              <Field label="Contraseña">
                <Input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="current-password"
                />
              </Field>

              {error && (
                <div className="rounded-xl border border-rose-400/40 bg-rose-500/10 px-4 py-3 text-sm">
                  <p className="font-semibold text-rose-200">⚠️ {error}</p>
                  {hint && <p className="mt-1 text-xs text-rose-300/90">💜 {hint}</p>}
                </div>
              )}

              <Button type="submit" size="lg" className="w-full" disabled={loading}>
                {loading ? "Verificando…" : `Entrar al ${mode === "demo" ? "Modo Ejemplo" : "Modo Real"}`}
              </Button>
            </form>

            <button onClick={fillDemo} className="btn-float mt-4 w-full text-center text-xs text-slate-400 hover:text-fuchsia-300">
              Rellenar credenciales de demostración (admin@matrixtower.com - *240712)
            </button>
          </div>

          <div className="mt-4 text-center text-xs text-slate-500">
            Para soporte: programadorguille@gmail.com | Tel: 0412-803-59.07
          </div>
          <div className="mt-2 text-center text-[10px] text-slate-500">
            © 2026 Matrix Tower - Todos los derechos reservados
          </div>

          <p className="mt-4 text-center text-xs text-slate-500">
            🛡️ Blindaje 100% seguro activo · Acceso auditado · IA Zendaya vigilando
          </p>
        </div>
      </div>
    </main>
  );
}