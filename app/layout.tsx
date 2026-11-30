import type { Metadata, Viewport } from "next";
import "@fontsource-variable/dm-sans";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import CustomScrollbar from "@/components/ui/CustomScrollbar";
import { ToastProvider } from "@/components/ui/ToastProvider";

export const metadata: Metadata = {
  title: "LinkFix — Servicio Técnico con Trazabilidad en Tiempo Real",
  description:
    "Plataforma profesional de gestión, diagnóstico, cotización y reparación de dispositivos con centros certificados.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body className="font-sans antialiased bg-background text-foreground selection:bg-primary/15 selection:text-primary overscroll-none">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          themes={["light", "paper", "ocean", "dark", "forest", "carbon"]}
        >
          <ToastProvider>
            {children}
            <CustomScrollbar />
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
