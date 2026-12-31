import type { ComponentProps, ReactNode } from "react";

const INPUT =
  "w-full rounded-md border border-edge bg-paper px-3 py-2 text-base placeholder:text-soft/70 hover:border-soft sm:text-[0.95rem]";

export function Field({
  label,
  hint,
  children,
  className = "",
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-sm font-semibold">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-sm text-soft">{hint}</span>}
    </label>
  );
}

export function TextInput({ className = "", ...props }: ComponentProps<"input">) {
  return <input type="text" maxLength={300} className={`${INPUT} ${className}`} {...props} />;
}

/** Tingginya mengikuti isi, jadi tidak ada kotak gulir di dalam kotak gulir. */
export function TextArea({ className = "", ...props }: ComponentProps<"textarea">) {
  return (
    <textarea
      maxLength={20_000}
      className={`${INPUT} field-sizing-content min-h-28 resize-y leading-relaxed ${className}`}
      {...props}
    />
  );
}

export function Select({ className = "", ...props }: ComponentProps<"select">) {
  return <select className={`${INPUT} ${className}`} {...props} />;
}

const BUTTON = {
  primary: "bg-cover text-white hover:bg-cover-deep",
  outline: "border border-edge bg-paper hover:bg-well",
  quiet: "text-ink hover:bg-well",
  danger: "text-soft hover:bg-pen/8 hover:text-pen",
};

export function Button({
  kind = "outline",
  className = "",
  ...props
}: ComponentProps<"button"> & { kind?: keyof typeof BUTTON }) {
  return (
    <button
      type="button"
      className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-3.5 max-xl:min-h-11 py-2 text-sm font-semibold whitespace-nowrap disabled:cursor-not-allowed transition-colors disabled:opacity-55 ${BUTTON[kind]} ${className}`}
      {...props}
    />
  );
}

/** Penanda format file dan keterangan teknis. */
export function Tag({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={`inline-flex items-center rounded border border-line bg-paper px-1.5 py-0.5 font-mono text-xs font-medium whitespace-nowrap text-soft ${className}`}
    >
      {children}
    </span>
  );
}
