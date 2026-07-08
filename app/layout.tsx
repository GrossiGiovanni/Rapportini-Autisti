import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Rapportini Autisti · EUROSARDA",
    template: "%s · Rapportini EUROSARDA",
  },
  description:
    "Gestione digitale dei rapportini giornalieri degli autisti EUROSARDA",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="it">
      <body>{children}</body>
    </html>
  );
}
