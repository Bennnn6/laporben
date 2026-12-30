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
  const { draft, preview, update } = useEditor();
  const samples = useDesigns(draft);
  const { theme: selected, accent } = draft.slides;
  const current = samples.find((sample) => sample.theme.id === selected);
  const labels = { assets: preview?.assets ?? {}, citations: preview?.citations ?? {} };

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
        <legend className="sr-only">Desain</legend>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-[44ch] text-soft">
            Semua contoh memakai isi drafmu. Kata-katanya sama, hanya tampilannya yang berubah.
          </p>
          <Button disabled={samples.length === 0} onClick={shuffle}>
            Acak desain
          </Button>
        </div>
        {samples.length === 0 && <p className="text-soft">Memuat desain…</p>}
        <div className="grid gap-5 sm:grid-cols-2">
          {samples.map(({ theme, slides }) => (
            <label
              key={theme.id}
              className="group cursor-pointer rounded-lg border-2 border-transparent bg-paper p-2.5 hover:border-desk-deep has-checked:border-cover has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-cover"
            >
              <div aria-hidden className="grid grid-cols-2 gap-2">
                {slides.map((slide, index) => (
                  <div key={index} className="[container-type:inline-size] ring-1 ring-desk-deep">
                    <SlideView
                      slide={slide}
                      number={index + 1}
                      draft={draft}
                      labels={labels}
                      theme={theme}
                    />
                  </div>
                ))}
              </div>
              <span className="mt-2.5 flex items-start gap-2.5">
                <input
                  type="radio"
                  name="desain"
                  className="mt-1 accent-cover outline-none"
                  checked={theme.id === selected}
                  onChange={() => set({ theme: theme.id as SlideDesign["theme"] })}
                />
                <span>
                  <span className="block font-semibold">{theme.name}</span>
                  <span className="block text-sm text-soft">{theme.description}</span>
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold">Warna utama</legend>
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
              className="size-10 rounded-full ring-offset-3 ring-offset-[#f7f9fc] aria-pressed:ring-3 aria-pressed:ring-ink"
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
