import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { db } from "@/lib/store";

export const metadata: Metadata = { title: "Kept: Medicaid coverage retention agent", description: "The texting agent that keeps patients covered under Medicaid work requirements." };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans">
        <header className="border-b border-stone-200 bg-white">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
            <Link href="/" className="flex items-center gap-2">
              <span className="grid h-7 w-7 place-items-center rounded-md bg-emerald-700 text-sm font-bold text-white">K</span>
              <span className="text-lg font-semibold tracking-tight">Kept</span>
            </Link>
            <div className="text-right text-sm">
              <div className="font-medium">{db.org.name}</div>
              <div className="text-stone-500">{db.org.type}</div>
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-6 py-8">{children}</main>
      </body>
    </html>
  );
}
