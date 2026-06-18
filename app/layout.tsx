import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { AppShell } from "@/components/app-shell";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Recoov — Recouvrement amiable",
  description: "Pilotez vos relances et votre DSO. Recouvrement amiable pour PME.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Mode démo : bandeau « aucun envoi réel » visible par défaut.
  // Désactivable explicitement via DEMO_MODE=false.
  const demoMode = process.env.DEMO_MODE !== "false";

  return (
    <html
      lang="fr"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <AppShell demoMode={demoMode}>{children}</AppShell>
      </body>
    </html>
  );
}
