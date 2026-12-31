"use client";

import { useEffect, useLayoutEffect, useRef, type CSSProperties } from "react";
import {
  insertNear,
  locate,
  mergeBack,
  mergeFront,
  ownerOf,
  pasteLines,
  restyle,
  splitFront,
  splitText,
  spotOf,
} from "@/lib/paper";
import { richLength } from "@/lib/rich";
import { parseClipboardTable, pasteInto } from "@/lib/table";
import { printable } from "@/lib/text";
import { newBlock } from "@/lib/draft";
import { usePaper, type PaperActions } from "./context";
import {
  atEdge,
  canonical,
  italicized,
  placeCaret,
  readCaret,
  readMarked,
  readUnits,
  relabel,
  splitAtCaret,
  writeDom,
} from "./rich-dom";

/** Bagaimana teks ini bereaksi terhadap Enter, Backspace, dan tempelan. */
type Flow = "isi" | "depan" | "tunggal" | "sel";

const flowOf = (key: string): Flow => {
  if (key.startsWith("sel:")) return "sel";
  if (/^(sampul|ket|sumber|bab):/.test(key)) return "tunggal";
  if (key.startsWith("depan:")) return key.split(":").length === 3 ? "depan" : "tunggal";
  return "isi";
};

const tidy = (line: string) => line.replace(/\s+/g, " ").trim();
/** Butir yang disalin dari Word atau web membawa tandanya sendiri. */
const BULLET = /^(?:[•◦▪●○\-–]\s+|\d{1,2}[.)]\s+|[a-z][.)]\s+)/;

function paste(root: HTMLElement, key: string, data: DataTransfer, actions: PaperActions) {
  const image = [...data.files].find((file) => file.type.startsWith("image/"));
  const text = printable(data.getData("text/plain"));
  if (image && !text) {
    actions.addImage(key, image);
    return;
  }
  const flow = flowOf(key);
  const cells = parseClipboardTable(text);
  if (cells && flow === "sel") {
    const [, id, row, column] = key.split(":");
    actions.run((draft) => {
      const block = locate(draft, id)?.block;
      if (block?.type !== "table") return;
      [block.headers, ...block.rows] = pasteInto(
        [block.headers, ...block.rows],
        Number(row),
        Number(column),
        cells,
      );
    });
    return;
  }
  if (cells && cells.length > 1 && flow === "isi") {
    actions.run((draft) => {
      const table = newBlock("table");
      if (table.type !== "table") return;
      [table.headers, ...table.rows] = pasteInto([[""]], 0, 0, cells);
      return insertNear(draft, ownerOf(key)!.id, table);
    }, true);
    return;
  }
  const [before, after] = splitAtCaret(root);
  const lines = text.split(/\r?\n/).map(tidy).filter(Boolean);
  if (!lines.length) return;
  const spot = spotOf(key);
  if (flow === "isi" && lines.length > 1) {
    const inList = spot.item !== undefined;
    actions.run(
      (draft) =>
        locate(draft, spot.id)?.block
          ? pasteLines(
              draft,
              spot,
              before,
              inList ? lines.map((line) => line.replace(BULLET, "")) : lines,
              after,
            )
          : undefined,
      true,
    );
    return;
  }
  const inserted = text.replace(/\s*\r?\n\s*/g, " ").replaceAll("\u00a0", " ");
  actions.write(key, before + inserted + after, richLength(before + inserted));
}

