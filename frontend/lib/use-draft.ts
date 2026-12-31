"use client";

import { get, update as updateStored } from "idb-keyval";
import { produce } from "immer";
import { useCallback, useEffect, useRef, useState } from "react";
import { fetchDesigns, fetchPages, fetchPreview } from "./api";
import { completeDraft, emptyDraft, hasContent } from "./draft";
import { findTemplate, putTemplate } from "./gallery";
import {
  ChangedElsewhere,
  markActive,
  newReportId,
  readActive,
  readReport,
  saveReport,
  sweepUntouched,
} from "./library";
import { splitLines } from "./paper";
import { takePoints, takeQuery } from "./pending";
import { withPoints } from "./steps";
import { applyTemplate, REPORT_TYPE_LABELS, type Campus } from "./templates";
import type { DesignSample, Draft, PageNumbers, Preview } from "./types";

const PROFILE_KEY = "laporben-kampus";

export const REMEMBERED = [
  "author",
  "student_id",
  "class_name",
  "study_program",
  "faculty",
  "university",
  "city",
  "logo",
  "footer_image",
] as const satisfies (keyof Draft["identity"])[];
export type Profile = Partial<Pick<Draft["identity"], (typeof REMEMBERED)[number]>> & {
  campus?: Campus;
};

/** Identitas dan logo cukup diisi sekali, lalu dipakai lagi di laporan berikutnya. */
export async function rememberProfile(profile: Profile): Promise<void> {
  try {
    await updateStored<Profile>(PROFILE_KEY, (saved) => ({ ...saved, ...profile }));
  } catch {
    // Tanpa penyimpanan, pengguna hanya perlu mengisinya lagi nanti.
  }
}

export async function readProfile(): Promise<Profile> {
  try {
    return (await get<Profile>(PROFILE_KEY)) ?? {};
  } catch {
    return {};
  }
}

async function newDraft(template?: string): Promise<Draft> {
  const draft = emptyDraft();
  const { campus = "umum", ...identity } = await readProfile();
  Object.assign(draft.identity, identity);
  const item = template && findTemplate(template);
  if (item) putTemplate(draft, item, campus);
  else applyTemplate(draft, campus, draft.identity.doc_type);
  return draft;
}

/** `separate` membuat perubahannya jadi satu langkah sendiri saat diurungkan. */
export type Update = (recipe: (draft: Draft) => void, separate?: boolean) => void;
/** `guide` menawarkan panduan fitur, untuk yang baru membuka kertasnya. */
export type Notice = { message: string; undo?: () => void; guide?: boolean };

export const SAMPLES = {
  praktikum: { file: "/contoh.json", label: "Laporan praktikum" },
  capstone: { file: "/contoh-capstone.json", label: "Capstone CD-3 Telkom" },
  tubes: { file: "/contoh-tubes.json", label: "Tugas besar kelompok" },
  kp: { file: "/contoh-kp.json", label: "Kerja praktik Telkom" },
} as const;
export type SampleName = keyof typeof SAMPLES;

async function readSample(name: SampleName): Promise<Draft> {
  const response = await fetch(SAMPLES[name].file);
  if (!response.ok) throw new Error("Contoh data gagal dimuat");
  return splitLines(completeDraft(await response.json()));
}

type Report = { id: string; draft: Draft; untouched: boolean };

/** Tab lain diberi tahu lewat saluran ini setiap kali sebuah laporan tersimpan. */
const CHANNEL = "laporben";

/** Ketikan yang berdekatan diurungkan sekaligus. */
const BURST_MS = 900;
const HISTORY = 100;

export const kindOf = ({ identity }: Draft) =>
  identity.doc_label || REPORT_TYPE_LABELS[identity.doc_type];

/** Baca alamat: contoh, template, atau laporan tertentu di rak. */
async function firstReport(): Promise<{ report: Report; revision?: number; notice?: Notice }> {
  const [sample, template, wanted] = ["contoh", "template", "laporan"].map(takeQuery);
  if (sample) {
    try {
      const draft = await readSample(sample in SAMPLES ? (sample as SampleName) : "praktikum");
      return {
        report: { id: newReportId(), draft, untouched: true },
        notice: { message: "Contoh data dimuat. Nama dan angkanya hanya ilustrasi.", guide: true },
      };
    } catch {
      return {
        report: { id: newReportId(), draft: await newDraft(), untouched: true },
        notice: { message: "Contoh data gagal dimuat. Periksa koneksi, lalu coba lagi." },
      };
    }
  }
  if (template) {
    const draft = await newDraft(template);
    const points = takePoints();
    if (points) {
      withPoints(draft, points.title, points.text);
      return {
        report: { id: newReportId(), draft, untouched: false },
        notice: { message: "Poinmu sudah masuk ke Bab I. Lanjutkan menulis di kertasnya." },
      };
    }
    return {
      report: { id: newReportId(), draft, untouched: true },
      notice: {
        message: "Klik tulisan abu-abu di kertas, lalu ketik. Yang kosong tidak ikut tercetak.",
        guide: true,
      },
    };
  }
  try {
    const picked = wanted ? await readReport(wanted) : undefined;
    if (wanted && picked)
      return {
        report: { id: wanted, draft: picked.draft, untouched: false },
        revision: picked.revision,
      };
    const active = await readActive();
    if (active) {
      const { id, draft, revision } = active;
      return { report: { id, draft, untouched: !hasContent(draft) }, revision };
    }
  } catch {
    // Browser melarang penyimpanan. Mulai dari draf kosong.
  }
  return { report: { id: newReportId(), draft: await newDraft(), untouched: true } };
}

