"use client";

import { useState } from "react";
import { Choices, Field, TextInput } from "@/components/ui/controls";
import { ImageInput } from "@/components/ui/image-input";
import { changeDocType, DOC_TYPES } from "@/lib/draft";
import type { Identity } from "@/lib/types";
import { useEditor } from "./context";

type TextKey = {
  [Key in keyof Identity]: Identity[Key] extends string ? Key : never;
}[keyof Identity];

function YearInput({
  year,
  onChange,
}: {
  year: number | null;
  onChange: (year: number | null) => void;
}) {
  const [text, setText] = useState(String(year ?? ""));
  // Tahun yang belum lengkap disimpan sebagai null, tetapi ketikannya tetap tampil.
  const shown = year !== null && Number(text) !== year ? String(year) : text;
  return (
    <TextInput
      inputMode="numeric"
      maxLength={4}
      value={shown}
      onChange={(event) => {
        setText(event.target.value);
        const next = Number(event.target.value);
        onChange(next >= 1990 && next <= 2100 ? next : null);
      }}
    />
  );
}

export function IdentityForm() {
  const { draft, update } = useEditor();
  const { identity } = draft;
  const isInternship = identity.doc_type === "magang";

  const bind = (key: Exclude<TextKey, "doc_type">) => ({
    value: identity[key],
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
      const { value } = event.target;
      update((next) => {
        next.identity[key] = value;
      });
    },
  });

  return (
    <div className="space-y-6">
      <Choices
        legend="Jenis dokumen"
        name="jenis"
        value={identity.doc_type}
        options={Object.entries(DOC_TYPES).map(([value, label]) => ({
          value: value as Identity["doc_type"],
          label,
        }))}
        onChange={(value) => update((next) => changeDocType(next, value))}
      />
      <Field label="Judul">
        <TextInput
          id="judul"
          placeholder="Pengaruh Jarak terhadap Kuat Sinyal WiFi"
          {...bind("title")}
        />
      </Field>
      {isInternship ? (
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Tempat magang atau KP">
            <TextInput placeholder="PT Contoh Nusantara" {...bind("course")} />
          </Field>
          <Field label="Periode">
            <TextInput placeholder="1 Juli - 14 Agustus 2026" {...bind("period")} />
          </Field>
        </div>
      ) : (
        <Field label="Mata kuliah">
          <TextInput {...bind("course")} />
        </Field>
      )}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Nama">
          <TextInput id="nama" autoComplete="name" {...bind("author")} />
        </Field>
        <Field label="NIM">
          <TextInput inputMode="numeric" {...bind("student_id")} />
        </Field>
        <Field label="Program studi">
          <TextInput placeholder="S1 Teknik Telekomunikasi" {...bind("study_program")} />
        </Field>
        <Field label="Fakultas">
          <TextInput placeholder="Fakultas Teknik Elektro" {...bind("faculty")} />
        </Field>
        <Field label="Universitas" className="sm:col-span-2">
          <TextInput {...bind("university")} />
        </Field>
        <Field label={isInternship ? "Pembimbing akademik" : "Dosen pengampu"}>
          <TextInput placeholder="Lengkap dengan gelar" {...bind("supervisor")} />
        </Field>
        <Field label={isInternship ? "NIP pembimbing akademik" : "NIP dosen"}>
          <TextInput inputMode="numeric" {...bind("supervisor_id")} />
        </Field>
        {isInternship && (
          <>
            <Field label="Pembimbing lapangan">
              <TextInput {...bind("field_supervisor")} />
            </Field>
            <Field label="NIP pembimbing lapangan">
              <TextInput inputMode="numeric" {...bind("field_supervisor_id")} />
            </Field>
          </>
        )}
        <Field label="Tahun">
          <YearInput
            year={identity.year}
            onChange={(year) =>
              update((next) => {
                next.identity.year = year;
              })
            }
          />
        </Field>
      </div>
      <div>
        <p className="mb-1.5 text-sm font-semibold">Logo kampus (opsional)</p>
        <ImageInput
          label="Pilih logo"
          maxSide={600}
          value={identity.logo}
          onChange={(logo) =>
            update((next) => {
              next.identity.logo = logo;
            })
          }
        />
      </div>
    </div>
  );
}
