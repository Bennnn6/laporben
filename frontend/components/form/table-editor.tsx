"use client";

import { Button } from "@/components/ui/controls";
import { parseClipboardTable, pasteInto } from "@/lib/table";
import type { BlockOf } from "@/lib/types";
import { findBlock, useEditor } from "./context";

const CELL = "w-full min-w-28 border-0 bg-transparent px-2.5 py-2 text-base sm:text-sm";

export function TableEditor({ block }: { block: BlockOf<"table"> }) {
  const { update } = useEditor();
  const grid = [block.headers, ...block.rows];

  function setGrid(next: string[][]) {
    update((draft) => {
      const target = findBlock(draft, block.id);
      if (target?.type === "table") [target.headers, ...target.rows] = next;
    });
  }

  function setCell(row: number, column: number, value: string) {
    setGrid(grid.map((r, i) => (i === row ? r.map((c, j) => (j === column ? value : c)) : r)));
  }

  return (
    <div>
      <div className="overflow-x-auto rounded-md border border-desk-deep bg-paper">
        <table className="w-full border-collapse">
          <tbody>
            {grid.map((row, r) => (
              <tr key={r} className="border-b border-desk-deep last:border-0">
                {row.map((cell, c) => (
                  <td
                    key={c}
                    className={`border-r border-desk-deep p-0 ${r === 0 ? "bg-tint" : ""}`}
                  >
                    <input
                      className={`${CELL} ${r === 0 ? "font-semibold" : ""}`}
                      aria-label={r === 0 ? `Judul kolom ${c + 1}` : `Baris ${r}, kolom ${c + 1}`}
                      placeholder={r === 0 ? `Kolom ${c + 1}` : ""}
                      maxLength={2000}
                      value={cell}
                      onChange={(event) => setCell(r, c, event.target.value)}
                      onPaste={(event) => {
                        const cells = parseClipboardTable(event.clipboardData.getData("text"));
                        if (!cells) return;
                        event.preventDefault();
                        setGrid(pasteInto(grid, r, c, cells));
                      }}
                    />
                  </td>
                ))}
                <td className="w-10 p-0 text-center">
                  {r > 0 && grid.length > 2 && (
                    <button
                      type="button"
                      className="size-10 text-soft hover:text-pen"
                      aria-label={`Hapus baris ${r}`}
                      onClick={() => setGrid(grid.filter((_, i) => i !== r))}
                    >
                      ×
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Button onClick={() => setGrid([...grid, grid[0].map(() => "")])}>Tambah baris</Button>
        <Button
          disabled={grid[0].length >= 12}
          onClick={() => setGrid(grid.map((row) => [...row, ""]))}
        >
          Tambah kolom
        </Button>
        {grid[0].length > 1 && (
          <Button kind="danger" onClick={() => setGrid(grid.map((row) => row.slice(0, -1)))}>
            Hapus kolom terakhir
          </Button>
        )}
        <span className="text-sm text-soft">Bisa tempel langsung dari Excel.</span>
      </div>
    </div>
  );
}
