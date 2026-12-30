import { expect, test } from "@playwright/test";

test("contoh data bisa langsung diunduh sebagai Word dan PowerPoint", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Coba dengan contoh data" }).click();
  await expect(page.getByText("Contoh data dimuat")).toBeVisible();

  const names: string[] = [];
  page.on("download", (download) => names.push(download.suggestedFilename()));
  await page.getByRole("button", { name: "Unduh keduanya" }).click();
  await expect.poll(() => names.sort()).toEqual([
    expect.stringMatching(/^Laporan_1234567890_.*\.docx$/),
    expect.stringMatching(/^Slide_1234567890_.*\.pptx$/),
  ]);
});

test("draf kosong diarahkan ke isian yang wajib", async ({ page }) => {
  await page.goto("/editor");
  await page.getByRole("button", { name: "Unduh keduanya" }).click();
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
  await page.getByText("Isi contoh data").click();
  const option = page.getByRole("button", { name: "Laporan praktikum", exact: true });
  expect((await option.boundingBox())!.x).toBeGreaterThanOrEqual(0);
  await option.click();
  await expect(page.locator("#judul")).toHaveValue(/Pengaruh Jarak/);
  await page.getByRole("button", { name: "Urungkan" }).click();
  await expect(page.locator("#judul")).toHaveValue("Draf milik saya");
});

test("kalimat yang diketik disorot di laporan dan slide", async ({ page, isMobile }) => {
  test.skip(isMobile, "Di HP, form dan pratinjau berada di tab terpisah");
  await page.goto("/editor");
  await page.getByRole("button", { name: /Isi bab/ }).click();
  await page.getByLabel("Isi paragraf").fill("Antena perlu diukur. Hasilnya berbeda.");
  const preview = page.getByRole("complementary", { name: "Pratinjau" });
  await expect(preview.locator(".marker")).toHaveText(["Hasilnya berbeda.", "Hasilnya berbeda"]);
});

test("halaman tidak melebar ke samping", async ({ page }) => {
  for (const path of ["/", "/editor?contoh=1"]) {
    await page.goto(path);
    await page.waitForTimeout(500);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  }
});

