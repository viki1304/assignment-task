import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Pastebin Lite",
  description: "Share text with a link that can expire.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header>
          <a href="/">Pastebin Lite</a>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
