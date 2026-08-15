import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Matrix Tower — Software Empresarial Multinivel",
  description:
    "Matrix Tower: plataforma empresarial multinivel blindada de 6 lados, con IA Zendaya, inventario, facturación, contabilidad y seguridad en tiempo real.",
  icons: {
    icon: "/fabicon.png",
    apple: "/fabicon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#ec4899",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
