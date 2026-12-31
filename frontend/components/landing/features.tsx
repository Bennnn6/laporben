import Image from "next/image";
import { findFeature } from "@/lib/features";
import places from "@/lib/editor-map.json";
import screen from "@/public/contoh/editor.webp";

/** Yang paling sering dicari. Nomornya menunjuk tempatnya di gambar. */
const SHOWN = ["identitas", "kurang", "format", "sitasi", "gambar", "tabel", "slide", "unduh"].map(findFeature);
const PLACES: Record<string, number[] | undefined> = places;

function Pin({ number, className = "" }: { number: number; className?: string }) {
  return (
    <span
      aria-hidden
      className={`grid size-7 place-items-center rounded-full bg-cover text-sm font-bold text-white ring-2 ring-white ${className}`}
    >
      {number}
    </span>
  );
}

/** Peta editor: tangkapan layar dan letak fiturnya dibuat `scripts/gambar.mjs`. */
export function Features() {
  return (
    <section aria-labelledby="fitur" className="mt-24 sm:mt-32">
      <h2 id="fitur" className="scroll-mt-24 text-3xl font-bold tracking-tight">
        Fitur dan letaknya
      </h2>
      <p className="mt-2 max-w-[60ch] text-soft">
        Semuanya ada di satu layar.
        <span className="max-sm:hidden"> Nomor di gambar sama dengan nomor di bawahnya.</span>
      </p>
      <div className="relative mt-7 rounded-xl border border-line max-sm:hidden">
        <Image
          src={screen}
          alt="Layar editor: langkah di kiri, kertas laporan di tengah, dan daftar yang masih kurang di kanan"
          sizes="(min-width: 1152px) 1090px, 94vw"
          className="w-full rounded-xl"
        />
        {SHOWN.map(({ id, spot }, index) => {
          const place = PLACES[spot];
          return (
            place && (
              <span
                key={id}
                className="absolute -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${place[0]}%`, top: `${place[1]}%` }}
              >
                <Pin number={index + 1} />
              </span>
            )
          );
        })}
      </div>
      <ol className="mt-8 grid gap-x-10 gap-y-7 sm:grid-cols-2 lg:grid-cols-4">
        {SHOWN.map(({ id, name, use, where }, index) => (
          <li key={id} className="flex gap-3">
            <Pin number={index + 1} className="shrink-0" />
            <div>
              <h3 className="leading-7 font-bold">{name}</h3>
              <p className="mt-1 leading-snug text-soft">{use}</p>
              <p className="mt-2 text-sm font-semibold">{where}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
