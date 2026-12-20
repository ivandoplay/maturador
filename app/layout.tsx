import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Maturador OS",
  description: "Painel local de gerenciamento de sessões WhatsApp"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
