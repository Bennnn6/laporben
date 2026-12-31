import { readFileSync } from "node:fs";
import { expect, test, type Locator, type Page } from "@playwright/test";

const API = "http://localhost:8000";

const collectDownloads = (page: Page) => {
  const names: string[] = [];
  page.on("download", (download) => names.push(download.suggestedFilename()));
  return names;
};

const at = (page: Page, key: string) => page.locator(`[data-key="${key}"]`);
const cover = (page: Page, field: string) => at(page, `sampul:${field}`);
const paper = (page: Page) => page.locator("[data-paper]");
const paragraphs = (page: Page) => page.getByRole("textbox", { name: "Paragraf", exact: true });
const tool = (page: Page, name: string | RegExp) =>
  page.getByRole("toolbar", { name: "Alat menulis" }).getByRole("button", { name });

const STEP = {
  Data: "Identitas",
  "Yang kurang": "Isi laporan",
  Pustaka: "Isi laporan",
  Gambar: "Gambar",
  Unduh: "Format & unduh",
  Format: "Format & unduh",
} as const;

const stepButton = (page: Page, name: string) =>
  page
    .getByRole("navigation", { name: "Langkah" })
    .getByRole("button", { name, exact: true })
    .locator("visible=true");

/** Pilih langkahnya, lalu tab di dalamnya kalau ada lebih dari satu. */
async function openPanel(page: Page, name: keyof typeof STEP) {
  const step = stepButton(page, STEP[name]);
  // Di ponsel, menekan langkah yang sudah terbuka justru menutupnya.
  if ((await step.getAttribute("aria-pressed")) !== "true") await step.click();
  const tab = page.getByRole("tab", { name, exact: true });
  if (await tab.count()) await tab.click();
  return page.getByTestId("panel");
}

async function openTemplate(page: Page, id: string) {
  await page.goto(`/editor?template=${id}`);
  await expect(cover(page, "title")).toBeVisible();
}

async function openSample(page: Page, name: string) {
  await page.goto(`/editor?contoh=${name}`);
  await expect(page.getByText("Contoh data dimuat")).toBeVisible();
  await expect(cover(page, "title")).toBeVisible();
}

/** Ketik seperti pengguna: klik lalu tekan tombol satu per satu. */
async function write(target: Locator, text: string) {
  await target.click();
  await target.page().keyboard.type(text);
}

/** Tempel lewat kejadian asli browser, bukan lewat isian. */
async function paste(target: Locator, text: string) {
  await target.click();
  await target.evaluate((element, content) => {
    const data = new DataTransfer();
    data.setData("text/plain", content);
    element.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }),
    );
  }, text);
}

test.describe("halaman depan", () => {
  test("memilih template langsung membuka kertasnya", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /^Laporan praktikum/ }).click();
    await expect(page).toHaveURL(/\/editor$/);
    await expect(paper(page).getByText("LAPORAN PRAKTIKUM")).toBeVisible();
  });

  test("template bisa dicari, dan pencarian kosong memberi jalan keluar", async ({ page }) => {
    await page.goto("/");
    const search = page.getByRole("searchbox", { name: "Cari template" });
    await search.fill("arduino");
    await expect(page.getByRole("button", { name: /^Alat dan IoT/ })).toBeVisible();
    await search.fill("zzzz");
    await page.getByRole("button", { name: "kertas kosong" }).click();
    await expect(cover(page, "title")).toBeVisible();
  });

  test("format umum jadi bawaan, dan format resmi diberi tanda", async ({ page }) => {
    await page.goto("/");
    const format = page.getByLabel("Format", { exact: true });
    const internship = page.getByRole("button", { name: /^Kerja praktik atau magang/ });
    await expect(format).toHaveValue("umum");
    await expect(internship).not.toContainText("Telkom");
    await expect(page.getByRole("button", { name: /^Capstone CD-1/ })).toHaveCount(0);
    await format.selectOption("Telkom University");
    await expect(internship).toContainText("Panduan FTE Telkom");
    await expect(page.getByRole("button", { name: /^Capstone CD-1/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Tugas besar/ })).not.toContainText("Telkom");
  });

  test("pilihan format diingat dan dipakai di sampul", async ({ page }) => {
    await page.goto("/");
    await page.getByLabel("Format", { exact: true }).selectOption("Telkom University");
    await page.getByRole("button", { name: /^Tugas besar/ }).click();
    await expect(cover(page, "university")).toHaveText("Universitas Telkom");
    await page.goto("/");
    await expect(page.getByLabel("Format", { exact: true })).toHaveValue("telkom");
  });

  test("laporan yang dibuat tetap ada di rak, dan laporan baru tidak menimpanya", async ({ page }) => {
    await openTemplate(page, "makalah");
    await write(cover(page, "title"), "Laporan pertama");
    await page.waitForTimeout(800);
    await openTemplate(page, "praktikum");
    await write(cover(page, "title"), "Laporan kedua");
    await page.waitForTimeout(800);
    await page.goto("/");
    await expect(page.getByRole("link", { name: /Laporan kedua/ })).toBeVisible();
    await page.getByRole("link", { name: /Laporan pertama/ }).click();
    await expect(cover(page, "title")).toHaveText("Laporan pertama");
    await page.goto("/");
    await page.getByRole("button", { name: "Hapus Laporan kedua" }).click();
    await page.getByRole("button", { name: "Hapus", exact: true }).click();
    await expect(page.getByRole("link", { name: /Laporan kedua/ })).toHaveCount(0);
  });

  test("kertas dan daftar isi memakai nomor halaman seperti di Word", async ({ page }) => {
    await openSample(page, "tubes");
    const number = (outline: string) =>
      paper(page).locator(`[data-outline="${outline}"] [data-page-number]`);
    await expect(number("depan:isi")).toHaveText("ii");
    await expect(number("bab-1")).toHaveText("1");
    await expect(number("bab-1")).toBeVisible();
    await expect(number("pustaka")).toHaveText("7");
    const contents = paper(page).locator('[data-outline="depan:isi"] li');
    await expect(contents.filter({ hasText: "DASAR TEORI" })).toHaveText(/2$/);
    await expect(contents.filter({ hasText: "KATA PENGANTAR" })).toHaveText(/i$/);
    await expect(paper(page).locator('[data-outline="depan:figure"] li').first()).toHaveText(/4$/);
    await expect(number("sampul")).toHaveCount(0);
  });

  test("contoh yang hanya dilihat tidak masuk ke rak", async ({ page }) => {
    await openSample(page, "tubes");
    await page.waitForTimeout(800);
    await page.goto("/");
    await page.waitForTimeout(400);
    await expect(page.getByRole("heading", { name: "Laporan saya" })).toHaveCount(0);
  });

  test("file Word dari halaman depan langsung dibaca", async ({ page }) => {
    await page.goto("/");
    await page.getByLabel("Buka file Word").setInputFiles(await wordFile(page, "contoh-tubes"));
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Edit laporan ini" }).click();
    await expect(cover(page, "title")).toContainText(/pengaruh jarak/i);
  });
});

