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
  await page.getByRole("button", { name: "Isi contoh data" }).click();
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
