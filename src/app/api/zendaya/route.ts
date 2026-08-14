import { NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { getZendayaInsights, getZendayaGreeting, handleZendayaChat } from "@/lib/zendaya";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSession();
  if (!session) return Response.json({ error: "No autorizado" }, { status: 401 });

  const [insights, greeting] = await Promise.all([
    getZendayaInsights(session.mode),
    getZendayaGreeting(session.id, session.name, session.mode),
  ]);

  return Response.json({ insights, greeting });
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return Response.json({ error: "No autorizado" }, { status: 401 });

  const body = (await req.json().catch(() => null)) as { message?: string } | null;
  const message = String(body?.message ?? "").trim();
  if (!message) return Response.json({ error: "Mensaje vacío" }, { status: 400 });

  const result = await handleZendayaChat({
    userId: session.id,
    name: session.name,
    mode: session.mode,
    message,
  });

  return Response.json({ reply: result.reply });
}
