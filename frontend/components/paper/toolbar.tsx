"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { searchWorks, toReference, type Work } from "@/lib/crossref";
import { newReference } from "@/lib/draft";
import { DRAWINGS, type DrawingKind } from "@/lib/drawing";
import type { FeatureId } from "@/lib/features";
import {
  addSection,
  insertNear,
  insertNew,
  moveAt,
  ownerOf,
  readText,
  removeAt,
  restyle,
  shift,
  spotOf,
  styleAt,
  type TextStyle,
} from "@/lib/paper";
import { READY_TABLES, readyTable, TABLE_GROUPS } from "@/lib/ready-tables";
import { parseRich, toMarked } from "@/lib/rich";
import { plain } from "@/lib/text";
import type { BlockType, Draft, Preview, Reference } from "@/lib/types";
import type { PaperHandle } from "./paper";
import { italicized, readCaret } from "./rich-dom";

const ICONS = {
  undo: "M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3",
  redo: "m15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12h3",
  italic: "M11 5h7M6 19h7M14.5 5l-5 14",
  cite: "M7 7h4v5c0 2.5-1.5 4-4 5M14 7h4v5c0 2.5-1.5 4-4 5",
  link: "M4 5h16v11H4zM4 20h10M8 12l3-3 2 2 3-3",
  figure: "M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4",
  table: "M4 5h16v14H4zM4 10h16M10 5v14",
  equation: "M18 5H7l6 7-6 7h11",
  section: "M4 6h16M4 12h10M4 18h10M19 14v6M16 17h6",
  up: "m6 14 6-6 6 6",
  down: "m6 10 6 6 6-6",
  trash: "M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13",
};

function Tool({
  icon,
  label,
  text,
  disabled,
  pressed,
  spot,
  why,
  onHint,
  onClick,
}: {
  icon: keyof typeof ICONS;
  label: string;
  /** Tulisan di bawah ikon. Tanpa ini, namanya muncul saat disorot. */
  text?: string;
  disabled?: boolean;
  pressed?: boolean;
  /** Tempat fitur ini di panduan. */
  spot?: FeatureId;
  /** Yang harus dilakukan dulu. Dengan ini, alat yang mati tetap bisa ditekan dan memberi tahu. */
  why?: string;
  onHint?: (message: string) => void;
  onClick: () => void;
}) {
  const explains = disabled && Boolean(why);
  return (
    <button
      type="button"
      aria-label={label}
      title={explains ? why : label}
      data-fitur={spot}
      aria-expanded={pressed}
      disabled={disabled && !explains}
      aria-disabled={explains || undefined}
      className={`flex h-12 shrink-0 flex-col items-center justify-center gap-0.5 rounded-lg px-1.5 text-xs font-medium hover:bg-well disabled:opacity-40 aria-disabled:opacity-55 aria-expanded:bg-tint aria-expanded:text-cover ${text ? "min-w-14 xl:max-2xl:min-w-12 xl:max-2xl:px-1" : "min-w-10 max-xl:min-w-11"}`}
      // Kursor tetap di teks, supaya tombolnya tahu harus bekerja di mana.
      onMouseDown={(event) => event.preventDefault()}
      onClick={explains ? () => onHint?.(why!) : onClick}
    >
      <svg
        aria-hidden
        width="19"
        height="19"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={ICONS[icon]} />
      </svg>
      {text && <span aria-hidden>{text}</span>}
    </button>
  );
}

const Gap = () => <span aria-hidden className="mx-1 h-6 w-px shrink-0 bg-line" />;

const STYLES: [TextStyle, string][] = [
  ["paragraph", "Teks biasa"],
  ["sub2", "Judul subbab"],
  ["sub3", "Judul sub-subbab"],
  ["ordered", "Daftar 1, 2, 3"],
  ["bullet", "Daftar titik"],
];

const nameOfReference = (reference: Reference) =>
  (reference.type === "manual" ? reference.text : reference.title).replaceAll("*", "");
const authorsOf = (names: string[]) =>
  names.length > 2 ? `${names[0]} dkk.` : names.filter(Boolean).join(" dan ");

