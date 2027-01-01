import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { GlobalBootstrap } from "@/components/shell/GlobalBootstrap";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Loop Alpha — Circular Economy & Sustainability Intelligence",
  description:
    "Transform everyday business documents into environmental intelligence, emissions inventories, financial savings and circular economy opportunities.",
  icons: [{ rel: "icon", url: "/brand/loop-alpha-lockup.png" }],
};

export const viewport: Viewport = {
  themeColor: "#064E50",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${jakarta.variable}`}>
      <body className="min-h-screen font-sans text-brand-ink antialiased">
        <GlobalBootstrap />
        {children}
      </body>
    </html>
  );
}
