"use client";

import { useState } from "react";
import { Button, Field, Select, TextArea, TextInput } from "@/components/ui/controls";
import { newReference } from "@/lib/draft";
import type { Reference } from "@/lib/types";
import { useEditor } from "@/components/form/context";

type TextKey = Exclude<keyof Reference, "key" | "type" | "authors" | "text">;

const TYPES: Record<Reference["type"], string> = {
  book: "Buku",
  journal: "Artikel jurnal",
  conference: "Prosiding konferensi",
  website: "Situs web",
  manual: "Tulis lengkap sendiri",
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
  manual: [],
};

function ReferenceEditor({
  reference,
  index,
  focused,
}: {
  reference: Reference;
  index: number;
  focused: boolean;
}) {
  const { preview, update, updateWithUndo } = useEditor();
  const manual = reference.type === "manual";
  const name = (manual ? reference.text : reference.title).replace(/\*/g, "");
  const label = name || `Pustaka ${index + 1}`;
  // Yang sudah terisi dilipat, supaya daftar panjang tetap mudah dilihat.
  const [open] = useState(!name || focused);

  const edit = (recipe: (target: Reference) => void) =>
    update((next) => {
      const target = next.references.find((item) => item.key === reference.key);
      if (target) recipe(target);
    });
  const bind = (key: TextKey) => ({
    value: reference[key],
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
      const { value } = event.target;
      edit((target) => {
        target[key] = value;
      });
    },
  });

  return (
    <details open={open} className="group border-t border-desk-deep last-of-type:border-b">
      <summary className="flex min-h-13 list-none items-start gap-3 py-3 hover:text-cover [&::-webkit-details-marker]:hidden">
        <span aria-hidden className="text-soft transition-transform group-open:rotate-90">
          ›
        </span>
        <span className="shrink-0 font-semibold">{preview?.citations[reference.key] ?? "…"}</span>
        <span className="line-clamp-2 min-w-0 grow">{label}</span>
      </summary>
      <div className="grid gap-4 pt-1 pb-6 ">
        <Field label="Jenis">
          <Select
            value={reference.type}
            onChange={(event) =>
              edit((target) => {
                target.type = event.target.value as Reference["type"];
              })
            }
          >
            {Object.entries(TYPES).map(([value, title]) => (
              <option key={value} value={value}>
                {title}
              </option>
            ))}
          </Select>
        </Field>
        {manual ? (
          <Field
            label="Teks pustaka"
            
            hint="Dicetak persis seperti ini. Apit judul dengan * supaya miring."
          >
            <TextArea
              id={reference.key}
              maxLength={2000}
              value={reference.text}
              placeholder="A. Penulis, *Judul Buku*. Kota: Penerbit, 2024."
              onChange={(event) =>
                edit((target) => {
                  target.text = event.target.value;
                })
              }
            />
          </Field>
        ) : (
          <>
            <Field label="Tahun">
              <TextInput inputMode="numeric" {...bind("year")} />
            </Field>
            <Field label="Judul" >
              <TextInput id={reference.key} {...bind("title")} />
            </Field>
            <Field label="Penulis" hint="Satu nama per baris, tanpa gelar.">
              <TextArea
                className="min-h-20"
                value={reference.authors.join("\n")}
                placeholder={"Theodore S. Rappaport"}
                onChange={(event) =>
                  edit((target) => {
                    target.authors = event.target.value.split("\n").slice(0, 20);
                  })
                }
              />
            </Field>
            <Field label="Lembaga" hint="Dipakai kalau tidak ada nama penulis.">
              <TextInput {...bind("organization")} />
            </Field>
            {FIELDS[reference.type].map(([key, title]) => (
              <Field key={key} label={title}>
                <TextInput {...bind(key)} />
              </Field>
            ))}
          </>
        )}
        <div >
          <Button
            kind="danger"
            className="-ml-3.5"
            onClick={() =>
              updateWithUndo(`${label.slice(0, 60)} dihapus.`, (next) => {
                next.references = next.references.filter((item) => item.key !== reference.key);
              })
            }
          >
            Hapus pustaka
          </Button>
        </div>
      </div>
    </details>
  );
}

export function ReferencesPanel({ focus }: { focus: string }) {
  const { draft, update } = useEditor();
  return (
    <div className="space-y-4">
      {draft.references.length === 0 && (
        <p className="text-soft">
          Belum ada pustaka. Cara tercepat: klik kalimat di kertas, tekan Sitasi, lalu cari judul atau
          tempel DOI-nya.
        </p>
      )}
      <div>
        {draft.references.map((reference, index) => (
          <ReferenceEditor
            // Dipasang ulang saat dituju, supaya lipatannya terbuka.
            key={`${reference.key}-${reference.key === focus}`}
            reference={reference}
            index={index}
            focused={reference.key === focus}
          />
        ))}
      </div>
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
