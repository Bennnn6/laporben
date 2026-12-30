import type { CSSProperties } from "react";
import { numericColumns } from "@/lib/table";
import { plain, type Labels } from "@/lib/text";
import type { Active, Block, Draft, Slide, SlideColumn, Theme } from "@/lib/types";

type Box = Slide["asset_box"];
type Style = Theme["content"]["title"];
export type Pick = (blockId: string, sentence: number) => void;

const inch = (size: number) => `calc(var(--in) * ${size})`;
const pt = (size: number) => `calc(var(--pt) * ${size})`;
const place = ([left, top, width, height]: Box): CSSProperties => ({
  position: "absolute",
  left: inch(left),
  top: inch(top),
  width: inch(width),
  height: inch(height),
});

const CARD_PADDING = 0.28;
const FONTS = {
  Calibri: "Carlito, Calibri, sans-serif",
  Cambria: "Caladea, Cambria, serif",
  Arial: "Arimo, Arial, sans-serif",
};
const JUSTIFY = { t: "flex-start", ctr: "center", b: "flex-end" };
const ALIGN = { l: "left", ctr: "center", r: "right" } as const;

function Styled({
  style,
  size = style.size,
  theme,
  heading = false,
  children,
}: {
  style: Style;
  size?: number;
  theme: Theme;
  heading?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      style={{
        ...place(style.box),
        display: "flex",
        flexDirection: "column",
        justifyContent: JUSTIFY[style.anchor],
        textAlign: ALIGN[style.align],
        color: theme.colors[style.color],
        fontWeight: style.bold ? 700 : 400,
        fontSize: pt(size),
        fontFamily: heading ? FONTS[theme.fonts.heading] : undefined,
        lineHeight: 1.17,
      }}
    >
      {children}
    </div>
  );
}

function Shapes({ shapes, theme }: { shapes: Theme["content"]["shapes"]; theme: Theme }) {
  return shapes?.map((shape, index) => (
    <div
      key={index}
      style={{
        ...place(shape.box),
        background: theme.colors[shape.color],
        borderRadius: shape.kind === "ellipse" ? "50%" : 0,
      }}
    />
  ));
}

function PointText({
  point,
  active,
  onPick,
}: {
  point: SlideColumn["points"][number];
  active: Active;
  onPick?: Pick;
}) {
  const { block_id: blockId, sentence } = point;
  if (blockId == null || sentence == null) return point.text;
  const marked = active?.blockId === blockId && active.sentence === sentence;
  return (
    <span
      data-active={marked || undefined}
      className={marked ? "marker" : onPick ? "cursor-pointer hover:bg-marker/35" : ""}
      // Stabilo kuning selalu berteks gelap, termasuk di desain berlatar gelap.
      style={marked ? { color: "#1d2433" } : undefined}
      onClick={onPick && (() => onPick(blockId, sentence))}
    >
      {point.text}
    </span>
  );
}

type Shared = { theme: Theme; active: Active; onPick?: Pick };

function Points({ column, theme, active, onPick }: { column: SlideColumn } & Shared) {
  const List = column.start ? "ol" : "ul";
  return (
    <List
      start={column.start ?? undefined}
      className={column.start ? "list-decimal" : "list-disc"}
      style={{
        ...place(column.box),
        fontSize: pt(column.size),
        lineHeight: 1.2,
        paddingLeft: inch(0.36),
        color: theme.colors.text,
      }}
    >
      {column.points.map((point, index) => (
        <li key={index} style={{ marginTop: index ? pt(10) : 0 }}>
          <PointText point={point} active={active} onPick={onPick} />
        </li>
      ))}
    </List>
  );
}

function Cards({ slide, theme, active, onPick }: { slide: Slide } & Shared) {
  const [column] = slide.columns;
  return column.points.map((point, index) => (
    <div
      key={index}
      style={{
        ...place(slide.cards[index]),
        background: theme.colors.surface,
        color: theme.colors.text,
        padding: inch(CARD_PADDING),
        fontSize: pt(column.size),
        lineHeight: 1.2,
      }}
    >
      {column.start && (
        <p className="font-bold" style={{ fontSize: pt(26), color: theme.colors.accent }}>
          {column.start + index}
        </p>
      )}
      <PointText point={point} active={active} onPick={onPick} />
    </div>
  ));
}

