import type { Metadata, Viewport } from "next";
import { Public_Sans, EB_Garamond } from "next/font/google";
import { Providers } from "@/components/layout/providers";
import { AppShell } from "@/components/layout/app-shell";
import "./globals.css";

const publicSans = Public_Sans({ variable: "--font-public-sans", subsets: ["latin"] });
const garamond = EB_Garamond({ variable: "--font-eb-garamond", subsets: ["latin"], weight: ["500", "600", "700"] });

export const metadata: Metadata = {
  title: { default: "BRCA · IIT Delhi", template: "%s · BRCA IIT Delhi" },
  description: "Board for Recreation and Creative Activities, IIT Delhi: competitions, standings, approvals, budgets and more (clickable prototype).",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F7F4EE" },
    { media: "(prefers-color-scheme: dark)", color: "#15101C" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${publicSans.variable} ${garamond.variable} antialiased`}>
      <body className="min-h-screen">
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}