/** Tombol yang mengubah susunan kertas, bukan hanya hurufnya. */
function onKeyDown(event: KeyboardEvent, root: HTMLElement, key: string, actions: PaperActions) {
  if (event.isComposing) return;
  const flow = flowOf(key);
  const caret = readCaret(root);
  if (!caret) return;
  const atStart = caret.start === 0 && caret.end === 0;
  const length = readUnits(root).length;
  const atEnd = caret.start === length && caret.end === length;
  const done = (handled: unknown) => {
    if (handled !== false) event.preventDefault();
  };

  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "i") {
    if (key.startsWith("sampul:") && key !== "sampul:title") return done(true);
    const next = italicized(root);
    if (next) actions.write(key, next.value, next.start, next.end);
    return done(true);
  }
  if (event.key === "Enter") return done(enter(root, key, actions));
  if (event.key === "Backspace" && atStart) return done(backspace(key, actions));
  if (event.key === "Delete" && atEnd && flow === "isi") {
    const next = nextText(root);
    if (next) return done(backspace(next, actions));
    return;
  }
  if (event.key === "Tab" && flow === "sel") {
    const [, id, row] = key.split(":");
    const isLast =
      !root.closest("td, th")?.nextElementSibling && !root.closest("tr")?.nextElementSibling;
    if (!event.shiftKey && isLast && Number(row) > 0) {
      actions.run((draft) => {
        const block = locate(draft, id)?.block;
        if (block?.type !== "table" || block.rows.length >= 200) return;
        block.rows.push(block.headers.map(() => ""));
        return { key: `sel:${id}:${Number(row) + 1}:0`, at: 0 };
      });
      return done(true);
    }
    return done(actions.step(root, event.shiftKey ? -1 : 1, "end"));
  }
  if (event.shiftKey) return;
  if (event.key === "ArrowUp" && atEdge(root, "top")) return done(actions.step(root, -1, "end"));
  if (event.key === "ArrowDown" && atEdge(root, "bottom")) return done(actions.step(root, 1, "start"));
  if (event.key === "ArrowLeft" && atStart) return done(actions.step(root, -1, "end"));
  if (event.key === "ArrowRight" && atEnd) return done(actions.step(root, 1, "start"));
}

/** Paragraf sesudah ini, kalau memang bisa disambung. */
function nextText(root: HTMLElement): string | null {
  const all = [...(root.closest("[data-paper]")?.querySelectorAll<HTMLElement>("[data-key]") ?? [])];
  const next = all[all.indexOf(root) + 1]?.dataset.key;
  return next && flowOf(next) === "isi" ? next : null;
}

function enter(root: HTMLElement, key: string, actions: PaperActions): boolean {
  const flow = flowOf(key);
  if (flow === "sel") {
    const [, id, row, column] = key.split(":");
    const below = `sel:${id}:${Number(row) + 1}:${column}`;
    if (root.closest("table")?.querySelector(`[data-key="${below}"]`)) actions.focus(below, -1);
    return true;
  }
  if (flow === "tunggal") {
    actions.step(root, 1, "end");
    return true;
  }
  const [before, after] = splitAtCaret(root);
  if (flow === "depan") {
    actions.run((draft) => splitFront(draft, key, before, after), true);
    return true;
  }
  const spot = spotOf(key);
  actions.run((draft) => {
    const place = locate(draft, spot.id);
    if (!place) return;
    if (place.block) return splitText(draft, spot, before, after);
    // Enter di judul subbab langsung menulis isinya.
    const [first] = place.section.blocks;
    if (first?.type === "paragraph") return { key: first.id, at: 0 };
    if (first?.type === "list") return { key: `${first.id}:0`, at: 0 };
    return insertNear(draft, spot.id, newBlock("paragraph"));
  }, true);
  return true;
}

function backspace(key: string, actions: PaperActions): boolean {
  const flow = flowOf(key);
  if (flow === "tunggal" || flow === "sel") {
    const member = /^sampul:members\.(\d+)\.name$/.exec(key);
    if (!member) return true;
    actions.run((draft) => {
      const index = Number(member[1]);
      if (draft.identity.members[index]?.name.trim()) return;
      draft.identity.members.splice(index, 1);
      return { key: index ? `sampul:members.${index - 1}.name` : "sampul:author", at: -1 };
    });
    return true;
  }
  if (flow === "depan") {
    actions.run((draft) => mergeFront(draft, key), true);
    return true;
  }
  const spot = spotOf(key);
  actions.run((draft) => {
    const place = locate(draft, spot.id);
    if (!place) return;
    if (place.block) return mergeBack(draft, spot);
    // Backspace di awal judul mengembalikannya menjadi teks biasa.
    return place.sectionIndex > 0 && !place.section.title.trim()
      ? restyle(draft, spot, "paragraph")
      : undefined;
  }, true);
  return true;
}

