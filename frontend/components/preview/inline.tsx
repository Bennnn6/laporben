import { Fragment } from "react";
import { parseInline, type Labels } from "@/lib/text";

export function Inline({ text, labels }: { text: string; labels: Labels }) {
  return parseInline(text, labels).map((run, index) =>
    run.italic ? <em key={index}>{run.text}</em> : <Fragment key={index}>{run.text}</Fragment>,
  );
}