test.describe("contoh hasil di halaman depan", () => {
  test("gambarnya termuat dan kedua filenya bisa diunduh", async ({ page }) => {
    await page.goto("/#contoh");
    const results = page.getByRole("region", { name: "Satu draf, dua file seperti ini" });
    const images = results.getByRole("img");
    await expect(images).toHaveCount(4);
    for (const image of await images.all()) {
      await image.scrollIntoViewIfNeeded();
      await expect
        .poll(() => image.evaluate((node: HTMLImageElement) => node.naturalWidth))
        .toBeGreaterThan(0);
    }
    for (const [name, file] of [
      ["Unduh contoh Word", "laporan-contoh.docx"],
      ["Unduh contoh slide", "slide-contoh.pptx"],
    ]) {
      const download = page.waitForEvent("download");
      await results.getByRole("link", { name }).click();
      expect((await download).suggestedFilename()).toBe(file);
    }
  });

  test("tautan yang dibagikan punya judul dan gambar pratinjau", async ({ page, request }) => {
    await page.goto("/");
    const image = page.locator('meta[property="og:image"]');
    const address = new URL((await image.getAttribute("content"))!);
    expect(address.origin).toBe("https://laporben.vercel.app");
    const response = await request.get(address.pathname + address.search);
    expect(response.headers()["content-type"]).toBe("image/png");
    // Gambar yang ringan lebih aman ditampilkan aplikasi pesan.
    expect((await response.body()).length).toBeLessThan(300_000);
    await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute("content", "1200");
    expect(await (await request.get("/robots.txt")).text()).toContain("/sitemap.xml");
    expect((await request.get("/sitemap.xml")).ok()).toBeTruthy();
  });
});

test.describe("coba di halaman depan", () => {
  test("yang diketik langsung terlihat di kertas dan slide, lalu ikut ke editor", async ({ page }) => {
    await page.goto("/");
    await page.getByLabel("Judul", { exact: true }).fill("Uji Sensor Suhu");
    await page.getByLabel("Poin, satu per baris").fill("- Suhu naik.\n- Kipas menyala.");
    const result = page.getByRole("img", { name: /Uji Sensor Suhu/ });
    await expect(result.getByText("Kipas menyala", { exact: true })).toBeVisible();
    await expect(result.getByText("Kipas menyala.", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Lanjutkan di editor" }).click();
    await expect(cover(page, "title")).toHaveText("Uji Sensor Suhu");
    await expect(paragraphs(page).nth(0)).toHaveText("Suhu naik.");
    await expect(paragraphs(page).nth(1)).toHaveText("Kipas menyala.");
  });

  test("jenis laporan yang dipilih mengubah pratinjau dan dibuka di editor", async ({ page }) => {
    await page.goto("/");
    await page.getByText("Makalah", { exact: true }).first().click();
    await expect(page.getByRole("radio", { name: "Makalah" })).toBeChecked();
    await expect(page.getByRole("img", { name: /^Pratinjau hasil/ })).toContainText("MAKALAH");
    await page.getByRole("button", { name: "Buat laporan sekarang" }).click();
    await expect(paper(page).getByText("MAKALAH", { exact: true })).toBeVisible();
  });

  test("contoh yang belum diubah tidak ikut masuk ke laporan", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Buat laporan sekarang" }).click();
    await expect(cover(page, "title")).toHaveText("");
  });
});

test.describe("langkah", () => {
  test("sisa kekurangan berkurang begitu isiannya lengkap", async ({ page, isMobile }) => {
    test.skip(isMobile, "Angkanya hanya tampil di layar lebar");
    await openTemplate(page, "makalah");
    await expect(stepButton(page, "Identitas")).toContainText("2 kurang");
    await write(cover(page, "title"), "Judul uji");
    await expect(stepButton(page, "Identitas")).toContainText("1 kurang");
    await write(cover(page, "author"), "Mahasiswa Satu");
    await expect(stepButton(page, "Identitas")).not.toContainText("kurang");
  });

  test("beberapa gambar masuk ke lampiran sekaligus dan bisa dibuka dari daftarnya", async ({ page }) => {
    await openTemplate(page, "makalah");
    let panel = await openPanel(page, "Gambar");
    await panel
      .getByLabel(/Tambah gambar ke lampiran/)
      .setInputFiles(["public/contoh-grafik.png", "public/contoh-grafik.png"]);
    await expect(paper(page).locator("figure img")).toHaveCount(2);
    await expect(paper(page)).toContainText("LAMPIRAN A");
    await expect(page.getByRole("textbox", { name: "Keterangan gambar" }).first()).toBeFocused();
    await page.keyboard.type("Foto alat");
    panel = await openPanel(page, "Gambar");
    await expect(panel.getByRole("button", { name: /Foto alat/ })).toBeVisible();
    await panel.getByRole("button", { name: /Belum ada keterangan/ }).click();
    await expect(page.getByRole("textbox", { name: "Keterangan gambar" }).nth(1)).toBeFocused();
  });

  test("Lampiran baru memberi petunjuk khusus lampiran", async ({ page }) => {
    await openSample(page, "tubes");
    if (!(await page.getByRole("button", { name: "Tambah lampiran" }).locator("visible=true").count())) {
      await openPanel(page, "Yang kurang");
      await page.getByRole("tab", { name: "Daftar isi" }).click();
    }
    await page.getByRole("button", { name: "Tambah lampiran" }).locator("visible=true").click();
    await expect(paragraphs(page).last()).toHaveAttribute("data-hint", /berkas pendukung/);
  });

  test("membuka langkah tidak menggeser kerangka layar", async ({ page }) => {
    await openSample(page, "tubes");
    for (const name of ["Data", "Yang kurang", "Gambar", "Unduh"] as const) {
      await openPanel(page, name);
      await page.waitForTimeout(300);
      expect((await page.getByRole("banner").boundingBox())!.y, name).toBe(0);
    }
  });

  test("semua alat menulis muat di layar laptop kecil", async ({ page, isMobile }) => {
    test.skip(isMobile, "Di ponsel deretan alatnya memang digeser");
    await page.setViewportSize({ width: 1280, height: 720 });
    await openTemplate(page, "makalah");
    const bar = page.getByRole("toolbar", { name: "Alat menulis" });
    expect(await bar.evaluate((node) => node.scrollWidth - node.clientWidth)).toBe(0);
  });

  test("unduhan memberi tahu saat dibuat, saat selesai, dan saat gagal", async ({ page }) => {
    await openSample(page, "makalah");
    let fail = false;
    await page.route("**/api/export/docx", async (route) => {
      if (fail) return route.abort();
      await new Promise((resolve) => setTimeout(resolve, 600));
      return route.continue();
    });
    const panel = await openPanel(page, "Unduh");
    await panel.getByRole("button", { name: "Unduh .docx" }).click();
    await expect(page.getByText("Membuat file Word…")).toBeVisible();
    await expect(page.getByRole("button", { name: "Unduh Word" })).toBeDisabled();
    await expect(page.getByText("Laporan Word diunduh")).toBeVisible();
    fail = true;
    await page.getByRole("button", { name: "Unduh Word" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Server tidak merespons" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Unduh Word" })).toBeEnabled();
  });
});

