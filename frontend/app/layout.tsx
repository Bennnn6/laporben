import "@fontsource-variable/instrument-sans";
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
import "@fontsource/tinos/latin-700-italic.css";
import "./globals.css";
import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: { default: "LaporBen", template: "%s | LaporBen" },
  description: "Pilih template atau buka file Word, lalu menulis langsung di kertasnya. Margin, nomor bab, daftar isi, dan sitasi dirapikan otomatis.",
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  // Papan ketik ponsel mengecilkan halaman, jadi alat menulis tetap terlihat.
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body className="font-sans">{children}</body>
    </html>
  );
}
