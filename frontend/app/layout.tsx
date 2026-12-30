import "@fontsource-variable/schibsted-grotesk";
import "@fontsource/arimo/latin-400.css";
import "@fontsource/arimo/latin-400-italic.css";
import "@fontsource/arimo/latin-700.css";
import "@fontsource/caladea/latin-400.css";
import "@fontsource/caladea/latin-700.css";
import "@fontsource/carlito/latin-400.css";
import "@fontsource/carlito/latin-700.css";
import "@fontsource/tinos/latin-400.css";
import "@fontsource/tinos/latin-400-italic.css";
import "@fontsource/tinos/latin-700.css";
import "./globals.css";
import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: { default: "LaporBen", template: "%s | LaporBen" },
  description: "Dari draf jadi laporan akademik & slide presentasi siap kirim.",
};

export const viewport: Viewport = { themeColor: "#1f458f" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body className="font-sans">{children}</body>
    </html>
  );
}