test.describe("menulis di kertas", () => {
  test("sampul diketik langsung, dan tersimpan setelah dimuat ulang", async ({ page }) => {
    await openTemplate(page, "tubes");
    await write(cover(page, "title"), "Analisis Antena Yagi");
    await write(cover(page, "author"), "Mahasiswa Satu");
    await page.keyboard.press("Enter");
    await expect(cover(page, "student_id")).toBeFocused();
    await page.keyboard.type("111");
    await page.waitForTimeout(800);
    await page.reload();
    await expect(cover(page, "title")).toHaveText("Analisis Antena Yagi");
    await expect(cover(page, "student_id")).toHaveText("111");
  });

  test("anggota kelompok ditambah dari sampul dan dihapus dengan Backspace", async ({ page }) => {
    await openTemplate(page, "tubes");
    await page.getByRole("button", { name: "Tambah anggota" }).click();
    await expect(cover(page, "members.0.name")).toBeFocused();
    await page.keyboard.type("Dua");
    await expect(cover(page, "members.0.name")).toHaveText("Dua");
    for (let press = 0; press < 4; press += 1) await page.keyboard.press("Backspace");
    await expect(cover(page, "members.0.name")).toHaveCount(0);
    await expect(cover(page, "author")).toBeFocused();
  });

  test("Enter membuat paragraf baru, Backspace menyambungnya lagi", async ({ page }) => {
    await openTemplate(page, "makalah");
    const first = paragraphs(page).first();
    await write(first, "Kalimat satu.Kalimat dua.");
    for (let press = 0; press < 12; press += 1) await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("Enter");
    await expect(paragraphs(page).nth(0)).toHaveText("Kalimat satu.");
    await expect(paragraphs(page).nth(1)).toHaveText("Kalimat dua.");
    await expect(paragraphs(page).nth(1)).toBeFocused();
    await page.keyboard.press("Backspace");
    await expect(first).toHaveText("Kalimat satu.Kalimat dua.");
    await page.keyboard.type(" ");
    await expect(first).toHaveText("Kalimat satu. Kalimat dua.");
  });

  test("daftar mulai dari ketikan 1. dan selesai dengan dua kali Enter", async ({ page }) => {
    await openTemplate(page, "makalah");
    await write(paragraphs(page).first(), "1. Pertama");
    const items = page.locator("section").first().getByRole("textbox", { name: /^Butir/ });
    await expect(items.first()).toHaveText("Pertama");
    await page.keyboard.press("Enter");
    await page.keyboard.type("Kedua");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
    await page.keyboard.type("Sesudah daftar");
    await expect(items).toHaveText(["Pertama", "Kedua"]);
    await expect(paragraphs(page).first()).toHaveText("Sesudah daftar");
  });

  test("Ctrl+I memiringkan kata di tempat kursor dan mengembalikannya", async ({ page }) => {
    await openTemplate(page, "makalah");
    const first = paragraphs(page).first();
    await write(first, "Nilai throughput");
    await page.keyboard.press("Control+i");
    await expect(first.locator("em")).toHaveText("throughput");
    await page.keyboard.press("Control+i");
    await expect(first.locator("em")).toHaveCount(0);
    await page.keyboard.type(" turun");
    await expect(first).toHaveText("Nilai throughput turun");
  });

  test("urungkan dan ulangi bekerja lewat tombol maupun papan ketik", async ({ page }) => {
    await openTemplate(page, "makalah");
    const first = paragraphs(page).first();
    await write(first, "Halo");
    await page.waitForTimeout(1000);
    await page.keyboard.type(" dunia");
    await page.keyboard.press("Control+z");
    await expect(first).toHaveText("Halo");
    await tool(page, /^Ulangi/).click();
    await expect(first).toHaveText("Halo dunia");
    await tool(page, /^Urungkan/).click();
    await tool(page, /^Urungkan/).click();
    await expect(first).toHaveText("");
  });

  test("gaya teks mengubah paragraf menjadi subbab bernomor", async ({ page }) => {
    await openTemplate(page, "kosong");
    await write(paragraphs(page).first(), "Hasil Uji");
    await page.getByLabel("Gaya teks").selectOption("sub2");
    const heading = page.getByRole("textbox", { name: "Judul subbab" }).first();
    await expect(heading).toHaveText("Hasil Uji");
    await expect(paper(page).getByText("1.1", { exact: true }).first()).toBeVisible();
    await page.keyboard.press("Enter");
    await page.keyboard.type("Isinya");
    await expect(paragraphs(page).first()).toHaveText("Isinya");
  });

  test("beberapa baris yang ditempel menjadi beberapa paragraf", async ({ page }) => {
    await openTemplate(page, "makalah");
    await paste(paragraphs(page).first(), "Satu.\n\nDua.\nTiga.");
    await expect(paragraphs(page).nth(2)).toHaveText("Tiga.");
    await expect(paragraphs(page).nth(2)).toBeFocused();
    await page.keyboard.type(" Lanjut");
    await expect(paragraphs(page).nth(2)).toHaveText("Tiga. Lanjut");
  });

  test("tabel dari Excel ditempel sebagai tabel, dan Tab menambah baris", async ({ page }) => {
    await openTemplate(page, "makalah");
    await paste(paragraphs(page).first(), "Titik\tSuhu\n1\t24,3");
    const cells = paper(page).locator("table").first().getByRole("textbox");
    await expect(cells).toHaveText(["Titik", "Suhu", "1", "24,3"]);
    await cells.last().click();
    await page.keyboard.press("Tab");
    await page.keyboard.type("2");
    await expect(cells).toHaveText(["Titik", "Suhu", "1", "24,3", "2", ""]);
    await page.getByRole("button", { name: "Tambah kolom" }).click();
    await expect(cells).toHaveCount(9);
  });

  test("gambar disisipkan, diberi keterangan, dan bernomor sendiri", async ({ page }) => {
    await openTemplate(page, "makalah");
    await write(paragraphs(page).first(), "Teks");
    await tool(page, "Sisipkan gambar").click();
    await page.getByRole("button", { name: "Unggah gambar" }).click();
    await page.getByLabel("Pilih gambar").setInputFiles("public/contoh-grafik.png");
    const caption = page.getByRole("textbox", { name: "Keterangan gambar" });
    await expect(caption).toBeFocused();
    await page.keyboard.type("Grafik RSSI");
    await expect(paper(page).locator("figure")).toContainText("Gambar 1.1");
    await expect(caption).toHaveText("Grafik RSSI");
  });

  test("tangkapan layar yang ditempel menjadi gambar", async ({ page }) => {
    await openTemplate(page, "makalah");
    const first = paragraphs(page).first();
    await first.click();
    const bytes = [...readFileSync("public/contoh-grafik.png")];
    await first.evaluate((element, content) => {
      const data = new DataTransfer();
      data.items.add(new File([new Uint8Array(content)], "a.png", { type: "image/png" }));
      element.dispatchEvent(
        new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }),
      );
    }, bytes);
    await expect(paper(page).locator("figure img")).toBeVisible();
  });

  test("rumus ditulis di bawah hasilnya dan bernomor bab", async ({ page }) => {
    await openTemplate(page, "makalah");
    await write(paragraphs(page).first(), "Dihitung dengan:");
    await tool(page, "Sisipkan rumus").click();
    await expect(page.getByRole("textbox", { name: "Rumus" })).toBeFocused();
    await page.keyboard.type("S = K");
    await page.getByRole("button", { name: "Pecahan" }).click();
    await page.keyboard.type("a");
    await expect(page.getByRole("textbox", { name: "Rumus" })).toHaveValue("S = K(a) / ()");
    await expect(paper(page).locator("math mfrac")).toBeAttached();
    await expect(paper(page).getByText("(1.1)")).toBeVisible();
  });

  test("bab dan subbab bisa dipindah dan dihapus, lalu diurungkan", async ({ page }) => {
    await openTemplate(page, "makalah");
    const titles = page.getByRole("textbox", { name: /^Judul bab/ });
    const before = await titles.allInnerTexts();
    await titles.first().click();
    await tool(page, "Turunkan bab").click();
    await expect(titles.nth(1)).toHaveText(new RegExp(before[0], "i"));
    await tool(page, "Hapus bab").click();
    await expect(titles).toHaveCount(before.length - 1);
    await page.getByRole("status").getByRole("button", { name: "Urungkan" }).click();
    await expect(titles).toHaveCount(before.length);
  });

  test("panah pindah antarparagraf seperti di Word", async ({ page, isMobile }) => {
    test.skip(isMobile, "Ponsel tidak punya tombol panah");
    await openTemplate(page, "makalah");
    await write(paragraphs(page).first(), "Atas");
    await page.keyboard.press("Enter");
    await page.keyboard.type("Bawah");
    await page.keyboard.press("ArrowUp");
    await expect(paragraphs(page).first()).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(paragraphs(page).nth(1)).toBeFocused();
  });
});

