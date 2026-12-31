"use client";

import { Check } from "lucide-react";
import type { StepId } from "@/lib/checks";
import type { Step } from "@/lib/steps";

function Mark({ step, number, active }: { step: Step; number: number; active: boolean }) {
  return (
    <span
      aria-hidden
      className={`grid size-6 shrink-0 place-items-center rounded-full border font-mono text-xs font-semibold ${
        active
          ? "border-cover bg-cover text-white"
          : step.done
            ? "border-cover text-cover"
            : "border-edge text-soft"
      }`}
    >
      {step.done && !active ? <Check className="size-3.5" strokeWidth={3} /> : number}
    </span>
  );
}

/** Langkah di samping kertas pada layar lebar. */
export function StepList({
  steps,
  active,
  onPick,
}: {
  steps: Step[];
  active: StepId;
  onPick: (id: StepId) => void;
}) {
  return (
    <nav aria-label="Langkah">
      <ol className="space-y-0.5">
        {steps.map((step, index) => (
          <li key={step.id}>
            <button
              type="button"
              aria-label={step.label}
              data-fitur={step.id}
              aria-current={active === step.id ? "step" : undefined}
              className="flex min-h-11 w-full items-center gap-3 rounded-lg px-2.5 text-left text-[0.95rem] font-medium text-soft hover:bg-well hover:text-ink aria-[current]:bg-paper aria-[current]:font-semibold aria-[current]:text-ink aria-[current]:shadow-sheet"
              onClick={() => onPick(step.id)}
            >
              <Mark step={step} number={index + 1} active={active === step.id} />
              <span className="grow whitespace-nowrap">{step.label}</span>
              {/* Yang ditagih langkah terakhir sudah tertulis di langkah sebelumnya. */}
              {step.left > 0 && step.id !== "unduh" && (
                <span className="text-xs font-normal whitespace-nowrap text-soft tabular-nums">
                  {step.left} kurang
                </span>
              )}
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}

const SHORT: Record<StepId, string> = {
  identitas: "Identitas",
  isi: "Isi",
  gambar: "Gambar",
  unduh: "Unduh",
};

/** Langkah yang sama di bawah layar ponsel. Menekan langkah yang terbuka kembali ke kertas. */
export function StepBar({
  steps,
  active,
  onPick,
}: {
  steps: Step[];
  /** Kosong berarti kertasnya yang sedang tampil. */
  active: StepId | null;
  onPick: (id: StepId) => void;
}) {
  return (
    <nav
      aria-label="Langkah"
      className="z-20 grid shrink-0 grid-cols-4 border-t border-line bg-paper xl:hidden"
    >
      {steps.map((step, index) => (
        <button
          key={step.id}
          type="button"
          aria-label={step.label}
          data-fitur={step.id}
          aria-pressed={active === step.id}
          className="flex min-h-15 flex-col items-center justify-center gap-1 text-xs font-semibold text-soft aria-pressed:text-ink"
          onClick={() => onPick(step.id)}
        >
          <Mark step={step} number={index + 1} active={active === step.id} />
          {SHORT[step.id]}
        </button>
      ))}
    </nav>
  );
}
