import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { ensureSeed } from "@/lib/seed";
import { Shell } from "@/components/Shell";
import { ZendayaChat } from "@/components/ZendayaChat";
import { LicenseGate } from "@/components/LicenseGate";
import { ToastProvider } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function PanelLayout({ children }: { children: ReactNode }) {
  await ensureSeed();
  const session = await getSession();
  if (!session) redirect("/login");

  return (
    <ToastProvider>
      <Shell
        user={{ id: session.id, name: session.name, role: session.role }}
        mode={session.mode}
      >
        {children}
      </Shell>
      <ZendayaChat />
      <LicenseGate />
    </ToastProvider>
  );
}