test.describe("sitasi dan rujukan", () => {
  const work = {
    DOI: "10.1/contoh",
    type: "journal-article",
    title: ["Model Path Loss Dalam Ruangan"],
    author: [{ given: "Ada", family: "Contoh" }],
    issued: { "date-parts": [[2021]] },
    "container-title": ["Jurnal Contoh"],
  };

  test("pustaka dicari, dipilih, dan langsung tersitasi", async ({ page }) => {
    await page.route("https://api.crossref.org/**", (route) =>
      route.fulfill({
        json: { message: { items: [work] } },
        headers: { "access-control-allow-origin": "*" },
      }),
    );
    await openTemplate(page, "makalah");
    await write(paragraphs(page).first(), "Sinyal melemah");
    await tool(page, "Sisipkan sitasi").click();
    const box = page.getByRole("dialog", { name: "Sisipkan sitasi" });
    await box.getByRole("searchbox").fill("path loss");
    await box.getByRole("button", { name: "Cari" }).click();
    await box.getByRole("button", { name: /Model Path Loss/ }).click();
    await expect(paragraphs(page).first()).toHaveText(/Sinyal melemah \[1\]/);
    await page.keyboard.type(".");
    await expect(paragraphs(page).first()).toHaveText(/Sinyal melemah \[1\]\S*\./);
    await expect(paper(page).getByText(/A\. Contoh/)).toBeAttached();
  });

  test("pencarian pustaka yang gagal memberi tahu, dan bisa ditulis sendiri", async ({ page }) => {
    await page.route("https://api.crossref.org/**", (route) => route.abort());
    await openTemplate(page, "makalah");
    await write(paragraphs(page).first(), "Isi");
    await tool(page, "Sisipkan sitasi").click();
    const box = page.getByRole("dialog", { name: "Sisipkan sitasi" });
    await box.getByRole("searchbox").fill("apa saja");
    await box.getByRole("button", { name: "Cari" }).click();
    await expect(box.getByText("Pencarian tidak merespons")).toBeVisible();
    await box.getByRole("button", { name: "Tulis pustaka sendiri" }).click();
    await page.getByLabel("Teks pustaka").fill("A. Penulis, *Judul*. Bandung, 2024.");
    await expect(paper(page).getByText(/A\. Penulis/)).toBeAttached();
  });

  test("nomor gambar bisa dirujuk dan ikut berubah", async ({ page }) => {
    await openSample(page, "tubes");
    const text = paragraphs(page).filter({ hasText: "Tabel 3.1" }).first();
    await text.click();
    await page.keyboard.press("End");
    await tool(page, /^Rujuk/).click();
    await page.getByRole("dialog").getByRole("button", { name: /^Gambar 4\.1/ }).click();
    await expect(text).toContainText("Gambar 4.1");
  });
});

