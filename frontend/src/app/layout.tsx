import type { Metadata } from "next";
import { JetBrains_Mono } from "next/font/google";
import "./globals.css";

const jetbrainsMono = JetBrains_Mono({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Nike D2C | Agentic E-Commerce Admin",
  description: "Admin-only Inventory Management, Prompt CRUD, Agentic JSON & MCP Platform",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${jetbrainsMono.className} bg-black text-zinc-100 antialiased`}>{children}</body>
    </html>
  );
}
