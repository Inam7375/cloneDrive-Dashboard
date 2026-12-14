import type { Metadata } from "next";
import { headers } from "next/headers";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ride Dashboard",
  robots: { index: false, follow: false },
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  await headers(); // per-request rendering, so the CSP nonce from src/proxy.ts reaches every script
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
