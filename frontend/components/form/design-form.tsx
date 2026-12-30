"use client";

import { SlideView } from "@/components/preview/slide-view";
import { Button } from "@/components/ui/controls";
import type { SlideDesign } from "@/lib/types";
import { useDesigns } from "@/lib/use-draft";
import { useEditor } from "./context";

const ACCENTS: [string, string][] = [
  ["Biru", "#1F458F"],
  ["Merah", "#B3261E"],
  ["Hijau", "#1F6B4F"],
  ["Ungu", "#5B3E96"],
  ["Jingga", "#B4532F"],
  ["Toska", "#0F6E7C"],
];

export function DesignForm() {
  const { draft, update } = useEditor();
  const samples = useDesigns(draft);
  const { theme: selected, accent } = draft.slides;
  const current = samples.find((sample) => sample.theme.id === selected);

  const set = (design: Partial<SlideDesign>) =>
    update((next) => {
      Object.assign(next.slides, design);
    });

  /** Selalu menghasilkan desain yang berbeda dari yang sedang dipakai. */
  function shuffle() {
    const themes = samples.map((sample) => sample.theme.id).filter((id) => id !== selected);
    const colors = [null, ...ACCENTS.map(([, color]) => color)];
    set({
      theme: themes[Math.floor(Math.random() * themes.length)] as SlideDesign["theme"],
      accent: colors[Math.floor(Math.random() * colors.length)],
    });
  }

  return (
    <div className="space-y-8">
      <fieldset>
        <legend className="mb-1 text-lg font-bold">Desain</legend>
        <div className="-mt-9 mb-4 flex justify-end">
          <Button disabled={samples.length === 0} onClick={shuffle}>
            Acak desain
          </Button>
        </div>
        {samples.length === 0 && <p className="text-soft">Memuat desain…</p>}
        <div className="grid grid-cols-2 gap-x-4 gap-y-5">
          {samples.map(({ theme, slides }) => (
            <label
              key={theme.id}
              className="cursor-pointer has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-cover"
            >
              <div
                aria-hidden
                className={`[container-type:inline-size] ${theme.id === selected ? "ring-3 ring-cover ring-offset-3" : "ring-1 ring-desk-deep hover:ring-soft"}`}
              >
                <SlideView slide={slides[0]} number={1} draft={draft} theme={theme} />
              </div>
              <span className="mt-3 flex items-start gap-2">
                <input
                  type="radio"
                  name="desain"
                  className="mt-1 accent-cover outline-none"
                  checked={theme.id === selected}
                  onChange={() => set({ theme: theme.id as SlideDesign["theme"] })}
                />
                <span>
                  <span className="block font-semibold">{theme.name}</span>
                  <span className="block text-sm text-soft max-sm:hidden">{theme.description}</span>
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-lg font-bold">Warna utama</legend>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button aria-pressed={accent === null} className="aria-pressed:border-cover aria-pressed:bg-tint" onClick={() => set({ accent: null })}>
            Bawaan desain
          </Button>
          {ACCENTS.map(([name, color]) => (
            <button
              key={color}
              type="button"
              aria-label={name}
              title={name}
              aria-pressed={accent?.toUpperCase() === color}
              className="size-10 rounded-full ring-offset-3 aria-pressed:ring-3 aria-pressed:ring-ink"
              style={{ background: color }}
              onClick={() => set({ accent: color })}
            />
          ))}
          <label className="flex min-h-10 cursor-pointer items-center gap-2 text-sm font-semibold">
            <input
              type="color"
              className="size-10 cursor-pointer rounded-md border border-desk-deep bg-paper p-1"
              value={accent ?? current?.theme.accent ?? "#1F458F"}
              onChange={(event) => set({ accent: event.target.value.toUpperCase() })}
            />
            Warna kampusmu
          </label>
        </div>
        <p className="mt-2 text-sm text-soft">
          Warna yang terlalu pucat otomatis digelapkan supaya teksnya terbaca.
        </p>
      </fieldset>
    </div>
  );
}
