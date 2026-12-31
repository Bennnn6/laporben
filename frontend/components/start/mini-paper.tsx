import { isAppendix, numberChapters } from "@/lib/headings";
import { roman } from "@/lib/text";
import type { Chapter } from "@/lib/types";

/** Lembar kecil berisi susunan babnya, supaya template terlihat bedanya sebelum dibuka. */
export function MiniPaper({
  name,
  chapters,
  arabic,
  spine,
  small = false,
  className = "",
}: {
  name: string;
  chapters: Chapter[];
  /** Nomor bab memakai angka biasa, bukan Romawi. */
  arabic: boolean;
  /** Warna punggung jilid menurut kelompoknya. */
  spine?: string;
  small?: boolean;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={`block aspect-[1/1.3] w-full overflow-hidden rounded-xs bg-paper pr-[8%] pt-[11%] text-black shadow-sheet ${spine ? "pl-[14%]" : "pl-[9%]"} ${className}`}
      style={{
        fontFamily: "Tinos, serif",
        ...(spine && { backgroundImage: `linear-gradient(90deg, ${spine} 7%, transparent 7%)` }),
      }}
    >
      <span
        className={`block text-center leading-tight font-bold wrap-break-word uppercase ${small ? "text-[0.6rem]" : "text-[0.84rem]"}`}
      >
        {name}
      </span>
      <span
        className={`mt-[11%] block leading-tight ${small ? "space-y-1 text-[0.55rem]" : "space-y-1.5 text-[0.78rem]"}`}
      >
        {numberChapters(chapters).map(({ number, chapter }) => (
          <span key={number} className={`flex ${small ? "gap-1" : "gap-1.5"}`}>
            <span className={`shrink-0 ${small ? "w-3" : "w-4"}`}>
              {isAppendix(number) || arabic ? number : roman(Number(number))}
            </span>
            <span className="min-w-0">
              {isAppendix(number) && "Lampiran: "}
              {chapter.title}
            </span>
          </span>
        ))}
      </span>
    </span>
  );
}
