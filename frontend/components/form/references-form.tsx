"use client";

import { Button, Field, Select, TextArea, TextInput } from "@/components/ui/controls";
import { newReference } from "@/lib/draft";
import type { Reference } from "@/lib/types";
import { useEditor } from "./context";

type TextKey = Exclude<keyof Reference, "key" | "type" | "authors">;

const TYPES: Record<Reference["type"], string> = {
  book: "Buku",
  journal: "Artikel jurnal",
  conference: "Prosiding konferensi",
  website: "Situs web",
};

const FIELDS: Record<Reference["type"], [TextKey, string][]> = {
  book: [
    ["container", "Penerbit"],
    ["edition", "Edisi ke-"],
    ["url", "Tautan (opsional)"],
  ],
  journal: [
    ["container", "Nama jurnal"],
    ["volume", "Volume"],
    ["issue", "Nomor"],
    ["pages", "Halaman"],
    ["url", "DOI atau tautan (opsional)"],
  ],
  conference: [
    ["container", "Nama prosiding"],
    ["pages", "Halaman"],
    ["url", "DOI atau tautan (opsional)"],
  ],
  website: [
    ["container", "Nama situs"],
    ["url", "Tautan"],
    ["accessed", "Tanggal akses"],
  ],
};

export function ReferencesForm() {
  const { draft, preview, update, updateWithUndo } = useEditor();

  const edit = (key: string, recipe: (target: Reference) => void) =>
    update((next) => {
      const target = next.references.find((reference) => reference.key === key);
      if (target) recipe(target);
    });

  return (
    <div className="space-y-8">
      {draft.references.length === 0 && (
        <p className="text-soft">
          Isi pustaka di sini, lalu sisipkan sitasinya lewat tombol di atas kotak teks pada langkah
          Isi bab.
        </p>
      )}
      {draft.references.map((reference, index) => {
        const label = reference.title || `Pustaka ${index + 1}`;
        const bind = (key: TextKey) => ({
          value: reference[key],
          onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
            const { value } = event.target;
            edit(reference.key, (target) => {
              target[key] = value;
            });
          },
        });
        return (
          <section key={reference.key} aria-label={label} className="border-t border-desk-deep pt-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <p className="font-semibold">
                Tampil di teks sebagai{" "}
                <span className="rounded-sm bg-tint px-1.5 py-0.5">
                  {preview?.citations[reference.key] ?? "…"}
                </span>
              </p>
              <Button
                kind="danger"
                onClick={() =>
                  updateWithUndo(`${label} dihapus.`, (next) => {
                    next.references = next.references.filter((r) => r.key !== reference.key);
                  })
                }
              >
                Hapus
              </Button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Jenis">
                <Select
                  value={reference.type}
                  onChange={(event) =>
                    edit(reference.key, (target) => {
                      target.type = event.target.value as Reference["type"];
                    })
                  }
                >
                  {Object.entries(TYPES).map(([value, name]) => (
                    <option key={value} value={value}>
                      {name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Tahun">
                <TextInput inputMode="numeric" {...bind("year")} />
              </Field>
              <Field label="Judul" className="sm:col-span-2">
                <TextInput id={reference.key} {...bind("title")} />
              </Field>
              <Field label="Penulis" hint="Satu nama per baris, tanpa gelar.">
                <TextArea
                  className="min-h-20"
                  value={reference.authors.join("\n")}
                  placeholder={"Theodore S. Rappaport"}
                  onChange={(event) =>
                    edit(reference.key, (target) => {
                      target.authors = event.target.value.split("\n").slice(0, 20);
                    })
                  }
                />
              </Field>
              <Field label="Lembaga" hint="Dipakai kalau tidak ada nama penulis.">
                <TextInput {...bind("organization")} />
              </Field>
              {FIELDS[reference.type].map(([key, name]) => (
                <Field key={key} label={name}>
                  <TextInput {...bind(key)} />
                </Field>
              ))}
            </div>
          </section>
        );
      })}
      <Button
        className="w-full border-dashed"
        onClick={() =>
          update((next) => {
            next.references.push(newReference(next.references));
          })
        }
      >
        Tambah pustaka
      </Button>
    </div>
  );
}