test.describe("panel", () => {
  test("daftar yang kurang membawa ke tempatnya", async ({ page }) => {
    await openTemplate(page, "tubes");
    let panel = await openPanel(page, "Yang kurang");
    await panel.getByRole("button", { name: /Judul belum diisi/ }).click();
    await expect(cover(page, "title")).toBeFocused();
    panel = await openPanel(page, "Yang kurang");
    await panel.getByRole("button", { name: /Latar Belakang masih kosong/ }).click();
    await expect(paragraphs(page).first()).toBeFocused();
    await expect(paragraphs(page).first()).toBeInViewport();
  });

  test("laporan tanpa judul tidak diunduh, dan kursor langsung di judul", async ({ page }) => {
    await openTemplate(page, "tubes");
    await page.getByRole("button", { name: "Unduh Word" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Judul belum diisi" })).toBeVisible();
    await expect(cover(page, "title")).toBeFocused();
  });

  test("kata pengantar terisi dari data sampul dan bisa diedit di kertas", async ({ page }) => {
    await openTemplate(page, "makalah");
    await write(cover(page, "title"), "Uji WiFi");
    const panel = await openPanel(page, "Format");
    await panel.getByRole("checkbox", { name: "Kata pengantar" }).check();
    const text = page.getByRole("textbox", { name: "KATA PENGANTAR, paragraf 1" });
    await expect(text).toContainText("“Uji WiFi”");
    await expect(text).toBeInViewport();
    await text.click();
    await page.keyboard.press("Control+End");
    await page.keyboard.press("Enter");
    await page.keyboard.type("Paragraf tambahan.");
    await expect(page.getByRole("textbox", { name: "KATA PENGANTAR, paragraf 2" })).toHaveText(
      "Paragraf tambahan.",
    );
  });

  test("abstrak yang dibuka kosong bisa langsung diketik", async ({ page }) => {
    await openTemplate(page, "ta");
    const panel = await openPanel(page, "Format");
    await panel.getByRole("checkbox", { name: "Abstrak", exact: true }).check();
    await write(page.getByRole("textbox", { name: "ABSTRAK, paragraf 1" }), "Ringkasan");
    await write(at(page, "depan:keywords"), "wifi, sinyal");
    await expect(page.getByRole("textbox", { name: "ABSTRAK, paragraf 1" })).toHaveText("Ringkasan");
  });

  test("ganti template tidak menghapus tulisan", async ({ page }) => {
    await openTemplate(page, "makalah");
    await write(paragraphs(page).first(), "Tulisan saya");
    const panel = await openPanel(page, "Format");
    await panel.getByRole("button", { name: "Ganti template" }).click();
    const dialog = page.getByRole("dialog", { name: "Ganti template" });
    await dialog.getByRole("searchbox").fill("proposal kegiatan");
    await dialog.getByRole("button", { name: /^Proposal kegiatan/ }).click();
    await expect(paper(page).getByText("PROPOSAL KEGIATAN")).toBeVisible();
    await expect(paragraphs(page).first()).toHaveText("Tulisan saya");
  });

  test("data diri dari panel tampil di sampul dan diingat untuk laporan berikutnya", async ({ page }) => {
    await openTemplate(page, "tubes");
    const panel = await openPanel(page, "Data");
    await panel.getByLabel("Nama", { exact: true }).fill("Mahasiswa Satu");
    await expect(cover(page, "author")).toHaveText("Mahasiswa Satu");
    await openTemplate(page, "praktikum");
    await expect(cover(page, "author")).toHaveText("Mahasiswa Satu");
    await expect(cover(page, "title")).toHaveText("");
  });

  test("dokumen CD menampilkan riwayat revisi dari panel", async ({ page }) => {
    await openSample(page, "capstone");
    const panel = await openPanel(page, "Format");
    await panel.getByRole("button", { name: "Tambah revisi" }).click();
    await panel.getByLabel("Masukan").last().fill("Diagram blok kurang jelas");
    await expect(paper(page).getByText("Diagram blok kurang jelas")).toBeAttached();
  });

  test("isi panel tidak keluar dari layar", async ({ page }) => {
    await openSample(page, "tubes");
    for (const name of ["Data", "Yang kurang", "Pustaka", "Gambar", "Unduh", "Format"] as const) {
      const panel = await openPanel(page, name);
      expect(await panel.evaluate((node) => node.scrollWidth - node.clientWidth), name).toBe(0);
    }
  });
});

test.describe("file", () => {
  for (const id of ["tubes", "makalah", "praktikum", "capstone-cd-3", "kp", "ta", "lpj", "skpl", "proposal-pkm"]) {
    test(`template ${id} bisa diunduh sebagai Word`, async ({ page }) => {
      await openTemplate(page, id);
      await write(cover(page, "title"), "Judul uji");
      await write(cover(page, "author"), "Mahasiswa Satu");
      const names = collectDownloads(page);
      await page.getByRole("button", { name: "Unduh Word" }).click();
      await expect.poll(() => names).toEqual([expect.stringMatching(/\.docx$/)]);
    });
  }

  test("tulisan di kertas sampai ke file Word", async ({ page }) => {
    await openTemplate(page, "makalah");
    await write(cover(page, "title"), "Judul uji");
    await write(cover(page, "author"), "Mahasiswa Satu");
    await write(paragraphs(page).first(), "Kalimat dari kertas.");
    const request = page.waitForRequest("**/api/export/docx");
    await page.getByRole("button", { name: "Unduh Word" }).click();
    const sent = (await request).postDataJSON();
    expect(sent.chapters[0].sections[0].blocks[0].text).toBe("Kalimat dari kertas.");
    expect(sent.identity.title).toBe("Judul uji");
  });

  test("laporan Word bisa dibuka, diedit, dan diunduh lagi", async ({ page }) => {
    await page.goto("/editor?buka=word");
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel(/Pilih file/).setInputFiles(await wordFile(page, "contoh-tubes"));
    await expect(dialog.getByText("Tugas besar", { exact: true })).toBeVisible();
    await dialog.getByRole("button", { name: "Edit laporan ini" }).click();
    await expect(dialog).toBeHidden();
    const first = paragraphs(page).first();
    await expect(first).toHaveText(/^Jaringan WiFi/);
    await first.click();
    await page.keyboard.press("Control+End");
    await page.keyboard.type(" Tambahan saya.");
    await expect(first).toHaveText(/Tambahan saya\.$/);
    await expect(paper(page).locator("math").first()).toBeAttached();
    await expect(paper(page).locator(".chip").first()).toBeAttached();
    const names = collectDownloads(page);
    await page.getByRole("button", { name: "Unduh Word" }).click();
    await expect.poll(() => names.length).toBe(1);
  });

  test("seluruh teks bisa ditempel sekaligus dan diurungkan", async ({ page }) => {
    await page.goto("/editor?template=tubes&tempel=1");
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("button", { name: "Masukkan ke laporan" })).toBeDisabled();
    await dialog
      .getByLabel("Teks laporan")
      .fill("BAB I PENDAHULUAN\n1.1 Latar Belakang\nSuhu perlu dijaga.\nBerubah tiap jam.");
    await dialog.getByRole("button", { name: "Masukkan ke laporan" }).click();
    await expect(paragraphs(page).first()).toHaveText("Suhu perlu dijaga.");
    await expect(paragraphs(page).nth(1)).toHaveText("Berubah tiap jam.");
    await page.getByRole("button", { name: "Urungkan", exact: true }).click();
    await expect(paragraphs(page).first()).toHaveText("");
  });

  test("file draf bisa dikirim ke teman dan dibuka lagi", async ({ page }) => {
    await openTemplate(page, "makalah");
    await write(cover(page, "title"), "Untuk teman");
    await page.getByText("File", { exact: true }).click();
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: /^Simpan draf/ }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe("Untuk-teman.laporben");
    const path = await file.path();
    await page.goto("/");
    await page
      .getByLabel("Buka file Word")
      .setInputFiles({ name: "Untuk-teman.laporben", mimeType: "", buffer: readFileSync(path) });
    await expect(cover(page, "title")).toHaveText("Untuk teman");
    await expect(page.getByText("Laporan dibuka")).toBeVisible();
  });

  test("file yang bukan Word ditolak tanpa mengubah laporan", async ({ page }) => {
    await openTemplate(page, "makalah");
    await write(cover(page, "title"), "Draf saya");
    await page.getByText("File", { exact: true }).click();
    await page.getByRole("button", { name: "Buka file Word" }).click();
    const input = page.getByRole("dialog").getByLabel(/Pilih file/);
    await input.setInputFiles({ name: "a.docx", mimeType: "", buffer: Buffer.from("bukan zip") });
    await expect(page.getByRole("alert").filter({ hasText: "bukan file Word" })).toBeVisible();
    await input.setInputFiles({ name: "a.laporben", mimeType: "", buffer: Buffer.from("{}") });
    await expect(page.getByRole("alert").filter({ hasText: "bukan file draf" })).toBeVisible();
    await page.getByRole("button", { name: "Tutup", exact: true }).first().click();
    await expect(cover(page, "title")).toHaveText("Draf saya");
  });
});

