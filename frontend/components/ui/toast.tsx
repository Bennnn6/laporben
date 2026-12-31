"use client";

import { CircleAlert, CircleCheck, Info, LoaderCircle, X } from "lucide-react";

export type ToastKind = "info" | "success" | "error" | "progress";

const ICONS = {
  info: <Info aria-hidden className="size-5 text-soft" />,
  success: <CircleCheck aria-hidden className="size-5 text-cover" />,
  error: <CircleAlert aria-hidden className="size-5 text-pen" />,
  progress: <LoaderCircle aria-hidden className="size-5 text-cover motion-safe:animate-spin" />,
};

export function Toast({
  kind,
  title,
  detail,
  action,
  onClose,
}: {
  kind: ToastKind;
  title: string;
  detail?: string;
  action?: { label: string; run: () => void };
  /** Tanpa ini pemberitahuannya tidak bisa ditutup, misalnya saat file sedang dibuat. */
  onClose?: () => void;
}) {
  return (
    <div
      role={kind === "error" ? "alert" : "status"}
      className="rise pointer-events-auto grid w-full grid-cols-[auto_1fr_auto] items-start gap-x-3 sm:flex rounded-lg bg-paper py-2 pr-2 pl-3.5 text-sm shadow-pop"
    >
      <span className="py-2">{ICONS[kind]}</span>
      <div className="min-w-0 grow py-2 leading-snug wrap-break-word">
        <p className="font-semibold">{title}</p>
        {detail && <p className="mt-0.5 text-soft">{detail}</p>}
      </div>
      {action && (
        <button
          type="button"
          className="min-h-9 shrink-0 rounded-md max-sm:col-start-2 max-sm:row-start-2 max-sm:mb-2 max-sm:justify-self-start border border-edge px-3 font-semibold hover:bg-well max-xl:min-h-11"
          onClick={action.run}
        >
          {action.label}
        </button>
      )}
      {onClose && (
        <button
          type="button"
          aria-label={kind === "error" ? "Tutup pesan" : "Tutup pemberitahuan"}
          className="grid size-9 shrink-0 place-items-center rounded-md text-soft hover:bg-well hover:text-ink max-xl:size-11"
          onClick={onClose}
        >
          <X aria-hidden className="size-4" />
        </button>
      )}
    </div>
  );
}
