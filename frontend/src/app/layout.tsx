import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nike D2C | Agentic E-Commerce Admin",
  description: "Admin-only Inventory Management, Prompt CRUD, Agentic JSON & MCP Platform",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-slate-950 text-slate-100 antialiased">{children}</body>
    </html>
  );
}