test.describe("slide", () => {
  async function showSlides(page: Page) {
    const tab = page
      .getByRole("navigation", { name: "Tampilan" })
      .getByRole("button", { name: "Slide" });
    await expect(page.getByRole("button", { name: "Unduh PowerPoint" })).toBeVisible();
    if (await tab.isVisible()) await tab.click();
  }

  test("slide memakai isi laporan yang baru diketik", async ({ page }) => {
    await openSample(page, "praktikum");
    await cover(page, "title").click();
    await page.keyboard.press("Control+a");
    await page.keyboard.type("Judul yang baru diganti");
    await page.getByRole("navigation", { name: "Hasil" }).getByRole("link", { name: "Slide" }).click();
    await showSlides(page);
    await expect(page.locator(".sheet .slide-page").first()).toContainText("Judul yang baru diganti");
    const names = collectDownloads(page);
    await page.getByRole("button", { name: "Unduh PowerPoint" }).click();
    await expect.poll(() => names).toEqual([expect.stringMatching(/^Slide_.*\.pptx$/)]);
  });

  test("bab bisa dikeluarkan dari slide", async ({ page }) => {
    await page.goto("/editor/slide?contoh=praktikum");
    const slides = page.locator(".sheet .slide-page");
    await expect(slides).toHaveCount(11);
    await page.getByRole("checkbox", { name: /Metodologi/i }).uncheck();
    await expect(slides).toHaveCount(9);
  });

  test("memilih kalimat di slide membuka tempatnya di kertas", async ({ page }) => {
    await page.goto("/editor/slide?contoh=praktikum");
    await showSlides(page);
    await page.locator(".slide-page").getByText("Regresi menghasilkan").click();
    await expect(at(page, "analisis-1")).toBeFocused();
    await expect(at(page, "analisis-1")).toBeInViewport();
  });

  test("mengganti desain mengubah pratinjau dan file PowerPoint", async ({ page }) => {
    await page.goto("/editor/slide?contoh=praktikum");
    await expect(page.getByRole("radio")).toHaveCount(7);
    await page.getByRole("radio", { name: /Malam/ }).check();
    await expect(page.locator(".sheet .slide-page").nth(1)).toHaveCSS(
      "background-color",
      "rgb(16, 24, 43)",
    );
    await page.getByRole("button", { name: "Hijau" }).click();
    const request = page.waitForRequest("**/api/export/pptx");
    await page.getByRole("button", { name: "Unduh PowerPoint" }).click();
    expect((await request).postDataJSON().slides).toMatchObject({
      theme: "malam",
      accent: "#1F6B4F",
    });
  });
});

