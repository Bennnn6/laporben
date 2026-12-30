import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

/** Di HP, pratinjau slide berada di tab sendiri. */
async function showSlides(page: Page) {
  await expect(page.getByRole("navigation", { name: "Halaman" })).toBeVisible();
  const tab = page.getByRole("navigation", { name: "Tampilan" }).getByRole("button", { name: "Slide" });
  if (await tab.isVisible()) await tab.click();
}

const collectDownloads = (page: Page) => {
  const names: string[] = [];
  page.on("download", (download) => names.push(download.suggestedFilename()));
  return names;
};

test("contoh laporan dari halaman depan langsung bisa diunduh sebagai Word", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Lihat contoh jadi" }).click();
  await expect(page.getByText("Contoh data dimuat")).toBeVisible();
  const names = collectDownloads(page);
  await page.getByRole("button", { name: "Unduh Word", exact: true }).click();
  await expect.poll(() => names).toEqual([expect.stringMatching(/^Laporan_1234567890_.*\.docx$/)]);
});

test("editor laporan tidak memuat apa pun tentang slide", async ({ page }) => {
  await page.goto("/editor?contoh=1");
  await expect(page.getByText("Contoh data dimuat")).toBeVisible();
  await expect(page.locator(".slide-page")).toHaveCount(0);
  const steps = page.getByRole("navigation", { name: "Langkah" }).getByRole("button");
  await expect(steps).toHaveCount(5);
  await steps.nth(2).click();
  await expect(page.getByText(/Poin slide|di slide/)).toHaveCount(0);
});

test("slide punya halaman sendiri dan memakai isi laporan yang baru diketik", async ({ page }) => {
  await page.goto("/editor?contoh=1");
  await page.locator("#judul").fill("Judul yang baru saja diganti");
  await page.getByRole("link", { name: "Slide", exact: true }).click();
  await expect(page).toHaveURL(/\/editor\/slide$/);
  await showSlides(page);
  await expect(page.locator(".sheet .slide-page").first()).toContainText("Judul yang baru saja diganti");
  const names = collectDownloads(page);
  await page.getByRole("button", { name: "Unduh PowerPoint" }).click();
  await expect.poll(() => names).toEqual([expect.stringMatching(/^Slide_.*\.pptx$/)]);
});

test("pratinjau mengikuti bab yang dibuka", async ({ page, isMobile }) => {
  test.skip(isMobile, "Di HP, form dan pratinjau berada di tab terpisah");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/editor?contoh=1");
  await page.getByRole("navigation", { name: "Daftar bab" }).getByRole("button", { name: /Metodologi/ }).click();
  await expect(page.getByLabel(/^Judul Bab/)).toHaveValue("Metodologi");
  await expect(page.locator(".sheet-page").getByRole("heading", { name: /METODOLOGI/ })).toBeInViewport();
});

test("bab bisa dikeluarkan dari slide", async ({ page }) => {
  await page.goto("/editor/slide?contoh=1");
  const slides = page.locator(".sheet .slide-page");
  await expect(slides).toHaveCount(11);
  await page.getByRole("checkbox", { name: /Metodologi/i }).uncheck();
  await expect(slides).toHaveCount(9);
});

test("halaman slide mengarahkan ke laporan kalau isinya masih kosong", async ({ page }) => {
  await page.goto("/editor/slide");
  await showSlides(page);
  await page.getByRole("link", { name: "Isi laporan dulu" }).click();
  await expect(page.locator("#judul")).toBeVisible();
});

test("lembar di halaman depan bisa diganti antara draf dan hasil", async ({ page }) => {
  await page.goto("/");
  const draft = page.getByRole("button", { name: "Draf", exact: true });
  await expect(page.getByRole("button", { name: "Hasil", exact: true })).toHaveAttribute("aria-pressed", "true");
  await draft.click();
  await expect(draft).toHaveAttribute("aria-pressed", "true");
});

test("draf kosong diarahkan ke isian yang wajib", async ({ page }) => {
  await page.goto("/editor");
  await page.getByRole("button", { name: "Unduh Word", exact: true }).click();
  await expect(page.getByText("Judul belum diisi")).toBeVisible();
  await page.getByRole("button", { name: "Perbaiki" }).first().click();
  await expect(page.locator("#judul")).toBeFocused();
});

