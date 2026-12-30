"use client";

import { useRef, useState } from "react";
import { Button, Field, TextInput } from "@/components/ui/controls";
import { ImageInput } from "@/components/ui/image-input";
import type { Identity } from "@/lib/types";
import { TELKOM_PROGRAMS } from "@/lib/telkom";
import { REMEMBERED, rememberProfile } from "@/lib/use-draft";
import { useEditor } from "@/components/form/context";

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

const MAX_MEMBERS = 9;

function Members() {
  const { draft, update } = useEditor();
  const { members, group_name: groupName } = draft.identity;
  const list = useRef<HTMLUListElement>(null);

  function add() {
    update((next) => {
      next.identity.members.push({ name: "", student_id: "" });
    });
    // Isian baru baru ada setelah render berikutnya.
    requestAnimationFrame(() =>
      list.current?.querySelector<HTMLInputElement>("li:last-child input")?.focus(),
    );
  }

  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-semibold">Anggota kelompok lain</legend>
      <ul ref={list} className="space-y-4">
        {members.map((member, index) => (
          <li
            key={index}
            className="grid grid-cols-[1fr_auto] gap-2 "
          >
            <TextInput
              aria-label={`Nama anggota ${index + 2}`}
              placeholder="Nama"
              className="col-span-2"
              value={member.name}
              onChange={({ target }) =>
                update((next) => {
                  next.identity.members[index].name = target.value;
                })
              }
            />
            <TextInput
              aria-label={`NIM anggota ${index + 2}`}
              placeholder="NIM"
              inputMode="numeric"
              value={member.student_id}
              onChange={({ target }) =>
                update((next) => {
                  next.identity.members[index].student_id = target.value;
                })
              }
            />
            <Button
              kind="danger"
              aria-label={`Hapus anggota ${index + 2}`}
              onClick={() =>
                update((next) => {
                  next.identity.members.splice(index, 1);
                })
              }
            >
              Hapus
            </Button>
          </li>
        ))}
      </ul>
      {members.length < MAX_MEMBERS && (
        <Button className={members.length ? "mt-3" : ""} onClick={add}>
          Tambah anggota
        </Button>
      )}
      {members.length > 0 && draft.identity.doc_type !== "capstone" && (
        <Field label="Nama kelompok (opsional)" className="mt-5">
          <TextInput
            placeholder="Kelompok 3"
            value={groupName}
            onChange={({ target }) =>
              update((next) => {
                next.identity.group_name = target.value;
              })
            }
          />
        </Field>
      )}
    </fieldset>
  );
}

const SUPERVISORS = {
  coursework: ["Dosen pengampu", "NIP dosen"],
  magang: ["Pembimbing akademik", "NIP pembimbing akademik"],
  book: ["Pembimbing I", "NIP pembimbing I"],
};