/** "1. " atau "- " di awal paragraf kosong langsung menjadi daftar, seperti di Word. */
const SHORTCUT = /^(1[.)]|[-*•]) $/;

export function RichText({
  k,
  value,
  label,
  as = "div",
  hint = "",
  ghost = "",
  caps = false,
  className = "",
  style,
}: {
  k: string;
  value: string;
  label: string;
  as?: "div" | "p" | "span";
  /** Petunjuk yang selalu tampil selama teksnya kosong. */
  hint?: string;
  /** Petunjuk yang hanya tampil saat kursor ada di sini. */
  ghost?: string;
  caps?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  const { actions, labels } = usePaper();
  const root = useRef<HTMLElement>(null);
  const latest = useRef({ k, actions });
  useLayoutEffect(() => {
    latest.current = { k, actions };
  });

  useLayoutEffect(() => {
    const element = root.current;
    if (!element) return;
    if (canonical(value) !== readMarked(element) || (!element.firstChild && value)) {
      const caret = document.activeElement === element ? readCaret(element) : null;
      writeDom(element, value, labels, caps);
      if (caret) placeCaret(element, caret.start, caret.end);
    } else relabel(element, labels);
  }, [value, labels, caps]);

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const input = () => {
      const { k: key, actions: act } = latest.current;
      const text = readMarked(element);
      if (!text) element.replaceChildren();
      const shortcut = flowOf(key) === "isi" && !key.includes(":") && SHORTCUT.exec(text);
      if (shortcut) {
        act.run((draft) => {
          const block = locate(draft, key)?.block;
          if (block?.type !== "paragraph") return;
          block.text = "";
          return restyle(draft, { id: key }, shortcut[1].startsWith("1") ? "ordered" : "bullet");
        }, true);
        return;
      }
      act.write(key, text);
    };
    const before = (event: InputEvent) => {
      const { k: key, actions: act } = latest.current;
      const type = event.inputType;
      if (type === "insertParagraph" || type === "insertLineBreak") {
        event.preventDefault();
        enter(element, key, act);
      } else if (type === "deleteContentBackward") {
        const caret = readCaret(element);
        if (caret?.start === 0 && caret.end === 0) {
          event.preventDefault();
          backspace(key, act);
        }
      } else if (type.startsWith("format") || type.startsWith("history")) {
        event.preventDefault();
      }
    };
    const keydown = (event: KeyboardEvent) =>
      onKeyDown(event, element, latest.current.k, latest.current.actions);
    const pasted = (event: ClipboardEvent) => {
      if (!event.clipboardData) return;
      event.preventDefault();
      event.stopPropagation();
      paste(element, latest.current.k, event.clipboardData, latest.current.actions);
    };
    element.addEventListener("input", input);
    element.addEventListener("beforeinput", before);
    element.addEventListener("keydown", keydown);
    element.addEventListener("paste", pasted);
    return () => {
      element.removeEventListener("input", input);
      element.removeEventListener("beforeinput", before);
      element.removeEventListener("keydown", keydown);
      element.removeEventListener("paste", pasted);
    };
  }, []);

  // Ketiga jenis elemen menerima atribut yang sama.
  const Tag = as as "div";
  return (
    <Tag
      ref={root as React.RefObject<HTMLDivElement | null>}
      role="textbox"
      aria-label={label}
      aria-multiline={flowOf(k) !== "tunggal"}
      contentEditable
      suppressContentEditableWarning
      spellCheck={false}
      data-key={k}
      data-empty={value.trim() ? undefined : ""}
      data-hint={hint || undefined}
      data-ghost={hint ? undefined : ghost || undefined}
      className={`rich ${caps ? "uppercase" : ""} ${className}`}
      style={style}
      onBlur={() => {
        // Tanda bintang yang diketik sendiri ditampilkan sebagai huruf miring.
        if (root.current) writeDom(root.current, value, labels, caps);
      }}
    />
  );
}
