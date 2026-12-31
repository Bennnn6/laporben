import type { CSSProperties, ReactNode } from "react";
import type { Draft } from "@/lib/types";

const FONTS = {
  times: { family: 'Tinos, "Times New Roman", serif', size: 12 },
  arial: { family: "Arimo, Arial, sans-serif", size: 11 },
};

/** Ukuran di kertas. Satuannya diatur `.sheet-page`, jadi ikut mengecil atau membesar bersama. */
export const pt = (size: number) => `calc(var(--pt) * ${size})`;
export const cm = (size: number) => `calc(var(--cm) * ${size})`;
const edge = (size: number) => `calc(var(--edge) * ${size})`;

export function Sheet({
  draft,
  number,
  opening = false,
  plainFooter = false,
  outline,
  children,
}: {
  draft: Draft;
  /** Nomor halaman, atau rentangnya kalau lembar ini lebih dari satu halaman di Word. */
  number?: string;
  /** Halaman berjudul bab memakai nomor di bawah walau pilihannya kanan atas. */
  opening?: boolean;
  plainFooter?: boolean;
  /** Penanda untuk daftar isi di samping. */
  outline?: string;
  children: ReactNode;
}) {
  const [left, right = left] = draft.format.margin.split("-").map(Number);
  const footer = plainFooter ? null : draft.identity.footer_image;
  const isTopRight = draft.format.page_number === "kanan_atas" && !opening;
  const font = FONTS[draft.format.font];
  const style: CSSProperties = {
    paddingLeft: edge(left),
    paddingRight: edge(right),
    paddingTop: edge(right),
    paddingBottom: edge(footer ? Math.max(right, 4) : right),
    fontFamily: font.family,
    fontSize: pt(font.size),
    lineHeight: draft.format.spacing * 1.15,
  };
  return (
    <div className="sheet" data-outline={outline}>
      <div className="sheet-page sheet-body" style={style}>
        {children}
        {footer && (
          // eslint-disable-next-line @next/next/no-img-element -- data URL dari pengguna
          <img src={footer} alt="" className="absolute inset-x-0 bottom-0 w-full" />
        )}
        {number && (
          <span
            data-page-number
            className={`absolute max-sm:static max-sm:mt-8 max-sm:block max-sm:text-center ${isTopRight ? "" : "inset-x-0 text-center"}`}
            style={
              isTopRight
                ? { top: cm(1.3), right: edge(right) }
                : { bottom: cm(footer ? 3 : 1.4), paddingLeft: edge(left - right) }
            }
          >
            {number}
          </span>
        )}
      </div>
    </div>
  );
}

export type Line = [text: string, size?: number, bold?: boolean];

export function Lines({ lines }: { lines: Line[] }) {
  return lines
    .filter(([text]) => text)
    .map(([text, size = 12, bold], index) => (
      <p key={index} className={bold ? "font-bold" : ""} style={{ fontSize: pt(size) }}>
        {text}
      </p>
    ));
}

export function Heading({ children }: { children: ReactNode }) {
  return (
    <h3
      className="text-center font-bold"
      // Ukurannya diatur per jenis laporan lewat --judul.
      style={{ fontSize: `calc(var(--judul, 14) * ${pt(1)})`, marginBottom: pt(18) }}
    >
      {children}
    </h3>
  );
}

const PAPER_BUTTON =
  "inline-flex min-h-9 items-center rounded-md border border-line bg-paper px-3 font-sans text-sm leading-none font-semibold text-ink not-italic hover:bg-well disabled:opacity-45";

/** Tombol di atas kertas. Tidak ikut tercetak, dan tidak mengambil kursor dari teksnya. */
export function PaperButton({
  children,
  onClick,
  disabled,
  className = "",
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      className={`${PAPER_BUTTON} ${className}`}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

export { PAPER_BUTTON };