test("draf tetap ada setelah halaman dimuat ulang", async ({ page }) => {
  await page.goto("/editor");
  await page.locator("#judul").fill("Analisis Antena Yagi");
  await page.waitForTimeout(900);
  await page.reload();
  await expect(page.locator("#judul")).toHaveValue("Analisis Antena Yagi");
});

test("contoh data yang menimpa draf bisa diurungkan", async ({ page }) => {
  await page.goto("/editor");
  await page.locator("#judul").fill("Draf milik saya");
  await page.getByText("Buka", { exact: true }).click();
  const option = page.getByRole("button", { name: "Laporan praktikum", exact: true });
  expect((await option.boundingBox())!.x).toBeGreaterThanOrEqual(0);
  await option.click();
  await expect(page.locator("#judul")).toHaveValue(/Pengaruh Jarak/);
  await page.getByRole("button", { name: "Urungkan" }).click();
  await expect(page.locator("#judul")).toHaveValue("Draf milik saya");
});

test("kalimat yang diketik disorot di laporan", async ({ page, isMobile }) => {
  test.skip(isMobile, "Di HP, form dan pratinjau berada di tab terpisah");
  await page.goto("/editor");
  await page.getByRole("navigation", { name: "Langkah" }).getByRole("button").nth(2).click();
  await page.getByLabel("Isi paragraf").fill("Antena perlu diukur. Hasilnya berbeda.");
  const preview = page.getByRole("complementary", { name: "Pratinjau" });
  await expect(preview.locator(".marker")).toHaveText(["Hasilnya berbeda."]);
});

test("halaman tidak melebar ke samping", async ({ page }) => {
  for (const path of ["/", "/editor?contoh=1", "/editor/slide?contoh=1"]) {
    await page.goto(path);
    await page.waitForTimeout(500);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  }
});

