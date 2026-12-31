/**
 * Buat gambar pratinjau tautan dan tangkapan layar README.
 * Jalankan web dan API lokal dulu, lalu: node scripts/gambar.mjs
 */
import { readFileSync } from "node:fs";
import { chromium, devices } from "@playwright/test";

const WEB = "http://localhost:3000";
const DOCS = "../docs/gambar";
const data = (path, type) => `data:${type};base64,${readFileSync(path).toString("base64")}`;
const picture = (name) => data(`public/contoh/${name}.webp`, "image/webp");
const font = data(
  "node_modules/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2",
  "font/woff2",
);

const CARD = `<style>
  @font-face { font-family: Jakarta; src: url(${font}); font-weight: 200 800 }
  * { margin: 0; box-sizing: border-box }
  body { width: 1200px; height: 630px; overflow: hidden; position: relative; background: #f1f5f9;
    color: #0f172a; font-family: Jakarta }
  .text { position: absolute; left: 64px; top: 64px; bottom: 64px; width: 500px; display: flex;
    flex-direction: column }
  b { font-size: 34px; letter-spacing: -.02em }
  h1 { margin-top: auto; font-size: 62px; line-height: 1.08; letter-spacing: -.035em }
  p { margin-top: 24px; font-size: 27px; line-height: 1.4; color: #475569 }
  .url { margin-top: auto; color: #047857; font-weight: 700 }
  img { position: absolute; box-shadow: 0 0 0 1px #cbd5e1, 0 24px 48px -20px rgb(15 23 42 / .4) }
</style>
<div class="text"><b>LaporBen</b><h1>Ketik poinnya, jadi laporan dan slide.</h1>
<p>Word dan PowerPoint berformat kampus. Gratis, tanpa akun.</p><p class="url">laporben.vercel.app</p></div>
<img src="${picture("hasil")}" style="left: 640px; top: 48px; width: 440px">
<img src="${picture("slide-judul")}" style="left: 760px; top: 372px; width: 400px">`;

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });

const card = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await card.setContent(CARD);
await card.evaluate(() => document.fonts.ready);
await card.screenshot({ path: "app/opengraph-image.png" });

async function shoot(name, path, options, prepare) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  await page.goto(WEB + path);
  await page.waitForLoadState("networkidle");
  const close = page.getByRole("button", { name: "Tutup pemberitahuan" });
  if (await close.count()) await close.click();
  await prepare?.(page);
  // Tunggu guliran halus selesai.
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${DOCS}/${name}.png` });
  await context.close();
}

const desktop = { viewport: { width: 1440, height: 900 } };
const phone = { ...devices["Pixel 7"], deviceScaleFactor: 2 };
await shoot("editor", "/editor?contoh=tubes", desktop, (page) =>
  page.getByRole("button", { name: /Dasar Teori/ }).first().click(),
);
await shoot("slide", "/editor/slide?contoh=tubes", desktop);
await shoot("hp", "/editor?contoh=tubes", phone);
await browser.close();