/** Kotak pilihan di bawah alat. Escape atau klik di luar menutupnya. */
function Popover({
  label,
  onClose,
  children,
}: {
  label: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const outside = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) onClose();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    // Klik yang membuka kotak ini belum selesai saat efek dipasang.
    const timer = setTimeout(() => document.addEventListener("pointerdown", outside));
    document.addEventListener("keydown", escape);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [onClose]);
  return (
    <div
      ref={box}
      role="dialog"
      aria-label={label}
      className="absolute top-full left-1/2 z-20 mt-1 max-h-[min(30rem,60dvh)] w-[min(30rem,calc(100vw-1.5rem))] -translate-x-1/2 overflow-y-auto rounded-xl bg-paper p-3 shadow-pop"
    >
      {children}
    </div>
  );
}

const OPTION =
  "flex w-full flex-col items-start rounded-md px-3 py-2 text-left hover:bg-well focus-visible:bg-well disabled:opacity-50";

function CitePopover({
  draft,
  preview,
  onPick,
  onAdd,
  onManual,
  onClose,
}: {
  draft: Draft;
  preview: Preview | null;
  onPick: (key: string) => void;
  onAdd: (reference: Reference) => void;
  onManual: () => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [state, setState] = useState<"diam" | "mencari" | "gagal" | "selesai">("diam");
  const [works, setWorks] = useState<Work[]>([]);
  const inputId = useId();
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const own = draft.references.filter((reference) => {
    const text = `${nameOfReference(reference)} ${reference.authors.join(" ")}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });

  async function search() {
    if (!query.trim()) return;
    setState("mencari");
    try {
      setWorks(await searchWorks(query));
      setState("selesai");
    } catch {
      setState("gagal");
    }
  }

  return (
    <Popover label="Sisipkan sitasi" onClose={onClose}>
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void search();
        }}
      >
        <label htmlFor={inputId} className="sr-only">
          Judul, penulis, atau DOI
        </label>
        <input
          id={inputId}
          autoFocus
          type="search"
          className="min-w-0 grow rounded-md border border-edge px-3 py-2 text-base sm:text-[0.95rem]"
          placeholder="Judul, penulis, atau tempel DOI"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setState("diam");
          }}
        />
        <button
          type="submit"
          disabled={!query.trim() || state === "mencari"}
          className="min-h-11 shrink-0 rounded-md bg-cover px-4 text-sm font-semibold text-white hover:bg-cover-deep disabled:opacity-55"
        >
          {state === "mencari" ? "Mencari…" : "Cari"}
        </button>
      </form>

      {own.length > 0 && (
        <>
          <p className="px-3 pt-3 pb-1 text-sm text-soft">Pustaka di laporan ini</p>
          <ul>
            {own.map((reference) => (
              <li key={reference.key}>
                <button type="button" className={OPTION} onClick={() => onPick(reference.key)}>
                  <span className="line-clamp-2 font-medium">
                    {preview?.citations[reference.key]}{" "}
                    {nameOfReference(reference) || "Pustaka tanpa judul"}
                  </span>
                  <span className="text-sm text-soft">
                    {[authorsOf(reference.authors), reference.year].filter(Boolean).join(", ")}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      <div aria-live="polite">
        {state === "gagal" && (
          <p className="px-3 py-3 text-sm">
            Pencarian tidak merespons. Periksa koneksi, lalu coba lagi.
          </p>
        )}
        {state === "selesai" && !works.length && (
          <p className="px-3 py-3 text-sm">
            Tidak ditemukan. Coba judul lengkapnya, atau tulis sendiri.
          </p>
        )}
        {state === "selesai" && works.length > 0 && (
          <>
            <p className="px-3 pt-3 pb-1 text-sm text-soft">Hasil dari Crossref</p>
            <ul>
              {works.map((work, index) => {
                const reference = toReference(work, draft.references);
                return (
                  <li key={work.DOI ?? index}>
                    <button type="button" className={OPTION} onClick={() => onAdd(reference)}>
                      <span className="line-clamp-2 font-medium">{reference.title}</span>
                      <span className="line-clamp-1 text-sm text-soft">
                        {[authorsOf(reference.authors), reference.container, reference.year]
                          .filter(Boolean)
                          .join(", ")}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
      {state === "diam" && !own.length && (
        <p className="px-3 py-3 text-sm text-soft">
          Cari artikel, buku, atau prosiding. Penulis, tahun, dan nama jurnalnya terisi sendiri.
        </p>
      )}
      <button type="button" className={`${OPTION} mt-1 font-semibold text-cover`} onClick={onManual}>
        Tulis pustaka sendiri
      </button>
    </Popover>
  );
}

function AssetPopover({
  draft,
  preview,
  onPick,
  onClose,
}: {
  draft: Draft;
  preview: Preview | null;
  onPick: (id: string) => void;
  onClose: () => void;
}) {
  const labels = { assets: preview?.assets ?? {}, citations: preview?.citations ?? {} };
  const assets = draft.chapters
    .flatMap((chapter) => chapter.sections.flatMap((section) => section.blocks))
    .filter((block) => labels.assets[block.id]);
  return (
    <Popover label="Rujuk gambar, tabel, atau rumus" onClose={onClose}>
      {assets.length ? (
        <ul>
          {assets.map((block) => (
            <li key={block.id}>
              <button type="button" className={OPTION} onClick={() => onPick(block.id)}>
                <span className="font-medium">{labels.assets[block.id]}</span>{" "}
                <span className="text-soft">
                  {block.type === "figure" || block.type === "table"
                    ? plain(block.caption, labels)
                    : block.type === "equation" && block.text}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-3 py-3 text-sm text-soft">
          Belum ada gambar, tabel, atau rumus bernomor. Sisipkan dulu, lalu sebut nomornya di sini.
        </p>
      )}
    </Popover>
  );
}

function FigurePopover({
  onUpload,
  onDraw,
  onClose,
}: {
  onUpload: () => void;
  onDraw: (kind: DrawingKind) => void;
  onClose: () => void;
}) {
  return (
    <Popover label="Sisipkan gambar" onClose={onClose}>
      <button type="button" className={OPTION} onClick={onUpload}>
        <span className="font-medium">Unggah gambar</span>
        <span className="block text-sm text-soft">Foto, tangkapan layar, atau gambar jadi</span>
      </button>
      <p className="px-3 pt-3 pb-1 text-sm text-soft">Buat di sini, tinggal isi datanya</p>
      <ul className="grid sm:grid-cols-2">
        {DRAWINGS.map(({ kind, name, detail }) => (
          <li key={kind}>
            <button type="button" className={`${OPTION} h-full`} onClick={() => onDraw(kind)}>
              <span className="font-medium">{name}</span>
              <span className="block text-sm leading-snug text-soft">{detail}</span>
            </button>
          </li>
        ))}
      </ul>
    </Popover>
  );
}

function TablePopover({
  onPick,
  onClose,
}: {
  /** Tanpa ID berarti tabel kosong. */
  onPick: (id?: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const found = READY_TABLES.filter((item) => {
    const text = `${item.name} ${item.detail} ${item.group} ${item.headers.join(" ")}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
  return (
    <Popover label="Sisipkan tabel" onClose={onClose}>
      <button type="button" className={OPTION} onClick={() => onPick()}>
        <span className="font-medium">Tabel kosong</span>
        <span className="block text-sm text-soft">Atur sendiri, atau tempel dari Excel</span>
      </button>
      <input
        type="search"
        aria-label="Cari tabel siap pakai"
        className="mt-2 w-full rounded-md border border-edge px-3 py-2 text-base sm:text-[0.95rem]"
        placeholder="Cari tabel, misalnya anggaran"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      {TABLE_GROUPS.map((group) => {
        const items = found.filter((item) => item.group === group);
        return (
          items.length > 0 && (
            <div key={group}>
              <p className="px-3 pt-3 pb-1 text-sm text-soft">{group}</p>
              <ul className="grid sm:grid-cols-2">
                {items.map(({ id, name, detail }) => (
                  <li key={id}>
                    <button type="button" className={`${OPTION} h-full`} onClick={() => onPick(id)}>
                      <span className="font-medium">{name}</span>
                      <span className="block text-sm leading-snug text-soft">{detail}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )
        );
      })}
      {!found.length && (
        <p className="px-3 py-3 text-sm">Tidak ada yang cocok. Pakai tabel kosong di atas.</p>
      )}
    </Popover>
  );
}

/** Alat seperti di Word. Bekerja di tempat kursor terakhir berada. */
export function Toolbar({
  draft,
  preview,
  spot,
  paper,
  undo,
  redo,
  canUndo,
  canRedo,
  updateWithUndo,
  onReferences,
  onHint,
}: {
  draft: Draft;
  preview: Preview | null;
  spot: string;
  paper: React.RefObject<PaperHandle | null>;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  updateWithUndo: (message: string, recipe: (draft: Draft) => void) => void;
  onReferences: (key?: string) => void;
  /** Beri tahu cara memakai alat yang sedang mati. */
  onHint: (message: string) => void;
}) {
  const [menu, setMenu] = useState<{ kind: "@" | "#" | "gambar" | "tabel"; key: string; at: number } | null>(null);
  const owner = spot ? ownerOf(spot) : null;
  const inBody = owner?.kind === "isi";
  const direct = inBody && owner.id === spotOf(spot).id;
  const style = direct ? styleAt(draft, owner.id) : null;
  const isHeading = style === "sub2" || style === "sub3";
  const isPlain = direct && !isHeading && style !== null;
  const canMark = isPlain || /^(ket|sumber|sel|depan):/.test(spot);

  const element = () => document.querySelector<HTMLElement>(`[data-key="${CSS.escape(spot)}"]`);

  function openMenu(kind: "@" | "#") {
    const root = element();
    if (!root) return;
    const at = readCaret(root)?.end ?? parseRich(readText(draft, spot)).length;
    setMenu({ kind, key: spot, at });
  }

  /** Taruh rujukan di posisi kursor saat menunya dibuka, dengan spasi seperlunya. */
  function insertMarker(id: string, extra?: (draft: Draft) => void) {
    if (menu?.kind !== "@" && menu?.kind !== "#") return;
    const { key, at, kind } = menu;
    setMenu(null);
    if (extra) paper.current?.run((next) => extra(next));
    const units = parseRich(readText(draft, key));
    const letter = (text: string) => ({ text, italic: false });
    const before = units[at - 1];
    const added = [
      ...(before && (before.marker || /\S/.test(before.text)) ? [letter(" ")] : []),
      { text: "", italic: false, marker: { kind, id } },
    ];
    units.splice(at, 0, ...added);
    paper.current?.write(key, toMarked(units), at + added.length);
  }

  function italic() {
    const root = element();
    const next = root && italicized(root);
    if (next) paper.current?.write(spot, next.value, next.start, next.end);
    else root?.focus();
  }

  const insertAt = (put: (next: Draft, id: string) => ReturnType<typeof insertNew>) =>
    paper.current?.run((next) => {
      if (!owner) return;
      const id =
        owner.kind === "bab"
          ? next.chapters.find((chapter) => chapter.id === owner.id)?.sections[0]?.id
          : owner.id;
      return id ? put(next, id) : undefined;
    }, true);
  const insert = (type: BlockType) => insertAt((next, id) => insertNew(next, id, type));

  const reorder = (offset: -1 | 1) =>
    paper.current?.run((next) => {
      if (!owner) return;
      if (owner.kind === "isi") moveAt(next, owner.id, offset);
      else
        shift(
          next.chapters,
          next.chapters.findIndex((chapter) => chapter.id === owner.id),
          offset,
        );
      return { key: spot, at: -1 };
    }, true);

  function remove() {
    if (!owner) return;
    if (owner.kind === "bab") {
      const title = readText(draft, spot) || "Bab";
      updateWithUndo(`${title} dihapus.`, (next) => {
        next.chapters = next.chapters.filter((chapter) => chapter.id !== owner.id);
      });
      return;
    }
    const name = isHeading
      ? `Subbab ${readText(draft, spot)} dan isinya`
      : (preview?.assets[owner.id] ?? (style === "paragraph" ? "Paragraf" : "Bagian ini"));
    updateWithUndo(`${name} dihapus.`, (next) => removeAt(next, owner.id));
  }

  const inText = {
    why: owner
      ? "Alat ini untuk teks. Klik paragrafnya dulu, lalu tekan lagi."
      : "Klik dulu tempat menulisnya di kertas, lalu tekan lagi.",
    onHint,
  };
  const inChapter = { why: "Klik dulu bagian bab di kertas, lalu tekan lagi.", onHint };
  const what = owner?.kind === "bab" ? "bab" : isHeading ? "subbab" : "bagian ini";

  return (
    <div className="relative z-10 shrink-0 border-b border-line bg-paper">
      <div
        role="toolbar"
        aria-label="Alat menulis"
        // Bisa digulir dengan papan ketik walau semua alatnya sedang mati.
        tabIndex={owner ? undefined : 0}
        className="flex items-center overflow-x-auto px-2 py-1.5 [scrollbar-width:none] xl:justify-center-safe"
      >
        <Tool icon="undo" spot="urungkan" label="Urungkan (Ctrl+Z)" disabled={!canUndo} onClick={undo} />
        <Tool icon="redo" label="Ulangi (Ctrl+Y)" disabled={!canRedo} onClick={redo} />
        <label className="shrink-0">
          <span className="sr-only">Gaya teks</span>
          <select
            className="mx-1 h-11 rounded-lg xl:max-2xl:w-34 border border-edge bg-paper px-2 text-sm font-medium disabled:opacity-45"
            value={style ?? ""}
            disabled={style === null}
            onChange={(event) =>
              paper.current?.run(
                (next) => restyle(next, spotOf(spot), event.target.value as TextStyle),
                true,
              )
            }
          >
            {style === null && <option value="">Gaya teks</option>}
            {STYLES.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <Tool
          icon="italic"
          label="Huruf miring (Ctrl+I)"
          {...inText}
          text="Miring"
          disabled={!canMark && spot !== "sampul:title"}
          onClick={italic}
        />
        <Tool
          icon="cite"
          label="Sisipkan sitasi"
          spot="sitasi"
          {...inText}
          text="Sitasi"
          disabled={!canMark}
          pressed={menu?.kind === "@"}
          onClick={() => openMenu("@")}
        />
        <Tool
          icon="link"
          label="Rujuk gambar, tabel, atau rumus"
          spot="rujuk"
          {...inText}
          text="Rujuk"
          disabled={!canMark}
          pressed={menu?.kind === "#"}
          onClick={() => openMenu("#")}
        />
        <Gap />
        <Tool
          icon="section"
          label="Tambah subbab"
          {...inChapter}
          text="Subbab"
          disabled={!owner}
          onClick={() => paper.current?.run((next) => addSection(next, owner!.id), true)}
        />
        <Tool
          icon="figure"
          label="Sisipkan gambar"
          spot="sisip-gambar"
          {...inChapter}
          text="Gambar"
          disabled={!owner}
          pressed={menu?.kind === "gambar"}
          onClick={() => setMenu({ kind: "gambar", key: spot, at: 0 })}
        />
        <Tool
          icon="table"
          label="Sisipkan tabel"
          spot="tabel"
          {...inChapter}
          text="Tabel"
          disabled={!owner}
          pressed={menu?.kind === "tabel"}
          onClick={() => setMenu({ kind: "tabel", key: spot, at: 0 })}
        />
        <Tool
          icon="equation"
          label="Sisipkan rumus"
          spot="rumus"
          {...inChapter}
          text="Rumus"
          disabled={!owner}
          onClick={() => insert("equation")}
        />
        <Gap />
        <Tool icon="up" label={`Naikkan ${what}`} disabled={!owner} onClick={() => reorder(-1)} />
        <Tool icon="down" label={`Turunkan ${what}`} disabled={!owner} onClick={() => reorder(1)} />
        <Tool
          icon="trash"
          label={`Hapus ${what}`}
          disabled={!owner || (owner.kind === "bab" && draft.chapters.length === 1)}
          onClick={remove}
        />
      </div>
      {menu?.kind === "@" && (
        <CitePopover
          draft={draft}
          preview={preview}
          onClose={() => setMenu(null)}
          onPick={insertMarker}
          onAdd={(reference) =>
            insertMarker(reference.key, (next) => {
              next.references.push(reference);
            })
          }
          onManual={() => {
            const reference = { ...newReference(draft.references), type: "manual" as const };
            insertMarker(reference.key, (next) => {
              next.references.push(reference);
            });
            onReferences(reference.key);
          }}
        />
      )}
      {menu?.kind === "gambar" && (
        <FigurePopover
          onClose={() => setMenu(null)}
          onUpload={() => {
            setMenu(null);
            insert("figure");
          }}
          onDraw={(kind) => {
            setMenu(null);
            paper.current?.draw(spot, kind, undefined, true);
          }}
        />
      )}
      {menu?.kind === "tabel" && (
        <TablePopover
          onClose={() => setMenu(null)}
          onPick={(id) => {
            setMenu(null);
            if (!id) insert("table");
            else
              insertAt((next, near) => {
                const table = readyTable(id);
                insertNear(next, near, table);
                const column = table.rows[0][0] ? 1 : 0;
                return { key: `sel:${table.id}:1:${column}`, at: 0 };
              });
          }}
        />
      )}
      {menu?.kind === "#" && (
        <AssetPopover
          draft={draft}
          preview={preview}
          onClose={() => setMenu(null)}
          onPick={insertMarker}
        />
      )}
    </div>
  );
}
