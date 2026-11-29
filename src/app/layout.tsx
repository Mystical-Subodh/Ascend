import type { Metadata } from "next";

import { HudShell } from "@/components/HudShell";

import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "ASCEND · Command Hub",
    template: "%s · ASCEND",
  },
  description:
    "ASCEND is a Solo Leveling-inspired career operating system for diagnostics, growth quests, and roadmap execution.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        <div className="hud-backdrop" aria-hidden="true">
          <span className="hud-backdrop-grid" />
          <span className="hud-backdrop-glow hud-backdrop-glow-violet" />
          <span className="hud-backdrop-glow hud-backdrop-glow-cyan" />
        </div>
        <HudShell>{children}</HudShell>
      </body>
    </html>
  );
}