/** Semua isian sampul dalam satu daftar, termasuk yang tidak tampil di kertas. */
export function IdentityPanel() {
  const { draft, update } = useEditor();
  const { identity } = draft;
  const type = identity.doc_type;
  const isInternship = type === "magang";
  const isThesis = type === "ta";
  const isCapstone = type === "capstone";
  const hasTwoSupervisors = isThesis || isCapstone;
  const isCoursework = !isInternship && !hasTwoSupervisors;
  const [supervisor, supervisorId] =
    SUPERVISORS[isInternship ? "magang" : hasTwoSupervisors ? "book" : "coursework"];

  const bind = (key: Exclude<TextKey, "doc_type" | "capstone_doc">) => ({
    value: identity[key],
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
      const { value } = event.target;
      if ((REMEMBERED as readonly string[]).includes(key)) void rememberProfile({ [key]: value });
      update((next) => {
        next.identity[key] = value;
      });
    },
  });

  const telkom = draft.format.guideline === "telkom";

  /** Fakultas ikut terisi selama belum diganti dengan nama lain. */
  function chooseProgram(program: string) {
    const faculties: string[] = ["", ...Object.values(TELKOM_PROGRAMS)];
    const faculty =
      telkom && faculties.includes(identity.faculty) ? TELKOM_PROGRAMS[program] : undefined;
    const filled = { study_program: program, ...(faculty && { faculty }) };
    void rememberProfile(filled);
    update((next) => {
      Object.assign(next.identity, filled);
    });
  }

  return (
    <div className="space-y-4">
      <datalist id="prodi">
        {Object.keys(TELKOM_PROGRAMS).map((program) => (
          <option key={program} value={program} />
        ))}
      </datalist>
      <Field label="Judul">
        <TextInput
          id="judul"
          placeholder="Pengaruh Jarak terhadap Kuat Sinyal WiFi"
          {...bind("title")}
        />
      </Field>
      {(isThesis || (isCapstone && identity.capstone_doc === "buku")) && (
        <Field label="Judul dalam bahasa Inggris">
          <TextInput lang="en" {...bind("title_en")} />
        </Field>
      )}
      {isInternship && (
        <div className="grid gap-4">
          <Field label="Tempat magang atau KP">
            <TextInput placeholder="PT Contoh Nusantara" {...bind("course")} />
          </Field>
          <Field label="Periode">
            <TextInput placeholder="1 Juli - 14 Agustus 2026" {...bind("period")} />
          </Field>
        </div>
      )}
      {isCoursework && (
        <div className="grid gap-4">
          <Field label={type === "praktikum" ? "Mata kuliah atau praktikum" : "Mata kuliah"}>
            <TextInput {...bind("course")} />
          </Field>
          <Field label="Kelas (opsional)">
            <TextInput placeholder="TT-46-01" {...bind("class_name")} />
          </Field>
        </div>
      )}
      <div className="grid gap-4">
        <Field label="Nama">
          <TextInput id="nama" autoComplete="name" {...bind("author")} />
        </Field>
        <Field label="NIM">
          <TextInput inputMode="numeric" {...bind("student_id")} />
        </Field>
      </div>
      {!isThesis && <Members />}
      <div className="grid gap-4">
        <Field label="Program studi">
          <TextInput
            list={telkom ? "prodi" : undefined}
            placeholder="S1 Teknik Telekomunikasi"
            {...bind("study_program")}
            onChange={(event) => chooseProgram(event.target.value)}
          />
        </Field>
        <Field label="Fakultas">
          <TextInput placeholder="Fakultas Teknik Elektro" {...bind("faculty")} />
        </Field>
        <Field label="Universitas">
          <TextInput {...bind("university")} />
        </Field>
        <Field label={supervisor}>
          <TextInput placeholder="Lengkap dengan gelar" {...bind("supervisor")} />
        </Field>
        {!isCoursework && (
          <Field label={supervisorId}>
            <TextInput inputMode="numeric" {...bind("supervisor_id")} />
          </Field>
        )}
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
        {hasTwoSupervisors && (
          <>
            <Field label="Pembimbing II">
              <TextInput {...bind("supervisor_2")} />
            </Field>
            <Field label="NIP pembimbing II">
              <TextInput inputMode="numeric" {...bind("supervisor_2_id")} />
            </Field>
          </>
        )}
        {type === "praktikum" && (
          <Field label="Asisten praktikum (opsional)">
            <TextInput {...bind("assistant")} />
          </Field>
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
          onChange={(logo) => {
            void rememberProfile({ logo });
            update((next) => {
              next.identity.logo = logo;
            });
          }}
        />
        <p className="mt-1 text-sm text-soft">
          Muncul di sampul. Logo, nama, dan identitas kampusmu diingat di browser ini untuk laporan
          berikutnya.
        </p>
      </div>
      <details className="border-t border-desk-deep pt-4">
        <summary className="py-1 font-semibold">Detail tambahan, boleh dilewati</summary>
        <div className="mt-4 space-y-4">
          <div className="grid gap-4">
            <Field label="Kota">
              <TextInput {...bind("city")} />
            </Field>
            {isCoursework && (
              <Field label={supervisorId}>
                <TextInput inputMode="numeric" {...bind("supervisor_id")} />
              </Field>
            )}
          </div>
          <div>
            <p className="mb-1.5 text-sm font-semibold">Gambar kaki halaman (opsional)</p>
            <ImageInput
              label="Pilih gambar"
              maxSide={1800}
              value={identity.footer_image}
              onChange={(footer) => {
                void rememberProfile({ footer_image: footer });
                update((next) => {
                  next.identity.footer_image = footer;
                });
              }}
            />
            <p className="mt-1 text-sm text-soft">
              Misalnya alamat kampus di bagian bawah dokumen CD. Tampil di semua halaman kecuali
              sampul.
            </p>
          </div>
        </div>
      </details>
    </div>
  );
}
