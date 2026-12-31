"use client";

import { CircleAlert, CircleCheck, Download, LoaderCircle } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { useEditor } from "@/components/form/context";
import { Button, Tag } from "@/components/ui/controls";
import { useWorkspace } from "@/components/workspace";
import type { FileKind } from "@/lib/api";
import { findIssues } from "@/lib/checks";
import { printedChapters } from "@/lib/draft";
import { figuresOf } from "@/lib/steps";

function Output({
  kind,
  title,
  detail,
  primary = false,
  children,
}: {
  kind: FileKind;
  title: string;
  detail: string;
  primary?: boolean;
  children?: ReactNode;
}) {
  const { download, making } = useWorkspace();
  return (
    <section className="rounded-lg border border-line p-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-bold">{title}</h3>
        <Tag>.{kind.toUpperCase()}</Tag>
      </div>
      <p className="mt-1 text-sm leading-relaxed text-soft">{detail}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button
          kind={primary ? "primary" : "outline"}
          disabled={making !== null}
          onClick={() => download(kind)}
        >
          {making === kind ? (
            <LoaderCircle aria-hidden className="size-4 motion-safe:animate-spin" />
          ) : (
            <Download aria-hidden className="size-4" />
          )}
          {making === kind ? "Membuat…" : `Unduh .${kind}`}
        </Button>
        {children}
      </div>
    </section>
  );
}

export function ExportPanel({ onMissing }: { onMissing: () => void }) {
  const { draft } = useEditor();
  const issues = findIssues(draft);
  const blocking = issues.filter((issue) => issue.blocking).length;
  const chapters = printedChapters(draft.chapters).length;
  const contents = [
    `${chapters} bab`,
    `${figuresOf(draft).filter(({ block }) => block.image).length} gambar`,
    `${draft.references.length} pustaka`,
  ];

  return (
    <div className="space-y-4">
      <div className="flex gap-3">
        {blocking ? (
          <CircleAlert aria-hidden className="mt-0.5 size-5 shrink-0 text-pen" />
        ) : (
          <CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-cover" />
        )}
        <div>
          <p className="font-bold">
            {blocking
              ? `${blocking} isian wajib belum terisi`
              : issues.length
                ? "Sudah bisa diunduh"
                : "Lengkap dan siap diunduh"}
          </p>
          <p className="mt-0.5 font-mono text-xs text-soft">{contents.join(", ")}</p>
          {issues.length > 0 && (
            <button
              type="button"
              className="mt-1 min-h-9 text-sm font-semibold underline underline-offset-4 max-xl:min-h-11"
              onClick={onMissing}
            >
              Lihat {issues.length} yang masih kurang
            </button>
          )}
        </div>
      </div>
      <Output
        kind="docx"
        title="Laporan Word"
        detail="Bagian yang dibiarkan kosong tidak ikut tercetak. Nomor halaman di daftar isi sudah terisi. Kalau Word menawarkan pembaruan, pilih Yes."
        primary
      />
      <Output
        kind="pptx"
        title="Slide PowerPoint"
        detail="Poinnya diambil dari kalimat laporan. Buka dulu untuk memilih desain dan babnya."
      >
        <Link
          href="/editor/slide"
          className="inline-flex min-h-10 items-center rounded-lg px-3.5 text-sm font-semibold hover:bg-well max-xl:min-h-11"
        >
          Atur slide
        </Link>
      </Output>
    </div>
  );
}
