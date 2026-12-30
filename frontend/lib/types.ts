import type { components } from "./api-types.ts";

type Schemas = components["schemas"];

/** Skema API menandai isian berdefault sebagai opsional. Di draf, semuanya selalu ada. */
type Complete<T> = T extends (infer Item)[]
  ? Complete<Item>[]
  : T extends object
    ? { [Key in keyof T]-?: Complete<Exclude<T[Key], undefined>> }
    : T;

export type Draft = Complete<Schemas["ProjectPayload"]>;
export type Identity = Draft["identity"];
export type ReportFormat = Draft["format"];
export type Chapter = Draft["chapters"][number];
export type Section = Chapter["sections"][number];
export type Block = Section["blocks"][number];
export type BlockType = Block["type"];
export type BlockOf<Type extends BlockType> = Extract<Block, { type: Type }>;
export type Reference = Draft["references"][number];
export type Preview = Schemas["Preview"];
export type Slide = Preview["slides"][number];
export type Theme = Preview["theme"];
export type DesignSample = Schemas["DesignSample"];
export type SlideDesign = Draft["slides"];
export type SlideColumn = Slide["columns"][number];

/** Kalimat yang sedang diedit, disorot di laporan dan slide. */
export type Active = { blockId: string; sentence: number } | null;
