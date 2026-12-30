"""Potongan OOXML yang belum disediakan python-docx."""

from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn

from app.core.formula import MathNode


def element(tag: str, **attributes: str):
    node = OxmlElement(tag)
    for name, value in attributes.items():
        node.set(qn(f"w:{name}"), str(value))
    return node


def insert_before(parent, node, *followers: str) -> None:
    """Sisipkan node sebelum elemen pertama dari daftar, supaya urutan skema OOXML terjaga."""
    for child in parent:
        if child.tag in {qn(f"w:{name}") for name in followers}:
            child.addprevious(node)
            return
    parent.append(node)


def add_field(paragraph, instruction: str, cached: str = "", dirty: bool = False) -> None:
    """Field kompleks: begin, instruksi, separate, hasil sementara, end."""
    begin_field(paragraph, instruction, dirty)
    if cached:
        paragraph.add_run(cached)
    end_field(paragraph)


def begin_field(paragraph, instruction: str, dirty: bool = False) -> None:
    begin = element("w:fldChar", fldCharType="begin")
    if dirty:
        begin.set(qn("w:dirty"), "true")
    paragraph.add_run()._r.append(begin)
    code = element("w:instrText")
    code.set("{http://www.w3.org/XML/1998/namespace}space", "preserve")
    code.text = f" {instruction} "
    paragraph.add_run()._r.append(code)
    paragraph.add_run()._r.append(element("w:fldChar", fldCharType="separate"))


def end_field(paragraph) -> None:
    paragraph.add_run()._r.append(element("w:fldChar", fldCharType="end"))


def add_bookmark(paragraph, name: str, id_: int) -> None:
    start = element("w:bookmarkStart", id=str(id_), name=name)
    first_run = paragraph._p.find(qn("w:r"))
    first_run.addprevious(start)
    paragraph._p.append(element("w:bookmarkEnd", id=str(id_)))


def anchor_picture(inline, left: int, top: int) -> None:
    """Ubah gambar sebaris menjadi gambar di belakang teks, diukur dari pojok kertas."""
    anchor = parse_xml(
        f'<wp:anchor {nsdecls("wp")} distT="0" distB="0" distL="0" distR="0" simplePos="0" '
        'relativeHeight="1" behindDoc="1" locked="0" layoutInCell="1" allowOverlap="1">'
        '<wp:simplePos x="0" y="0"/>'
        f'<wp:positionH relativeFrom="page"><wp:posOffset>{int(left)}</wp:posOffset></wp:positionH>'
        f'<wp:positionV relativeFrom="page"><wp:posOffset>{int(top)}</wp:posOffset></wp:positionV>'
        "</wp:anchor>"
    )
    for child in list(inline):
        anchor.append(child)
        if child.tag == qn("wp:extent"):
            anchor.append(parse_xml(f'<wp:effectExtent {nsdecls("wp")} l="0" t="0" r="0" b="0"/>'))
            anchor.append(OxmlElement("wp:wrapNone"))
    inline.getparent().replace(inline, anchor)


class ListNumbering:
    """Definisi daftar bernomor dan berpoin. Tiap daftar bernomor mulai lagi dari 1."""

    def __init__(self, document):
        self.root = document.part.numbering_part.element
        taken = [int(n.get(qn("w:abstractNumId"))) for n in self.root.findall(qn("w:abstractNum"))]
        base = max(taken, default=-1) + 1
        self.decimal = self._define(base, "decimal", "%1.")
        self.bullet = self._define(base + 1, "bullet", "•")
        self.bullet_num = self._instance(self.bullet)

    def _define(self, id_: int, number_format: str, text: str) -> int:
        abstract = element("w:abstractNum", abstractNumId=id_)
        abstract.append(element("w:multiLevelType", val="singleLevel"))
        level = element("w:lvl", ilvl="0")
        level.append(element("w:start", val="1"))
        level.append(element("w:numFmt", val=number_format))
        level.append(element("w:lvlText", val=text))
        level.append(element("w:lvlJc", val="left"))
        properties = element("w:pPr")
        properties.append(element("w:ind", left="567", hanging="425"))
        level.append(properties)
        abstract.append(level)
        first_num = self.root.find(qn("w:num"))
        if first_num is not None:
            first_num.addprevious(abstract)
        else:
            self.root.append(abstract)
        return id_

    def _instance(self, abstract_id: int) -> int:
        num = self.root.add_num(abstract_id)
        num.add_lvlOverride(ilvl=0).add_startOverride(1)
        return num.numId

    def apply(self, paragraphs: list, ordered: bool) -> None:
        num_id = self._instance(self.decimal) if ordered else self.bullet_num
        for paragraph in paragraphs:
            properties = paragraph._p.get_or_add_pPr().get_or_add_numPr()
            properties.get_or_add_ilvl().val = 0
            properties.get_or_add_numId().val = num_id


MATH_PARTS = {
    "frac": ("f", ("num", "den")),
    "sub": ("sSub", ("e", "sub")),
    "sup": ("sSup", ("e", "sup")),
    "subsup": ("sSubSup", ("e", "sub", "sup")),
    "sqrt": ("rad", ("e",)),
}


def math_nodes(node: MathNode) -> list:
    """Rumus Word yang bisa diedit. Baris menjadi beberapa node berurutan."""
    if node.kind == "row":
        return [made for child in node.children for made in math_nodes(child)]
    if node.kind == "text":
        run = OxmlElement("m:r")
        # Variabel satu huruf miring; singkatan seperti SUT dan angka tegak.
        if not (len(node.text) == 1 and node.text.isalpha()):
            properties = OxmlElement("m:rPr")
            style = OxmlElement("m:sty")
            style.set(qn("m:val"), "p")
            properties.append(style)
            run.append(properties)
        fonts = element("w:rPr")
        fonts.append(element("w:rFonts", ascii="Cambria Math", hAnsi="Cambria Math"))
        run.append(fonts)
        content = OxmlElement("m:t")
        content.text = node.text
        run.append(content)
        return [run]
    tag, slots = MATH_PARTS[node.kind]
    made = OxmlElement(f"m:{tag}")
    if node.kind == "sqrt":
        properties = OxmlElement("m:radPr")
        hidden = OxmlElement("m:degHide")
        hidden.set(qn("m:val"), "1")
        properties.append(hidden)
        made.extend([properties, OxmlElement("m:deg")])
    for slot, child in zip(slots, node.children, strict=True):
        part = OxmlElement(f"m:{slot}")
        part.extend(math_nodes(child))
        made.append(part)
    return [made]


def add_formula(paragraph, node: MathNode) -> None:
    formula = OxmlElement("m:oMath")
    formula.extend(math_nodes(node))
    paragraph._p.append(formula)
