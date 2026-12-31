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
import localFont from "next/font/local";

const jakarta = localFont({
  src: "../node_modules/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2",
  variable: "--font-jakarta",
  weight: "200 800",
});
const jetbrains = localFont({
  src: "../node_modules/@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2",
  variable: "--font-jetbrains",
  weight: "100 800",
  preload: false,
});

export const metadata: Metadata = {
  title: { default: "LaporBen: ketik poinnya, jadi laporan dan slide", template: "%s | LaporBen" },
  description:
    "Tulis sekali, unduh laporan Word dan slide PowerPoint berformat kampus. Margin, nomor bab, daftar isi, dan sitasi dirapikan otomatis. Gratis, tanpa akun.",
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  // Papan ketik ponsel mengecilkan halaman, jadi alat menulis tetap terlihat.
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${jakarta.variable} ${jetbrains.variable}`}>
      <body className="font-sans">{children}</body>
    </html>
  );
}