test("memilih kalimat di slide membuka isiannya tanpa menggeser halaman", async ({ page, isMobile }) => {
  await page.goto("/editor?contoh=1");
  if (isMobile) await page.getByRole("button", { name: "Slide", exact: true }).click();
  await page.locator(".slide-page").getByText("Regresi menghasilkan").click();
  await expect(page.locator("#analisis-1")).toBeFocused();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  const box = await page.locator("#analisis-1").boundingBox();
  expect(box!.x + box!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
});

test("isi panel form tidak keluar dari layar", async ({ page }) => {
  await page.goto("/editor?contoh=1");
  const steps = page.getByRole("navigation", { name: "Langkah" }).getByRole("button");
  for (let index = 0; index < 6; index += 1) {
    await steps.nth(index).click();
    const extra = await page
      .getByTestId("panel-form")
      .evaluate((panel) => panel.scrollWidth - panel.clientWidth);
    expect(extra, `langkah ${index + 1}`).toBe(0);
  }
});

test("teks slide judul berwarna putih", async ({ page, isMobile }) => {
  await page.goto("/editor?contoh=1");
  if (isMobile) await page.getByRole("button", { name: "Slide", exact: true }).click();
  await expect(page.locator(".slide-page").first().getByText(/^Pengaruh Jarak/)).toHaveCSS(
    "color",
    "rgb(255, 255, 255)",
  );
});

test("mengganti desain mengubah pratinjau slide dan file PowerPoint", async ({ page }) => {
  await page.goto("/editor?contoh=1");
  const steps = page.getByRole("navigation", { name: "Langkah" }).getByRole("button");
  await steps.nth(4).click();
  await expect(page.getByRole("radio")).toHaveCount(7);
  await page.getByRole("radio", { name: /Malam/ }).check();
  await expect(page.locator(".sheet .slide-page").nth(1)).toHaveCSS(
    "background-color",
    "rgb(16, 24, 43)",
  );
  await page.getByRole("button", { name: "Hijau" }).click();
  const request = page.waitForRequest("**/api/export/pptx");
  await page.getByRole("button", { name: "Unduh keduanya" }).click();
  expect((await request).postDataJSON().slides).toEqual({ enabled: true, theme: "malam", accent: "#1F6B4F" });
});

test("acak desain selalu memberi desain lain", async ({ page }) => {
  await page.goto("/editor?contoh=1");
  await page.getByRole("navigation", { name: "Langkah" }).getByRole("button").nth(4).click();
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
  if (isMobile) await page.getByRole("button", { name: "Laporan", exact: true }).click();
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
  if (isMobile) await page.getByRole("button", { name: "Laporan", exact: true }).click();
  await expect(page.getByText("LAPORAN TUGAS BESAR", { exact: true })).toBeVisible();
  await expect(page.locator(".sheet-page").getByText("Mahasiswa Dua / 222")).toBeVisible();
});

test("tugas akhir meminta dua pembimbing dan tidak punya anggota kelompok", async ({ page, isMobile }) => {
  await page.goto("/editor");
  await page.getByRole("radio", { name: "Telkom University" }).check();
  await page.getByRole("radio", { name: /Tugas akhir/ }).check();
  await page.getByLabel("Pembimbing II", { exact: true }).fill("Nama Pembimbing Dua");
  await expect(page.getByRole("button", { name: "Tambah anggota" })).toHaveCount(0);
  if (isMobile) await page.getByRole("button", { name: "Laporan", exact: true }).click();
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
    const names: string[] = [];
    page.on("download", (download) => names.push(download.suggestedFilename()));
    await page.getByRole("button", { name: "Unduh keduanya" }).click();
    await expect.poll(() => names.length).toBe(2);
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
  if (isMobile) await page.getByRole("button", { name: "Laporan", exact: true }).click();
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
  await page.getByRole("navigation", { name: "Langkah" }).getByRole("button").nth(5).click();
  await page.getByRole("button", { name: "Kosongkan draf" }).click();
  await page.getByRole("navigation", { name: "Langkah" }).getByRole("button").first().click();
  await expect(page.locator("#judul")).toHaveValue("");
  await expect(page.getByLabel("Ganti gambar")).toHaveCount(1);
});

test("memilih laporan saja menghilangkan semua bagian slide", async ({ page }) => {
  await page.goto("/editor?contoh=1");
  await page.getByRole("radio", { name: /Laporan saja/ }).check();
  await expect(page.locator(".slide-page")).toHaveCount(0);
  const steps = page.getByRole("navigation", { name: "Langkah" }).getByRole("button");
  await expect(steps).toHaveCount(5);
  await expect(page.getByRole("button", { name: "Slide", exact: true })).toHaveCount(0);
  await steps.nth(2).click();
  await expect(page.getByText("Tampilkan bab ini di slide")).toHaveCount(0);
  await expect(page.getByText(/Poin slide/)).toHaveCount(0);

  const names: string[] = [];
  page.on("download", (download) => names.push(download.suggestedFilename()));
  await page.getByRole("button", { name: "Unduh laporan", exact: true }).click();
  await expect.poll(() => names).toEqual([expect.stringMatching(/\.docx$/)]);
});

test("slide bisa dinyalakan lagi dari langkah unduh", async ({ page }) => {
  await page.goto("/editor?contoh=1");
  await page.getByRole("radio", { name: /Laporan saja/ }).check();
  const steps = page.getByRole("navigation", { name: "Langkah" }).getByRole("button");
  await steps.last().click();
  await expect(page.getByRole("button", { name: /Unduh slide PowerPoint/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Buat slide juga" }).click();
  await expect(page.getByRole("button", { name: /Unduh slide PowerPoint/ })).toBeVisible();
  await expect(steps).toHaveCount(6);
});