test("memilih kalimat di slide membuka isiannya tanpa menggeser halaman", async ({ page }) => {
  await page.goto("/editor/slide?contoh=1");
  await showSlides(page);
  await page.locator(".slide-page").getByText("Regresi menghasilkan").click();
  await expect(page.locator("#analisis-1")).toBeFocused();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  const box = await page.locator("#analisis-1").boundingBox();
  expect(box!.x + box!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
});

test("isi panel form tidak keluar dari layar", async ({ page }) => {
  await page.goto("/editor?contoh=1");
  const steps = page.getByRole("navigation", { name: "Langkah" }).getByRole("button");
  for (let index = 0; index < 5; index += 1) {
    await steps.nth(index).click();
    const extra = await page
      .getByTestId("panel-form")
      .evaluate((panel) => panel.scrollWidth - panel.clientWidth);
    expect(extra, `langkah ${index + 1}`).toBe(0);
  }
});

test("teks slide judul berwarna putih", async ({ page }) => {
  await page.goto("/editor/slide?contoh=1");
  await expect(page.locator(".sheet .slide-page").first().getByText(/^Pengaruh Jarak/)).toHaveCSS(
    "color",
    "rgb(255, 255, 255)",
  );
});

test("mengganti desain mengubah pratinjau slide dan file PowerPoint", async ({ page }) => {
  await page.goto("/editor/slide?contoh=1");
  await expect(page.getByRole("radio")).toHaveCount(7);
  await page.getByRole("radio", { name: /Malam/ }).check();
  await expect(page.locator(".sheet .slide-page").nth(1)).toHaveCSS(
    "background-color",
    "rgb(16, 24, 43)",
  );
  await page.getByRole("button", { name: "Hijau" }).click();
  const request = page.waitForRequest("**/api/export/pptx");
  await page.getByRole("button", { name: "Unduh PowerPoint" }).click();
  expect((await request).postDataJSON().slides).toMatchObject({ theme: "malam", accent: "#1F6B4F" });
});

test("acak desain selalu memberi desain lain", async ({ page }) => {
  await page.goto("/editor/slide?contoh=1");
  await expect(page.getByRole("radio")).toHaveCount(7);
  let previous = "Akademik";
  for (let turn = 0; turn < 5; turn += 1) {
    await page.getByRole("button", { name: "Acak desain" }).click();
    await expect(page.getByRole("radio", { name: new RegExp(previous) })).not.toBeChecked();
    previous = (await page.locator("label:has(input[name=desain]:checked) .font-semibold").innerText()).trim();
  }
});

test("contoh KP Telkom University menampilkan lembar pengesahan", async ({ page, isMobile }) => {
  await page.goto("/editor?contoh=kp");
  if (isMobile) await page.getByRole("navigation", { name: "Tampilan" }).getByRole("button", { name: "Laporan" }).click();
  await expect(page.getByRole("heading", { name: "LEMBAR PENGESAHAN" })).toBeVisible();
  await expect(page.getByText("LAPORAN KERJA PRAKTIK", { exact: true })).toBeVisible();
});

test("draf kelompok Telkom memuat semua anggota di sampul", async ({ page, isMobile }) => {
  await page.goto("/editor");
  await page.getByRole("radio", { name: "Telkom University" }).check();
  await page.getByRole("radio", { name: /Tugas besar/ }).check();
  await expect(page.getByLabel("Universitas", { exact: true })).toHaveValue("Universitas Telkom");
  await page.getByLabel("Nama", { exact: true }).fill("Mahasiswa Satu");
  await page.getByRole("button", { name: "Tambah anggota" }).click();
  await expect(page.getByLabel("Nama anggota 2")).toBeFocused();
  await page.getByLabel("Nama anggota 2").fill("Mahasiswa Dua");
  await page.getByLabel("NIM anggota 2").fill("222");
  if (isMobile) await page.getByRole("navigation", { name: "Tampilan" }).getByRole("button", { name: "Laporan" }).click();
  await expect(page.getByText("TUGAS BESAR", { exact: true })).toBeVisible();
  await expect(page.locator(".sheet-page").getByText("Mahasiswa Dua", { exact: true })).toBeVisible();
});

test("tugas akhir meminta dua pembimbing dan tidak punya anggota kelompok", async ({ page, isMobile }) => {
  await page.goto("/editor");
  await page.getByRole("radio", { name: "Telkom University" }).check();
  await page.getByRole("radio", { name: /Tugas akhir/ }).check();
  await page.getByLabel("Pembimbing II", { exact: true }).fill("Nama Pembimbing Dua");
  await expect(page.getByRole("button", { name: "Tambah anggota" })).toHaveCount(0);
  if (isMobile) await page.getByRole("navigation", { name: "Tampilan" }).getByRole("button", { name: "Laporan" }).click();
  await expect(page.getByRole("heading", { name: "LEMBAR PERNYATAAN ORISINALITAS" })).toBeVisible();
  await expect(page.getByText("Nama Pembimbing Dua")).toBeVisible();
});

test("ganti jenis laporan tidak menghapus isi, dan bab baru bisa diurungkan", async ({ page }) => {
  await page.goto("/editor?contoh=1");
  await page.getByRole("radio", { name: "Telkom University" }).check();
  await page.getByRole("button", { name: "Ganti dengan bab kosong" }).click();
  await expect(page.getByRole("button", { name: "Ganti dengan bab kosong" })).toHaveCount(0);
  await page.getByRole("button", { name: "Urungkan" }).click();
  await expect(page.getByRole("button", { name: "Ganti dengan bab kosong" })).toBeVisible();
});

for (const type of ["Tugas besar", "Makalah atau tugas", "Laporan praktikum", "Capstone Design", "Kerja praktik", "Tugas akhir"]) {
  test(`${type} Telkom bisa diunduh`, async ({ page }) => {
    await page.goto("/editor?contoh=tubes");
    await expect(page.getByText("Contoh data dimuat")).toBeVisible();
    await page.getByRole("radio", { name: new RegExp(type) }).check();
    const names = collectDownloads(page);
    await page.getByRole("button", { name: "Unduh Word", exact: true }).click();
    await expect.poll(() => names.length).toBe(1);
  });
}

test("pratinjau laporan bisa digulir dengan keyboard", async ({ page, isMobile }) => {
  test.skip(isMobile, "HP tidak memakai keyboard");
  await page.goto("/editor?contoh=tubes");
  const pane = page.getByRole("region", { name: "Pratinjau laporan" });
  await pane.focus();
  await page.keyboard.press("End");
  await expect.poll(() => pane.evaluate((node) => node.scrollTop)).toBeGreaterThan(500);
});

test("dokumen CD menampilkan tabel pengesahan, revisi, dan sub-subbab", async ({ page, isMobile }) => {
  await page.goto("/editor?contoh=capstone");
  await page.getByRole("navigation", { name: "Langkah" }).getByRole("button").nth(1).click();
  await page.getByRole("button", { name: "Tambah revisi" }).click();
  await page.getByLabel("Masukan").last().fill("Diagram blok kurang jelas");
  if (isMobile) await page.getByRole("navigation", { name: "Tampilan" }).getByRole("button", { name: "Laporan" }).click();
  const report = page.locator(".sheet-page");
  await expect(report.getByText("DOKUMEN CD-3")).toBeVisible();
  await expect(report.getByRole("heading", { name: "Lembar Pengesahan Dokumen" })).toBeVisible();
  await expect(report.getByText("Diagram blok kurang jelas")).toBeVisible();
  await expect(report.getByRole("heading", { name: "3.2.1 Perangkat Keras" })).toBeVisible();
});

test("ganti dokumen CD mengganti susunan bab yang masih kosong", async ({ page }) => {
  await page.goto("/editor");
  await page.getByRole("radio", { name: "Telkom University" }).check();
  await page.getByRole("radio", { name: /Capstone Design/ }).check();
  await page.getByLabel("Dokumen yang dibuat").selectOption("CD-5");
  await page.getByRole("navigation", { name: "Langkah" }).getByRole("button").nth(2).click();
  await expect(page.getByLabel("Judul Bagian 1")).toHaveValue("Skema Pengujian Sistem");
});

test("logo yang diunggah dipakai lagi setelah draf dikosongkan", async ({ page }) => {
  await page.goto("/editor");
  await page.getByLabel("Pilih logo").setInputFiles("public/contoh-grafik.png");
  await expect(page.getByLabel("Ganti gambar")).toHaveCount(1);
  await page.locator("#judul").fill("Draf pertama");
  await page.getByRole("navigation", { name: "Langkah" }).getByRole("button").nth(4).click();
  await page.getByRole("button", { name: "Kosongkan draf" }).click();
  await page.getByRole("navigation", { name: "Langkah" }).getByRole("button").first().click();
  await expect(page.locator("#judul")).toHaveValue("");
  await expect(page.getByLabel("Ganti gambar")).toHaveCount(1);
});

test("seluruh teks bisa ditempel sekaligus dan diurungkan", async ({ page }) => {
  await page.goto("/editor");
  await page.getByRole("radio", { name: "Telkom University" }).check();
  await page.getByRole("radio", { name: /Tugas besar/ }).check();
  await page.getByRole("navigation", { name: "Langkah" }).getByRole("button").nth(2).click();
  await expect(page.getByLabel("Isi paragraf").first()).toHaveAttribute("placeholder", /\S/);
  await page.getByRole("button", { name: "Tempel semua isi sekaligus" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("button", { name: "Masukkan ke laporan" })).toBeDisabled();
  await dialog.getByLabel("Teks laporan").fill(
    "BAB I PENDAHULUAN\n1.1 Latar Belakang\nSuhu perlu dijaga.\nBAB IV HASIL DAN ANALISIS\n4.1 Hasil\nTabel 4.1 Suhu\nTitik\tSuhu\n1\t24,3",
  );
  await expect(dialog.getByText("1 paragraf")).toBeVisible();
  await expect(dialog.getByText("1 tabel")).toBeVisible();
  await dialog.getByRole("button", { name: "Masukkan ke laporan" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByLabel("Isi paragraf").first()).toHaveValue("Suhu perlu dijaga.");
  await page.getByRole("button", { name: "Urungkan" }).click();
  await expect(page.getByLabel("Isi paragraf").first()).toHaveValue("");
});

test("identitas diingat untuk laporan berikutnya, tetapi contoh data tidak", async ({ page }) => {
  await page.goto("/editor");
  await page.getByRole("radio", { name: "Telkom University" }).check();
  await page.getByLabel("Nama", { exact: true }).fill("Mahasiswa Satu");
  await page.getByLabel("Program studi").fill("S1 Teknik Telekomunikasi");
  await expect(page.getByLabel("Fakultas")).toHaveValue("Fakultas Teknik Elektro");
  await page.getByText("Buka", { exact: true }).click();
  await page.getByRole("button", { name: "Laporan praktikum", exact: true }).click();
  await expect(page.getByLabel("Nama", { exact: true })).not.toHaveValue("Mahasiswa Satu");
  await page.getByRole("navigation", { name: "Langkah" }).getByRole("button").nth(4).click();
  await page.getByRole("button", { name: "Kosongkan draf" }).click();
  await page.getByRole("navigation", { name: "Langkah" }).getByRole("button").first().click();
  await expect(page.getByLabel("Nama", { exact: true })).toHaveValue("Mahasiswa Satu");
  await expect(page.getByLabel("Fakultas")).toHaveValue("Fakultas Teknik Elektro");
  await expect(page.getByRole("radio", { name: "Telkom University" })).toBeChecked();
});

test("rumus yang diketik tampil di pratinjau dengan nomor bab", async ({ page, isMobile }) => {
  await page.goto("/editor");
  await page.getByRole("radio", { name: "Telkom University" }).check();
  await page.getByRole("radio", { name: /Tugas besar/ }).check();
  await page.getByRole("navigation", { name: "Langkah" }).getByRole("button").nth(2).click();
  await page.getByRole("button", { name: "Rumus", exact: true }).first().click();
  await page.getByRole("textbox", { name: /^Rumus/ }).fill("S = K / (1 + r)^n");
  await expect(page.locator("math mfrac").first()).toBeVisible();
  if (isMobile) await page.getByRole("navigation", { name: "Tampilan" }).getByRole("button", { name: "Laporan" }).click();
  await expect(page.locator(".sheet-page").getByText("(1.1)")).toBeVisible();
});

/** Laporan Word yang dibuat server dari data contoh, untuk dibuka lagi di editor. */
async function wordFile(page: Page, sample: string) {
  const draft = JSON.parse(readFileSync(`public/${sample}.json`, "utf8"));
  const response = await page.request.post("http://localhost:8000/api/export/docx", { data: draft });
  expect(response.ok()).toBeTruthy();
  return { name: "Laporan saya.docx", mimeType: "application/octet-stream", buffer: await response.body() };
}

test("laporan Word bisa dibuka, diedit, dan diunduh lagi", async ({ page }) => {
  await page.goto("/editor");
  await page.getByRole("button", { name: "Buka file Word" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel(/Pilih file/).setInputFiles(await wordFile(page, "contoh-tubes"));
  await expect(dialog.getByText("Tugas besar", { exact: true })).toBeVisible();
  await expect(dialog.getByText(/Mahasiswa Satu, Mahasiswa Dua/)).toBeVisible();
  await expect(dialog.getByText(/2 gambar, \d pustaka, logo/)).toBeVisible();
  await dialog.getByRole("button", { name: "Edit laporan ini" }).click();
  await expect(dialog).toBeHidden();

  const first = page.getByLabel("Isi paragraf").first();
  await expect(first).toHaveValue(/^Jaringan WiFi/);
  await first.fill("Kalimat yang sudah diedit.");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Unduh Word" }).click();
  expect((await download).suggestedFilename()).toMatch(/\.docx$/);
});

test("rumus, tabel, dan sitasi tetap tersambung setelah file Word dibuka", async ({ page }) => {
  await page.goto("/editor?buka=word");
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel(/Pilih file/).setInputFiles(await wordFile(page, "contoh-tubes"));
  await dialog.getByRole("button", { name: "Edit laporan ini" }).click();
  await page.getByRole("button", { name: /^Lanjut ke bab berikutnya: Dasar Teori/ }).click();
  await expect(page.getByRole("textbox", { name: /^Rumus/ })).toHaveValue(/P_\{r\}/);
  await expect(page.getByLabel("Isi paragraf").nth(1)).toHaveValue(/\[@pustaka-1\]/);
  await expect(page.locator(".sheet-page math").first()).toBeAttached();
  await page.getByRole("navigation", { name: "Langkah" }).getByRole("button").nth(3).click();
  await expect(page.getByText(/^Rappaport|Rappaport/).first()).toBeVisible();
});

test("file yang bukan Word ditolak tanpa mengubah draf", async ({ page }) => {
  await page.goto("/editor");
  await page.locator("#judul").fill("Draf saya");
  await page.getByText("Buka", { exact: true }).click();
  await page.getByRole("button", { name: "File Word (.docx)" }).click();
  const input = page.getByRole("dialog").getByLabel(/Pilih file/);
  await input.setInputFiles({ name: "a.docx", mimeType: "", buffer: Buffer.from("bukan zip") });
  await expect(page.getByRole("alert").filter({ hasText: "bukan file Word" })).toBeVisible();
  await input.setInputFiles({ name: "lama.doc", mimeType: "", buffer: Buffer.from("x") });
  await expect(page.getByRole("alert").filter({ hasText: "simpan sebagai .docx" })).toBeVisible();
  await page.getByRole("button", { name: "Tutup", exact: true }).click();
  await expect(page.locator("#judul")).toHaveValue("Draf saya");
});
