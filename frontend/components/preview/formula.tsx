import { createElement, type ReactNode } from "react";
import type { Preview } from "@/lib/types";

type Node = Preview["equations"][string];

const TAGS = {
  row: "mrow",
  frac: "mfrac",
  sub: "msub",
  sup: "msup",
  subsup: "msubsup",
  sqrt: "msqrt",
};

function render({ kind, text = "", children = [] }: Node, key?: number): ReactNode {
  if (kind !== "text")
    return createElement(TAGS[kind], { key }, ...children.map((child) => render(child)));
  if (/^\p{L}/u.test(text)) return createElement("mi", { key }, text);
  return createElement(/^\d/.test(text) ? "mn" : "mo", { key }, text);
}

/** Rumus dari pohon yang disusun server, sama dengan yang dicetak di Word. */
export function Formula({ node }: { node: Node }) {
  return createElement("math", null, render(node));
}