export function useDraft() {
  const [report, setReport] = useState<Report | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [saved, setSaved] = useState(true);
  const [steps, setSteps] = useState({ undo: false, redo: false });
  /** Selalu yang terbaru, supaya dua perubahan dalam satu ketikan tidak saling menimpa. */
  const current = useRef<Report | null>(null);
  const history = useRef<{ past: Draft[]; future: Draft[]; last: number }>({
    past: [],
    future: [],
    last: 0,
  });

  /** Isi yang sama persis dengan penyimpanan, dan revisi terakhir yang diketahui tab ini. */
  const stored = useRef<Draft | null>(null);
  const revisions = useRef(new Map<string, number>());
  const saving = useRef<Promise<void>>(Promise.resolve());
  const channel = useRef<BroadcastChannel | null>(null);
  const asked = useRef(false);

  const show = useCallback((next: Report) => {
    current.current = next;
    setReport(next);
    const { past, future } = history.current;
    setSteps((shown) =>
      shown.undo === past.length > 0 && shown.redo === future.length > 0
        ? shown
        : { undo: past.length > 0, redo: future.length > 0 },
    );
  }, []);

  const load = useCallback(
    (next: Report) => {
      history.current = { past: [], future: [], last: 0 };
      show(next);
    },
    [show],
  );

  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void firstReport().then(({ report: first, revision, notice: message }) => {
      if (revision !== undefined) {
        stored.current = first.draft;
        revisions.current.set(first.id, revision);
      }
      load(first);
      if (message) setNotice(message);
      void sweepUntouched(first.id).catch(() => {});
    });
  }, [load]);

  /** Simpan versi terbaru satu per satu, supaya dua simpanan dari tab ini tidak berebut. */
  const save = useCallback(() => {
    saving.current = saving.current.then(async () => {
      const now = current.current;
      if (!now || now.draft === stored.current) return;
      const { id, draft, untouched } = now;
      const options = { kind: kindOf(draft), untouched };
      try {
        const known = revisions.current.get(id) ?? 0;
        revisions.current.set(id, await saveReport(id, draft, { ...options, known }));
        stored.current = draft;
        setSaved(true);
        channel.current?.postMessage(id);
      } catch (reason) {
        if (!(reason instanceof ChangedElsewhere)) {
          setSaved(false);
          return;
        }
        // Dua tab sama-sama diketik. Keduanya disimpan, tidak ada yang menimpa.
        if (current.current?.id === id) show({ ...current.current, id: newReportId() });
        setNotice({
          message:
            "Laporan ini juga diubah di tab lain. Versi di tab ini disimpan sebagai laporan terpisah.",
        });
      }
    });
  }, [show]);

  /** Ambil versi yang disimpan tab lain, selama di sini tidak ada ketikan yang belum tersimpan. */
  const refresh = useCallback(async () => {
    const before = current.current;
    if (!before || before.draft !== stored.current) return;
    const found = await readReport(before.id).catch(() => undefined);
    if (!found || current.current !== before) return;
    if (found.revision <= (revisions.current.get(before.id) ?? 0)) return;
    stored.current = found.draft;
    revisions.current.set(before.id, found.revision);
    load({ id: before.id, draft: found.draft, untouched: false });
  }, [load]);

  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const line = new BroadcastChannel(CHANNEL);
    channel.current = line;
    line.onmessage = ({ data }) => {
      if (data === current.current?.id) void refresh();
    };
    return () => {
      line.close();
      channel.current = null;
    };
  }, [refresh]);

  useEffect(() => {
    // Tab yang ditutup atau dipindah tidak boleh kehilangan ketikan terakhir.
    const onVisibility = () => {
      if (document.visibilityState === "hidden") save();
      else void refresh();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [save, refresh]);

  useEffect(() => {
    if (!report) return;
    if (report.draft === stored.current) {
      void markActive(report.id).catch(() => {});
      return;
    }
    // Minta browser tidak membuang laporan saat penyimpanannya penuh.
    if (!report.untouched && !asked.current) {
      asked.current = true;
      void navigator.storage?.persist?.().catch(() => {});
    }
    const timer = setTimeout(save, 500);
    return () => clearTimeout(timer);
  }, [report, save]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 12_000);
    return () => clearTimeout(timer);
  }, [notice]);

  const commit = useCallback(
    (next: Draft, separate: boolean) => {
      const before = current.current;
      if (!before || next === before.draft) return;
      const log = history.current;
      const now = Date.now();
      if (separate || !log.past.length || now - log.last > BURST_MS)
        log.past = [...log.past.slice(1 - HISTORY), before.draft];
      log.last = separate ? 0 : now;
      log.future = [];
      show({ ...before, draft: next, untouched: false });
    },
    [show],
  );

  const update = useCallback<Update>(
    (recipe, separate = false) => {
      if (!current.current) return;
      commit(
        produce(current.current.draft, (draft) => {
          recipe(draft);
        }),
        separate,
      );
    },
    [commit],
  );

  const travel = useCallback(
    (from: "past" | "future", to: "past" | "future") => {
      const log = history.current;
      const target = log[from].at(-1);
      if (!target || !current.current) return;
      log[from] = log[from].slice(0, -1);
      log[to] = [...log[to], current.current.draft];
      log.last = 0;
      show({ ...current.current, draft: target, untouched: false });
      setNotice(null);
    },
    [show],
  );
  const undo = useCallback(() => travel("past", "future"), [travel]);
  const redo = useCallback(() => travel("future", "past"), [travel]);

  /** Untuk penghapusan dan perubahan besar: jalankan, lalu tawarkan pembatalan. */
  const updateWithUndo = useCallback(
    (message: string, recipe: (draft: Draft) => void) => {
      const before = current.current?.draft;
      if (!before) return;
      const next = produce(before, (draft) => {
        recipe(draft);
      });
      commit(splitLines(next), true);
      setNotice({
        message,
        undo: () => {
          commit(before, true);
          setNotice(null);
        },
      });
    },
    [commit],
  );

  /** Buka draf sebagai laporan baru. Laporan sebelumnya tetap ada di rak. */
  const openDraft = useCallback(
    (draft: Draft, message: string, untouched = false) => {
      const previous = current.current;
      load({ id: newReportId(), draft: splitLines(draft), untouched });
      setNotice({
        message,
        undo:
          previous && !previous.untouched
            ? () => {
                load(previous);
                setNotice(null);
              }
            : undefined,
      });
    },
    [load],
  );

  return {
    draft: report?.draft ?? null,
    reportId: report?.id ?? "",
    saved,
    notice,
    dismissNotice: () => setNotice(null),
    update,
    updateWithUndo,
    undo,
    redo,
    canUndo: steps.undo,
    canRedo: steps.redo,
    openDraft,
    fillSample: async (name: SampleName) => {
      try {
        openDraft(
          await readSample(name),
          "Contoh data dimuat. Nama dan angkanya hanya ilustrasi.",
          true,
        );
      } catch {
        setNotice({ message: "Contoh data gagal dimuat. Periksa koneksi, lalu coba lagi." });
      }
    },
  };
}

