"use client";

import { Field, TextInput } from "@/components/ui/controls";
import { ImageInput } from "@/components/ui/image-input";
import { isFilled } from "@/lib/draft";
import type { Block, BlockType, Draft } from "@/lib/types";
import { findBlock, findSection, move, useEditor } from "./context";
import { MarkedTextArea } from "./marked-textarea";
import { Formula } from "@/components/preview/formula";
import { TableEditor } from "./table-editor";

const NAMES: Record<BlockType, string> = {
  paragraph: "Paragraf",
  list: "Daftar",
  figure: "Gambar",
  table: "Tabel",
  equation: "Rumus",
};
const SMALL =
  "min-h-9 min-w-9 rounded-md px-2 text-sm font-semibold text-soft hover:bg-tint hover:text-ink disabled:opacity-35";

export function BlockEditor({
  block,
  sectionId,
  index,
  count,
  example,
}: {
  block: Block;
  sectionId: string;
  index: number;
  count: number;
  /** Contoh kalimat untuk blok pertama subbab. */
  example?: string;
}) {
  const { preview, update, updateWithUndo } = useEditor();
  const name = preview?.assets[block.id] ?? NAMES[block.type];

  const isText = block.type === "paragraph" || block.type === "list";

  function edit<Type extends BlockType>(
    type: Type,
    recipe: (target: Extract<Block, { type: Type }>) => void,
  ) {
    update((draft) => {
      const target = findBlock(draft, block.id);
      if (target?.type === type) recipe(target as Extract<Block, { type: Type }>);
    });
  }

  function remove() {
    const recipe = (draft: Draft) => {
      findSection(draft, sectionId)?.blocks.splice(index, 1);
    };
    if (isFilled(block)) updateWithUndo(`${name} dihapus.`, recipe);
    else update(recipe);
  }

  const reorder = (offset: number) =>
    update((draft) => move(findSection(draft, sectionId)?.blocks ?? [], index, offset));

  return (
    <div className="rounded-lg border border-desk-deep focus-within:border-soft">
      <div className="flex items-center justify-between gap-2 py-1 pr-1.5 pl-3.5">
        <span className="text-sm font-semibold">{name}</span>
        <span className="flex">
          <button
            type="button"
            className={SMALL}
            aria-label={`Naikkan ${name}`}
            disabled={index === 0}
            onClick={() => reorder(-1)}
          >
            ↑
          </button>
          <button
            type="button"
            className={SMALL}
            aria-label={`Turunkan ${name}`}
            disabled={index === count - 1}
            onClick={() => reorder(1)}
          >
            ↓
          </button>
          <button type="button" className={`${SMALL} hover:text-pen`} onClick={remove}>
            Hapus
          </button>
        </span>
      </div>

      <div className={isText ? "" : "px-3.5 pt-1 pb-4"}>
        {block.type === "paragraph" && (
          <MarkedTextArea
            blockId={block.id}
            label="Isi paragraf"
            value={block.text}
            placeholder={example || "Tulis atau tempel teks. Tekan Enter untuk paragraf baru."}
            onChange={(text) =>
              edit("paragraph", (target) => {
                target.text = text;
              })
            }
          />
        )}

        {block.type === "list" && (
          <>
            <MarkedTextArea
              perLine
              blockId={block.id}
              label="Butir daftar"
              value={block.items.join("\n")}
              placeholder={example ? `${example}\n…` : "Satu butir per baris\nButir kedua"}
              onChange={(text) =>
                edit("list", (target) => {
                  target.items = text.split("\n").slice(0, 50);
                })
              }
            />
            <label className="flex w-fit cursor-pointer items-center gap-2 px-3.5 pb-3 text-sm">
              <input
                type="checkbox"
                className="accent-cover"
                checked={block.ordered}
                onChange={(event) =>
                  edit("list", (target) => {
                    target.ordered = event.target.checked;
                  })
                }
              />
              Pakai nomor 1, 2, 3
            </label>
          </>
        )}

        {block.type === "figure" && (
          <ImageInput
            id={block.id}
            label="Pilih gambar"
            value={block.image}
            onChange={(image) =>
              edit("figure", (target) => {
                target.image = image;
              })
            }
          />
        )}
        {block.type === "table" && <TableEditor block={block} />}

        {block.type === "equation" && (
          <>
            <Field
              label="Rumus"
              hint="Tulis _ untuk indeks bawah, ^ untuk pangkat, / untuk pecahan, * untuk kali, dan sqrt( ) untuk akar. Beberapa huruf dikelompokkan dengan { }."
            >
              <TextInput
                id={block.id}
                className="font-mono text-sm"
                value={block.text}
                maxLength={2000}
                spellCheck={false}
                autoCapitalize="off"
                placeholder="P_n = P_0 * (1 + r)^n"
                onChange={(event) =>
                  edit("equation", (target) => {
                    target.text = event.target.value;
                  })
                }
              />
            </Field>
            <label className="mt-2 flex w-fit cursor-pointer items-center gap-2 py-1 text-sm">
              <input
                type="checkbox"
                className="accent-cover"
                checked={block.numbered}
                onChange={(event) =>
                  edit("equation", (target) => {
                    target.numbered = event.target.checked;
                  })
                }
              />
              Beri nomor
            </label>
            {preview?.equations[block.id] && (
              <p className="mt-3 overflow-x-auto rounded-md bg-tint px-4 py-3 text-center text-lg">
                <Formula node={preview.equations[block.id]} />
              </p>
            )}
          </>
        )}

        {(block.type === "figure" || block.type === "table") && (
          <Field label="Keterangan" className="mt-3" hint={`Nomor "${name}" ditambahkan otomatis.`}>
            <TextInput
              value={block.caption}
              placeholder="Grafik RSSI terhadap jarak"
              onChange={(event) =>
                edit(block.type, (target) => {
                  target.caption = event.target.value;
                })
              }
            />
          </Field>
        )}
        {(block.type === "figure" || block.type === "table") && (
          <Field label="Sumber (opsional)" className="mt-3">
            <TextInput
              value={block.source}
              placeholder={block.type === "table" ? "hasil perhitungan" : "dokumentasi pribadi"}
              onChange={(event) =>
                edit(block.type, (target) => {
                  target.source = event.target.value;
                })
              }
            />
          </Field>
        )}
      </div>
    </div>
  );
}