function AssetTable({
  block,
  labels,
  theme,
  height,
}: {
  block: Extract<Block, { type: "table" }>;
  labels: Labels;
  theme: Theme;
  height: number;
}) {
  const rows = block.rows.slice(0, 8);
  const numeric = numericColumns(rows);
  const size = Math.min(18, ((height - 0.5) * 72) / ((rows.length + 1) * 1.7));
  const padding = `${pt(size * 0.22)} ${pt(9)}`;
  const { colors } = theme;
  const cells = (row: string[], header = false) =>
    row.slice(0, 6).map((cell, column) => {
      const Cell = header ? "th" : "td";
      return (
        <Cell key={column} style={{ padding, textAlign: numeric[column] ? "center" : "left" }}>
          {plain(cell, labels)}
        </Cell>
      );
    });
  return (
    <table className="border-collapse" style={{ fontSize: pt(size), lineHeight: 1.2 }}>
      <thead style={{ background: colors.accent, color: colors.on_accent }}>
        <tr>{cells(block.headers, true)}</tr>
      </thead>
      <tbody style={{ color: colors.text }}>
        {rows.map((row, index) => (
          <tr key={index} style={{ background: index % 2 ? colors.background : colors.surface }}>
            {cells(row)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Asset({
  slide,
  draft,
  labels,
  theme,
  active,
}: {
  slide: Slide;
  draft: Draft;
  labels: Labels;
  theme: Theme;
  active: Active;
}) {
  const block = draft.chapters
    .flatMap((chapter) => chapter.sections.flatMap((section) => section.blocks))
    .find((item) => item.id === slide.asset_id);
  const alone = !slide.columns?.length;
  return (
    <div
      data-active={active?.blockId === slide.asset_id || undefined}
      className="flex flex-col"
      style={{ ...place(slide.asset_box), gap: inch(0.08) }}
    >
      <div className={`flex min-h-0 shrink items-start ${alone && block?.type === "figure" ? "justify-center" : ""}`}>
        {block?.type === "figure" && block.image && (
          // eslint-disable-next-line @next/next/no-img-element -- data URL dari pengguna
          <img
            src={block.image}
            alt=""
            className="max-h-full max-w-full object-contain"
            style={theme.image_card ? { background: "#fff", padding: inch(0.12) } : undefined}
          />
        )}
        {block?.type === "table" && (
          <AssetTable block={block} labels={labels} theme={theme} height={slide.asset_box[3]} />
        )}
      </div>
      <p
        className="shrink-0"
        style={{
          fontSize: pt(13),
          lineHeight: 1.2,
          color: theme.colors.muted,
          textAlign: alone && block?.type === "figure" ? "center" : "left",
        }}
      >
        {slide.caption}
      </p>
    </div>
  );
}

function CoverView({ slide, draft, theme }: { slide: Slide; draft: Draft; theme: Theme }) {
  const { identity } = draft;
  const { cover } = theme;
  const lines = [
    [identity.author, identity.student_id].filter(Boolean).join(" / "),
    ...(slide.kind === "title"
      ? [identity.study_program, identity.faculty, identity.university, String(identity.year ?? "")]
      : []),
  ].filter(Boolean);
  const centered = cover.title.align === "ctr" || cover.logo[0] > 9;
  return (
    <>
      <Shapes shapes={cover.shapes} theme={theme} />
      <Styled style={cover.title} size={slide.title_size} theme={theme} heading>
        {slide.title}
      </Styled>
      <Styled style={cover.info} theme={theme}>
        {lines.map((line, index) => (
          <p key={index} className={index === 0 && lines.length > 1 ? "font-bold" : ""}>
            {line}
          </p>
        ))}
      </Styled>
      {slide.kind === "title" && identity.logo && (
        <div
          className={`flex ${centered ? "justify-center" : ""}`}
          style={place(cover.logo)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- data URL dari pengguna */}
          <img
            src={identity.logo}
            alt=""
            className="h-full max-w-full object-contain"
            style={cover.logo_card ? { background: "#fff", padding: inch(0.15) } : undefined}
          />
        </div>
      )}
    </>
  );
}

/** Satu slide. Posisi, ukuran, dan warna berasal dari backend/app/core/layout.py. */
export function SlideView({
  slide,
  number,
  draft,
  labels,
  theme,
  active = null,
  onPick,
}: {
  slide: Slide;
  number: number;
  draft: Draft;
  labels: Labels;
  theme: Theme;
  active?: Active;
  onPick?: Pick;
}) {
  const isCover = slide.kind === "title" || slide.kind === "closing";
  const { content, colors } = theme;
  const shared = { theme, active, onPick };
  const base = {
    background: colors[isCover ? theme.cover.background : content.background],
    fontFamily: FONTS[theme.fonts.body],
    // Titik dan nomor daftar memakai warna aksen.
    "--tw-marker": colors.accent,
  } as CSSProperties;

  return (
    <div className="slide-page [&_li]:marker:text-(--tw-marker)" style={base}>
      {isCover ? (
        <CoverView slide={slide} draft={draft} theme={theme} />
      ) : (
        <>
          <Shapes shapes={content.shapes} theme={theme} />
          <Styled style={content.title} size={slide.title_size} theme={theme} heading>
            {slide.title}
          </Styled>
          {slide.kind === "points" &&
            (slide.cards.length ? (
              <Cards slide={slide} {...shared} />
            ) : (
              <Points column={slide.columns[0]} {...shared} />
            ))}
          {slide.kind === "columns" && (
            <>
              {slide.cards.map((card, index) => (
                <div key={index} style={{ ...place(card), background: colors.surface }} />
              ))}
              {slide.columns.map((column, index) => (
                <div key={index}>
                  <p
                    className="font-bold"
                    style={{
                      ...place(column.heading_box),
                      fontSize: pt((content.column_size ?? 20) + 2),
                      lineHeight: 1.2,
                      color: colors.text,
                    }}
                  >
                    {column.heading}
                  </p>
                  <Points column={column} {...shared} />
                </div>
              ))}
            </>
          )}
          {slide.kind === "asset" && (
            <>
              <Asset slide={slide} draft={draft} labels={labels} theme={theme} active={active} />
              {slide.columns.length > 0 && <Points column={slide.columns[0]} {...shared} />}
            </>
          )}
          <Styled style={content.footer} theme={theme}>
            <span className="truncate">{draft.identity.title}</span>
          </Styled>
          <Styled style={content.number} theme={theme}>
            {number}
          </Styled>
        </>
      )}
    </div>
  );
}
