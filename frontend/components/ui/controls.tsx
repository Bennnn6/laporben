import type { ComponentProps, ReactNode } from "react";

const INPUT =
  "w-full rounded-md border border-desk-deep bg-paper px-3 py-2 text-base placeholder:text-soft/70 hover:border-soft sm:text-[0.95rem]";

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
  marker: "bg-marker text-ink hover:bg-[#ffdb2e]",
  outline: "border border-desk-deep bg-paper hover:border-soft",
  onCover: "border border-white/40 text-white hover:bg-white/10",
  quiet: "text-cover hover:bg-tint",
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
      className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-md px-3.5 py-2 text-sm font-semibold whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-55 ${BUTTON[kind]} ${className}`}
      {...props}
    />
  );
}

export function Choices<Value extends string | number>({
  legend,
  name,
  value,
  options,
  onChange,
}: {
  legend: string;
  name: string;
  value: Value;
  options: { value: Value; label: string; hint?: string }[];
  onChange: (value: Value) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-semibold">{legend}</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map((option) => (
          <label
            key={option.value}
            className="flex cursor-pointer items-start gap-3 rounded-md border border-desk-deep bg-paper px-3 py-2.5 hover:border-soft has-checked:border-cover has-checked:bg-tint has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-cover"
          >
            <input
              type="radio"
              name={name}
              className="mt-1 accent-cover outline-none"
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            <span>
              <span className="block font-medium">{option.label}</span>
              {option.hint && <span className="block text-sm text-soft">{option.hint}</span>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