test.describe("panduan fitur", () => {
  const openGuide = async (page: Page, isMobile: boolean) => {
    if (isMobile) await page.locator("summary").filter({ hasText: "File" }).click();
    await page.getByRole("button", { name: isMobile ? "Panduan fitur" : "Panduan", exact: true }).click();
    return page.getByRole("dialog", { name: "Panduan fitur" });
  };

  test("fitur bisa dicari lalu ditunjukkan letaknya", async ({ page, isMobile }) => {
    await openTemplate(page, "makalah");
    const guide = await openGuide(page, isMobile);
    await guide.getByRole("searchbox", { name: "Cari fitur" }).fill("excel");
    await expect(guide.getByRole("listitem")).toHaveCount(1);
    await guide.getByRole("button", { name: "Tunjukkan Tabel siap pakai" }).click();
    await expect(guide).toHaveCount(0);
    await expect(page.getByRole("status").filter({ hasText: "Tabel siap pakai" })).toBeVisible();
    await expect(page.locator(".spotlight")).toBeInViewport();
    await page.keyboard.press("Escape");
    await expect(page.locator(".spotlight")).toHaveCount(0);
  });

  test("dari halaman slide, alat menulis ditunjukkan di laporan", async ({ page, isMobile }) => {
    await page.goto("/editor/slide?contoh=praktikum");
    const guide = await openGuide(page, isMobile);
    await guide.getByRole("button", { name: "Tunjukkan Rumus" }).click();
    await expect(page).toHaveURL(/\/editor$/);
    await expect(page.locator(".spotlight")).toBeVisible();
  });

  test("alat yang belum bisa dipakai memberi tahu caranya", async ({ page }) => {
    await openTemplate(page, "makalah");
    await tool(page, "Sisipkan tabel").click({ force: true });
    await expect(page.getByText("Klik dulu bagian bab di kertas, lalu tekan lagi.")).toBeVisible();
    await paragraphs(page).first().click();
    await tool(page, "Sisipkan tabel").click();
    await expect(page.getByRole("dialog", { name: "Sisipkan tabel" })).toBeVisible();
  });
});

test("halaman tidak melebar ke samping", async ({ page }) => {
  for (const path of ["/", "/editor?contoh=tubes", "/editor/slide?contoh=tubes"]) {
    await page.goto(path);
    await page.waitForTimeout(600);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, path).toBe(0);
  }
});

/** Laporan Word yang dibuat server dari data contoh, untuk dibuka lagi di editor. */
async function wordFile(page: Page, sample: string) {
  const draft = JSON.parse(readFileSync(`public/${sample}.json`, "utf8"));
  const response = await page.request.post(`${API}/api/export/docx`, { data: draft });
  expect(response.ok()).toBeTruthy();
  return {
    name: "Laporan saya.docx",
    mimeType: "application/octet-stream",
    buffer: await response.body(),
  };
}

