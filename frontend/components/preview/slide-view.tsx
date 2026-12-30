import type { CSSProperties } from "react";
import type { Active, Draft, Slide, SlideColumn, Theme } from "@/lib/types";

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
        clipPath: shape.kind === "triangle" ? "polygon(100% 0, 100% 100%, 0 100%)" : undefined,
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
        <li key={index} style={{ marginTop: index ? pt(column.gap) : 0 }}>
          <PointText point={point} active={active} onPick={onPick} />
        </li>
      ))}
    </List>
  );
}

const NUMBER_WIDTH = 0.75;

function Cards({ slide, theme, active, onPick }: { slide: Slide } & Shared) {
  const [column] = slide.columns;
  const rows = slide.card_rows;
  return column.points.map((point, index) => (
    <div
      key={index}
      className={rows ? "flex items-center" : ""}
      style={{
        ...place(slide.cards[index]),
        background: theme.colors.surface,
        color: theme.colors.text,
        padding: rows ? `${inch(0.1)} ${inch(CARD_PADDING)}` : inch(CARD_PADDING),
        fontSize: pt(column.size),
        lineHeight: 1.2,
      }}
    >
      {column.start && (
        <p
          className="shrink-0 font-bold"
          style={{
            width: rows ? inch(NUMBER_WIDTH) : undefined,
            fontSize: pt(rows ? 30 : 26),
            color: theme.colors.accent,
          }}
        >
          {column.start + index}
        </p>
      )}
      <PointText point={point} active={active} onPick={onPick} />
    </div>
  ));
}

function AssetTable({ table, theme }: { table: NonNullable<Slide["table"]>; theme: Theme }) {
  const { colors } = theme;
  const total = table.widths.reduce((sum, width) => sum + width, 0);
  return (
    <table
      className="table-fixed border-collapse"
      style={{ width: inch(total), fontSize: pt(table.size), lineHeight: 1.2 }}
    >
      <tbody>
        {table.cells.map((row, r) => (
          <tr
            key={r}
            className={r ? "" : "font-bold"}
            style={{
              height: inch(table.heights[r]),
              color: r ? colors.text : colors.on_accent,
              background: r === 0 ? colors.accent : r % 2 ? colors.surface : colors.background,
            }}
          >
            {row.map((cell, c) => (
              <td
                key={c}
                style={{
                  width: inch(table.widths[c]),
                  padding: `0 ${inch(0.1)}`,
                  textAlign: table.numeric[c] ? "center" : "left",
                }}
              >
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Asset({
  slide,
  draft,
  theme,
  active,
}: {
  slide: Slide;
  draft: Draft;
  theme: Theme;
  active: Active;
}) {
  const block = draft.chapters
    .flatMap((chapter) => chapter.sections.flatMap((section) => section.blocks))
    .find((item) => item.id === slide.asset_id);
  const image = block?.type === "figure" ? block.image : null;
  const centered = Boolean(image) && !slide.columns?.length;
  return (
    <div
      data-active={active?.blockId === slide.asset_id || undefined}
      className="flex flex-col"
      style={{ ...place(slide.asset_box), gap: inch(0.08) }}
    >
      <div className={`flex min-h-0 shrink items-start ${centered ? "justify-center" : ""}`}>
        {image && (
          // eslint-disable-next-line @next/next/no-img-element -- data URL dari pengguna
          <img
            src={image}
            alt=""
            className="max-h-full max-w-full object-contain"
            style={theme.image_card ? { background: "#fff", padding: inch(0.12) } : undefined}
          />
        )}
        {slide.table && <AssetTable table={slide.table} theme={theme} />}
      </div>
      <p
        className="shrink-0"
        style={{
          fontSize: pt(13),
          lineHeight: 1.2,
          color: theme.colors.muted,
          textAlign: centered ? "center" : "left",
        }}
      >
        {slide.caption}
      </p>
    </div>
  );
}

function Logo({
  image,
  box,
  align,
  card,
}: {
  image: string | null;
  box: Box;
  align: "left" | "center" | "right";
  card?: boolean;
}) {
  if (!image) return null;
  const justify = { left: "flex-start", center: "center", right: "flex-end" }[align];
  return (
    <div className="flex items-center" style={{ ...place(box), justifyContent: justify }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- data URL dari pengguna */}
      <img
        src={image}
        alt=""
        className="max-h-full max-w-full object-contain"
        style={card ? { background: "#fff", padding: inch(0.12) } : undefined}
      />
    </div>
  );
}

function CoverView({ slide, draft, theme }: { slide: Slide; draft: Draft; theme: Theme }) {
  const { identity } = draft;
  const { cover } = theme;
  const centered = cover.title.align === "ctr" || cover.logo[0] > 9;
  return (
    <>
      <Shapes shapes={cover.shapes} theme={theme} />
      <Styled style={cover.title} size={slide.title_size} theme={theme} heading>
        {slide.title}
      </Styled>
      <Styled style={cover.info} size={slide.info_size} theme={theme}>
        {slide.info.map((line, index) => (
          <p key={index} className={index === 0 && slide.info.length > 1 ? "font-bold" : ""}>
            {line}
          </p>
        ))}
      </Styled>
      {slide.kind === "title" && (
        <Logo
          image={identity.logo}
          box={cover.logo}
          align={centered ? "center" : "left"}
          card={cover.logo_card}
        />
      )}
    </>
  );
}

/** Satu slide. Posisi, ukuran, dan warna berasal dari backend/app/core/layout.py. */
export function SlideView({
  slide,
  number,
  draft,
  theme,
  active = null,
  onPick,
}: {
  slide: Slide;
  number: number;
  draft: Draft;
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
              <Asset slide={slide} draft={draft} theme={theme} active={active} />
              {slide.columns.length > 0 && <Points column={slide.columns[0]} {...shared} />}
            </>
          )}
          <Logo
            image={draft.identity.logo}
            box={content.logo}
            align={content.logo_align === "l" ? "left" : "right"}
            card={content.logo_card}
          />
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
