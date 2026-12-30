"use client";

import { useRef } from "react";
import { TextArea } from "@/components/ui/controls";
import { sentenceAt } from "@/lib/text";
import { useEditor } from "./context";

const TOOL =
  "min-h-9 rounded-md bg-transparent px-2 py-1 text-sm font-medium text-soft hover:bg-tint hover:text-ink disabled:opacity-55";

/** Kotak teks dengan tombol miring, sitasi, dan rujukan gambar atau tabel. */
export function MarkedTextArea({
  blockId,
  label,
  value,
  placeholder,
  perLine = false,
  onChange,
}: {
  blockId: string;
  label: string;
  value: string;
  placeholder?: string;
  /** Tiap baris dihitung sebagai satu butir daftar. */
  perLine?: boolean;
  onChange: (value: string) => void;
}) {
  const { draft, preview, setActive } = useEditor();
  const input = useRef<HTMLTextAreaElement>(null);
  const assets = Object.entries(preview?.assets ?? {});

  function track() {
    const element = input.current;
    if (!element) return;
    const caret = element.selectionStart;
    const sentence = perLine
      ? element.value.slice(0, caret).split("\n").length - 1
      : sentenceAt(element.value, caret);
    setActive({ blockId, sentence });
  }

  function edit(transform: (selected: string) => string) {
    const element = input.current;
    if (!element) return;
    const { selectionStart: start, selectionEnd: end } = element;
    const inserted = transform(value.slice(start, end));
    onChange(value.slice(0, start) + inserted + value.slice(end));
    requestAnimationFrame(() => {
      element.focus();
      element.setSelectionRange(start + inserted.length, start + inserted.length);
    });
  }

  function insert(marker: string) {
    const start = input.current?.selectionStart ?? value.length;
    const end = input.current?.selectionEnd ?? value.length;
    const lead = /\S$/.test(value.slice(0, start)) ? " " : "";
    const trail = /^[\p{L}\p{N}]/u.test(value.slice(end)) ? " " : "";
    edit(() => lead + marker + trail);
  }

  return (
    <div>
      <TextArea
        ref={input}
        id={blockId}
        className="rounded-none border-x-0 border-t-0 border-b-0 px-3.5 pt-1 focus-visible:-outline-offset-2"
        aria-label={label}
        value={value}
        placeholder={placeholder}
        onChange={(event) => {
          onChange(event.target.value);
          track();
        }}
        onSelect={track}
        onFocus={track}
      />
      <div className="flex flex-wrap gap-1 px-1.5 pb-1.5">
        <button
          type="button"
          className={`${TOOL} italic`}
          title="Pilih kata, lalu klik untuk membuatnya miring"
          onClick={() => edit((selected) => `*${selected || "istilah asing"}*`)}
        >
          Miring
        </button>
        <select
          className={`${TOOL} w-37`}
          aria-label="Sisipkan sitasi"
          value=""
          disabled={draft.references.length === 0}
          onChange={(event) => insert(`[@${event.target.value}]`)}
        >
          <option value="">
            {draft.references.length ? "Sisipkan sitasi" : "Pustaka masih kosong"}
          </option>
          {draft.references.map((reference) => (
            <option key={reference.key} value={reference.key}>
              {reference.title.slice(0, 60) || reference.key}
            </option>
          ))}
        </select>
        {assets.length > 0 && (
          <select
            className={`${TOOL} w-42`}
            aria-label="Rujuk gambar, tabel, atau rumus"
            value=""
            onChange={(event) => insert(`[#${event.target.value}]`)}
          >
            <option value="">Rujuk gambar, tabel …</option>
            {assets.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        )}
      </div>
    </div>
  );
}