test.describe("tabel siap pakai, grafik, dan lampiran", () => {
  const start = async (page: Page) => {
    await openTemplate(page, "makalah");
    await paragraphs(page).first().click();
  };
  const cell = (page: Page, name: string) => paper(page).getByRole("textbox", { name, exact: true });

  test("anggaran dihitung sendiri, lalu dijadikan grafik", async ({ page }) => {
    await start(page);
    await tool(page, "Sisipkan tabel").click();
    await page.getByRole("searchbox", { name: "Cari tabel siap pakai" }).fill("anggaran");
    await page.getByRole("button", { name: /^Anggaran biaya/ }).click();
    await expect(cell(page, "Baris 1, kolom 1")).toBeFocused();
    await cell(page, "Baris 1, kolom 1").fill("Sensor");
    await cell(page, "Baris 1, kolom 2").fill("2");
    await cell(page, "Baris 1, kolom 3").fill("75.000");
    await page.getByRole("button", { name: "Hitung otomatis" }).click();
    await expect(cell(page, "Baris 2, kolom 1")).toHaveText("Total");
    await expect(cell(page, "Baris 2, kolom 4")).toHaveText("150.000");
    await cell(page, "Baris 1, kolom 1").click();
    await page.getByRole("button", { name: "Buat grafik", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Buat grafik atau diagram" });
    await expect(dialog.getByLabel("Data", { exact: true })).toHaveValue(/Sensor; 2; 75\.000/);
    await dialog.getByRole("button", { name: "Taruh di laporan" }).click();
    await expect(paper(page).locator("figure img")).toBeVisible();
    await expect(paper(page)).toContainText("Tabel 1.1");
  });

  test("diagram alir dibuat dari teks dan bisa diubah lagi", async ({ page }) => {
    await start(page);
    await tool(page, "Sisipkan gambar").click();
    await page.getByRole("button", { name: /^Diagram alir/ }).click();
    const dialog = page.getByRole("dialog");
    const text = dialog.getByLabel("Isi diagram");
    await text.fill("Mulai\nCek? tidak ke 9");
    await expect(dialog.getByRole("status")).toContainText("langkah 9");
    await expect(dialog.getByRole("button", { name: "Taruh di laporan" })).toBeDisabled();
    await text.fill("Mulai\nUkur sinyal\nSelesai");
    await dialog.getByLabel("Keterangan gambar").fill("Diagram alir pengukuran");
    await dialog.getByRole("button", { name: "Taruh di laporan" }).click();
    const image = paper(page).locator("figure img");
    await expect(image).toHaveAttribute("src", /^data:image\/png/);
    await expect(paper(page).locator("figure")).toContainText("Gambar 1.1 Diagram alir pengukuran");
    const before = await image.getAttribute("src");
    await page.getByRole("button", { name: "Ubah isi gambar" }).click();
    await expect(dialog.getByLabel("Isi diagram")).toHaveValue("Mulai\nUkur sinyal\nSelesai");
    await dialog.getByLabel("Isi diagram").fill("Mulai\nUkur sinyal\nCatat hasil\nSelesai");
    await dialog.getByRole("button", { name: "Simpan perubahan" }).click();
    await expect(paper(page).locator("figure")).toHaveCount(1);
    await expect(image).not.toHaveAttribute("src", before!);
  });

  test("lampiran bernomor huruf dan kata tidak baku bisa diganti", async ({ page }, info) => {
    await start(page);
    await page.keyboard.type("Analisa resiko");
    if (info.project.name === "hp") {
      await openPanel(page, "Yang kurang");
      await page.getByRole("tab", { name: "Daftar isi" }).click();
    }
    await page.getByRole("button", { name: "Tambah lampiran" }).click();
    await page.keyboard.type("Data mentah");
    await expect(paper(page)).toContainText("LAMPIRAN A");
    if (info.project.name === "hp") await openPanel(page, "Yang kurang");
    await page.getByRole("button", { name: "Ganti semua" }).click();
    await expect(paragraphs(page).first()).toHaveText("Analisis risiko");
  });
});

test("teks salinan PDF dengan karakter tak terlihat tetap bisa diunduh", async ({ page }) => {
  await openSample(page, "tubes");
  await paste(paragraphs(page).first(), "Salinan\u000cdari\u0002 PDF ");
  await expect(paragraphs(page).first()).toContainText("Salinan dari PDF");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Unduh Word" }).click();
  expect((await download).suggestedFilename()).toMatch(/\.docx$/);
});

test("kegagalan server tidak disebut masalah koneksi", async ({ page }) => {
  await openSample(page, "tubes");
  await page.route("**/api/export/docx", (route) =>
    route.fulfill({
      status: 500,
      headers: { "access-control-allow-origin": "*" },
      json: { errors: [{ path: "", message: "File gagal dibuat" }] },
    }),
  );
  await page.getByRole("button", { name: "Unduh Word" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "File gagal dibuat" })).toBeVisible();
});

test("draf ditawarkan untuk disimpan sekali kalau browser tidak menjaminnya", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.storage.persisted = async () => false;
  });
  await openSample(page, "tubes");
  await page.getByRole("button", { name: "Unduh Word" }).click();
  const download = page.waitForEvent("download", (file) =>
    file.suggestedFilename().endsWith(".laporben"),
  );
  await page.getByRole("button", { name: "Simpan draf", exact: true }).click();
  await download;
  await page.getByRole("button", { name: "Unduh Word" }).click();
  await expect(page.getByText("Laporan Word diunduh")).toBeVisible();
  await expect(page.getByRole("button", { name: "Simpan draf", exact: true })).toBeHidden();
});

test.describe("dua tab", () => {
  const saved = (page: Page) => page.waitForTimeout(900);

  test("perubahan di satu tab muncul di tab lain dan tidak tertimpa", async ({ page, context }) => {
    await openTemplate(page, "makalah");
    await write(cover(page, "title"), "Judul awal");
    await saved(page);
    const second = await context.newPage();
    await second.goto("/editor");
    await expect(cover(second, "title")).toHaveText("Judul awal");
    await write(cover(second, "title"), " dari tab kedua");
    await expect(cover(page, "title")).toContainText("dari tab kedua");
    await write(cover(page, "author"), "Mahasiswa Satu");
    await expect(cover(second, "author")).toHaveText("Mahasiswa Satu");
    await second.reload();
    await expect(cover(second, "title")).toContainText("dari tab kedua");
    await expect(cover(second, "author")).toHaveText("Mahasiswa Satu");
  });

  test("ketikan yang bertabrakan disimpan sebagai laporan terpisah", async ({ page, context }) => {
    // Tanpa saluran antar-tab, seperti tab yang dibekukan browser.
    await context.addInitScript(() => {
      Object.defineProperty(window, "BroadcastChannel", { value: undefined });
    });
    await openTemplate(page, "makalah");
    await write(cover(page, "title"), "Asli");
    await saved(page);
    const second = await context.newPage();
    await second.goto("/editor");
    await expect(cover(second, "title")).toHaveText("Asli");
    await cover(second, "title").fill("Versi kedua");
    await saved(second);
    await cover(page, "title").fill("Versi pertama");
    await expect(page.getByText("disimpan sebagai laporan terpisah")).toBeVisible();
    await saved(page);
    await page.goto("/");
    await expect(page.getByRole("link", { name: /^Versi pertama/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /^Versi kedua/ })).toBeVisible();
  });
});
