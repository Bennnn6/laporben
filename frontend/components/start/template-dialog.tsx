"use client";

import { useEffect, useRef, useState } from "react";
import { hasWriting } from "@/lib/draft";
import { noteFor, putTemplate } from "@/lib/gallery";
import { rememberProfile } from "@/lib/use-draft";
import { Button } from "@/components/ui/controls";
import { useWorkspace } from "@/components/workspace";
import { Gallery } from "./gallery";

function TemplateDialog({ onClose }: { onClose: () => void }) {
  const { draft, update, updateWithUndo } = useWorkspace();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current?.showModal(), []);
  const campus = draft.format.guideline;

  return (
    <dialog
      ref={dialog}
      aria-labelledby="judul-template"
      className="m-auto max-h-[92dvh] w-[min(64rem,calc(100vw-1.5rem))] overflow-y-auto rounded-2xl bg-desk p-5 text-ink shadow-pop backdrop:bg-ink/60 sm:p-7"
      onClose={onClose}
    >
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <h2 id="judul-template" className="text-xl font-bold tracking-tight">
            Ganti template
          </h2>
          <p className="mt-1 text-soft">
            {hasWriting(draft)
              ? "Isi babmu tetap. Yang berubah hanya sampul, margin, dan halaman awal."
              : "Bab, sampul, dan margin mengikuti template yang kamu pilih."}
          </p>
        </div>
        <Button kind="quiet" onClick={() => dialog.current?.close()}>
          Tutup
        </Button>
      </div>
      <Gallery
        campus={campus}
        onCampus={(next) => {
          void rememberProfile({ campus: next });
          update((copy) => {
            copy.format.guideline = next;
          }, true);
        }}
        onPick={(item) => {
          updateWithUndo(`Template ${item.name} dipakai. ${noteFor(item, campus)}`, (copy) =>
            putTemplate(copy, item, campus),
          );
          dialog.current?.close();
        }}
      />
    </dialog>
  );
}

export function useOpenTemplate() {
  const [shown, setShown] = useState(false);
  return {
    open: () => setShown(true),
    dialog: shown ? <TemplateDialog onClose={() => setShown(false)} /> : null,
  };
}
