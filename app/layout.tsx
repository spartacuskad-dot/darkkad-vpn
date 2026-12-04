import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DARK VPN — DarkKad-vpn",
  description: "Comptes VPN gratuits SSH, V2Ray, Trojan, Shadowsocks, WireGuard et OpenVPN, sans inscription.",
  manifest: "/manifest.json",
  viewport: "width=device-width, initial-scale=1, viewport-fit=cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