/** Slide hanya disusun di halaman slide, jadi laporan tidak menunggunya. */
export function usePreview(draft: Draft, withSlides: boolean) {
  const [preview, setPreview] = useState<Preview | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const next = await fetchPreview(draft, withSlides, controller.signal);
        setPreview((shown) => keepSame(shown, next));
        setFailed(false);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [draft, withSlides, attempt]);

  return { preview, failed, retry: () => setAttempt((count) => count + 1) };
}

/** Bagian yang isinya sama memakai objek lama, supaya kertas tidak digambar ulang tiap ketikan. */
function keepSame(shown: Preview | null, next: Preview): Preview {
  if (!shown) return next;
  const result = { ...next };
  for (const key of Object.keys(next) as (keyof Preview)[])
    if (JSON.stringify(shown[key]) === JSON.stringify(next[key]))
      Object.assign(result, { [key]: shown[key] });
  return result;
}

/** Nomor halaman menyusul setelah berhenti mengetik, karena seluruh dokumen harus dihitung. */
export function usePages(draft: Draft): PageNumbers | null {
  const [pages, setPages] = useState<PageNumbers | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const next = await fetchPages(draft, controller.signal);
        setPages((shown) => (JSON.stringify(shown) === JSON.stringify(next) ? shown : next));
      } catch {
        // Pemberitahuan server mati sudah ditampilkan oleh pratinjau.
      }
    }, 900);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [draft]);

  return pages;
}

/** Contoh slide pengguna dalam semua desain. Hanya diminta di halaman slide. */
export function useDesigns(draft: Draft): DesignSample[] {
  const [samples, setSamples] = useState<DesignSample[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        setSamples(await fetchDesigns(draft, controller.signal));
      } catch {
        // Pemberitahuan server mati sudah ditampilkan oleh pratinjau.
      }
    }, 150);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [draft]);

  return samples;
}
