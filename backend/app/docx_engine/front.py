"""Halaman awal: pengesahan, orisinalitas, abstrak, kata pengantar, dan daftar gambar atau tabel."""

from docx.enum.table import WD_ROW_HEIGHT_RULE, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.shared import Cm, Pt

from app.core.document import PreparedDocument
from app.core.numbering import number_chapters
from app.core.runs import unmark, upper
from app.docx_engine.oxml import add_bookmark, add_field, begin_field, end_field
from app.docx_engine.styles import text_width
from app.schema import Figure, Table

CAPSTONE_NAMES = {
    "CD-1": "Usulan Gagasan dan Pemilihan Topik",
    "CD-2": "Spesifikasi dan Batasan Solusi",
    "CD-3": "Desain Rancangan Solusi",
    "CD-4": "Implementasi",
    "CD-5": "Pengujian, Analisis, dan Laporan Akhir",
}
BLANK_LINE = "(...............................)"


class FrontWriter:
    def __init__(self, document, prepared: PreparedDocument, pages):
        self.document = document
        self.prepared = prepared
        self.payload = prepared.payload
        self.front = prepared.payload.front_matter
        self.pages = pages
        self.first = True
        self.sheets: list[tuple[str, str, str]] = []
        """Kunci, judul, dan bookmark tiap halaman awal. Kuncinya sama dengan front.tsx."""

    def title(self, key: str, text: str, style: str) -> None:
        self.pages.open_part()
        paragraph = self.document.add_paragraph(text, style=style)
        # Pedoman umum memakai satu bagian, jadi pindah halamannya ditulis di judul.
        paragraph.paragraph_format.page_break_before = not (self.first or self.pages.separate)
        number = len(self.sheets) + 1
        self.sheets.append((key, text, f"_Awal{number:03d}"))
        add_bookmark(paragraph, self.sheets[-1][2], 20_000 + number)
        self.first = False

    def center(self, text: str, *, size=12, bold=False, italic=False, before=0) -> None:
        if not text:
            return
        paragraph = self.document.add_paragraph(style="Sampul")
        run = paragraph.add_run(text)
        run.font.size, run.font.bold = Pt(size), bold
        run.italic = italic or None
        paragraph.paragraph_format.space_before = Pt(before)

    def signatures(self, signers: list[tuple[str, str, str]]) -> None:
        table = self.document.add_table(1, len(signers))
        table.alignment = WD_TABLE_ALIGNMENT.CENTER
        width = Cm(text_width(self.payload.format) / 2)
        for cell, (role, name, number) in zip(table.rows[0].cells, signers, strict=True):
            cell.width = width
            lines = [role, "", "", "", "", name or BLANK_LINE, f"NIP {number}" if number else "NIP"]
            for index, line in enumerate(lines):
                paragraph = cell.paragraphs[0] if index == 0 else cell.add_paragraph()
                paragraph.style = "Sampul"
                run = paragraph.add_run(line)
                run.bold = run.underline = index == 5 and bool(name)

    def authors(self, before: int) -> None:
        for index, member in enumerate(self.payload.identity.authors()):
            number = f" (NIM {member.student_id})" if member.student_id else ""
            self.center(f"{member.name}{number}", bold=True, before=before if index == 0 else 0)

    def approval(self) -> None:
        identity = self.payload.identity
        if identity.is_capstone_document():
            self.document_approval(identity)
            self.revision_timeline()
            return
        self.title("pengesahan", "LEMBAR PENGESAHAN", "Judul Awal")
        if identity.is_thesis_book():
            self.book_approval(identity)
            return
        internship = identity.doc_type == "magang"
        self.center(upper(unmark(identity.title)), size=14, bold=True, before=6)
        if internship:
            self.center(identity.course.upper(), bold=True, before=18)
            self.center(f"Periode {identity.period}" if identity.period else "", before=6)
        self.center("Oleh:", before=30)
        self.authors(before=6)
        self.center("Mengetahui,", before=42)
        first = "Pembimbing Akademik" if internship else identity.lecturer_role()
        signers = [(first, identity.supervisor, identity.supervisor_id)]
        if internship:
            signers.append(
                ("Pembimbing Lapangan", identity.field_supervisor, identity.field_supervisor_id)
            )
        self.signatures(signers)
        if internship:
            self.center("Tanda tangan dan stempel perusahaan", before=48)

    def book_approval(self, identity) -> None:
        """Lembar pengesahan buku TA dan buku Capstone FTE Universitas Telkom."""
        thesis = identity.doc_type == "ta"
        label = identity.doc_label or "Tugas Akhir"
        name = f"Buku {label}" if thesis else "bagian dari Capstone Design"
        self.center(label.upper() if thesis else "BUKU CAPSTONE DESIGN", size=14, bold=True)
        self.center(upper(unmark(identity.title)), size=14, bold=True, before=18)
        if identity.title_en:
            self.center(f"({upper(identity.title_en)})", bold=True, italic=True, before=8)
        self.center(f"Telah disetujui dan disahkan sebagai {name}", bold=True, before=24)
        program = f"Program Studi {identity.study_program}" if identity.study_program else ""
        for line in (program, identity.faculty, identity.university):
            self.center(line, bold=True, before=3)
        self.center("Disusun oleh:", bold=True, before=22)
        self.authors(before=6)
        self.center(self.place_and_date(), before=26)
        self.center("Menyetujui,")
        self.signatures(
            [
                ("Pembimbing I", identity.supervisor, identity.supervisor_id),
                ("Pembimbing II", identity.supervisor_2, identity.supervisor_2_id),
            ]
        )

    def grid(self, widths: list[float], rows: int, borders: bool = True):
        table = self.document.add_table(rows, len(widths), style="Table Grid" if borders else None)
        table.alignment = WD_TABLE_ALIGNMENT.CENTER
        table.autofit = False
        for column, width in zip(table.columns, widths, strict=True):
            column.width = Cm(width)
            for cell in column.cells:
                cell.width = Cm(width)
        return table

    @staticmethod
    def write_cell(cell, lines: list[str], *, size=10, bold=False, center=False) -> None:
        for index, line in enumerate(lines):
            paragraph = cell.paragraphs[0] if index == 0 else cell.add_paragraph()
            paragraph.style = "Isi Tabel"
            if "\t" in line:
                # Nama panjang turun sejajar dengan awal isinya, bukan dengan labelnya.
                paragraph.paragraph_format.left_indent = Cm(2.2)
                paragraph.paragraph_format.first_line_indent = Cm(-2.2)
                paragraph.paragraph_format.tab_stops.add_tab_stop(Cm(2.0))
            if center:
                paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
            run = paragraph.add_run(line)
            run.font.size, run.bold = Pt(size), bold

    def document_approval(self, identity) -> None:
        """Lembar pengesahan dokumen CD, menurut template FTE-CD Universitas Telkom."""
        self.title("pengesahan", "Lembar Pengesahan Dokumen", "Judul Awal")
        width = text_width(self.payload.format)
        revisions = [revision for revision in self.front.revisions if revision.version]
        details = [
            ("Judul Capstone Design", unmark(identity.title)),
            ("Jenis Dokumen", CAPSTONE_NAMES[identity.capstone_doc]),
            ("Nomor Dokumen", f"FTE-{identity.capstone_doc}"),
            ("Nomor Revisi", revisions[-1].version if revisions else "...."),
            ("Tanggal Pengesahan", identity.approved_on or "...................."),
            ("Fakultas", identity.faculty),
            ("Program Studi", identity.study_program),
            ("Jumlah Halaman", ""),
        ]
        table = self.grid([5.2, 0.6, width - 5.8], len(details), borders=False)
        for row, (label, value) in zip(table.rows, details, strict=True):
            for cell, text in zip(row.cells, (label, ":", value), strict=True):
                self.write_cell(cell, [text], size=12)
        add_field(table.rows[-1].cells[2].paragraphs[0], "NUMPAGES \\* Arabic", "1", dirty=True)
        self.document.add_paragraph().paragraph_format.line_spacing = Pt(12)

        half = (width - 1.9) / 2
        students = [
            ([f"Nama\t: {m.name}", f"NIM\t: {m.student_id}"], "Mahasiswa")
            for m in identity.authors()
        ]
        date = "...................."
        supervisors = [
            ([f"Nama\t: {name}", f"Tanggal\t: {date}"], f"Pembimbing {number}")
            for number, name in enumerate((identity.supervisor, identity.supervisor_2), start=1)
        ]
        table = self.grid([1.9, half, half], 1 + len(students) + len(supervisors))
        heading = table.rows[0].cells[0].merge(table.rows[0].cells[2])
        self.write_cell(heading, ["Data Pemeriksaan dan Persetujuan"])
        # Baris tanda tangan mengecil kalau anggotanya banyak, supaya tetap satu halaman.
        row_height = min(2.1, 13.0 / (len(students) + len(supervisors)))
        for index, (who, role) in enumerate(students + supervisors, start=1):
            row = table.rows[index]
            row.height, row.height_rule = Cm(row_height), WD_ROW_HEIGHT_RULE.AT_LEAST
            self.write_cell(row.cells[1], who)
            self.write_cell(row.cells[2], [f"Jabatan\t: {role}", "Tanda Tangan\t:"])
        split = len(students)
        for first, last, label in (
            (1, split, "Ditulis Oleh"),
            (split + 1, split + 2, "Disetujui Oleh"),
        ):
            cell = table.rows[first].cells[0].merge(table.rows[last].cells[0])
            self.write_cell(cell, [label])

    def revision_timeline(self) -> None:
        self.title("revisi", "Timeline Revisi Dokumen", "Judul Awal")
        rows = [
            [", ".join(filter(None, [r.version, r.date])), r.note, r.fix, r.pages]
            for r in self.front.revisions
        ]
        rows += [[""] * 4] * max(0, 4 - len(rows))
        width = text_width(self.payload.format)
        table = self.grid([width * share for share in (0.2, 0.28, 0.34, 0.18)], len(rows) + 1)
        header = ["Versi, Tanggal", "Revisi", "Perbaikan yang dilakukan", "Halaman Revisi"]
        for cell, text in zip(table.rows[0].cells, header, strict=True):
            self.write_cell(cell, [text], size=11, bold=True, center=True)
        for row, values in zip(table.rows[1:], rows, strict=True):
            for cell, text in zip(row.cells, values, strict=True):
                self.write_cell(cell, [text], size=11)

    def place_and_date(self) -> str:
        return f"{self.payload.identity.city or '....................'}, ...................."

    def originality(self) -> None:
        """Data pribadi sengaja dikosongkan supaya diisi tangan oleh penandatangan."""
        identity = self.payload.identity
        self.title("orisinalitas", "LEMBAR PERNYATAAN ORISINALITAS", "Judul Awal")
        blank = "." * 50
        rows = [("Nama", identity.author), ("NIM", identity.student_id)]
        rows += [("Program Studi", identity.study_program), ("Alamat", blank)]
        rows += [("No. Telepon", blank), ("Email", blank)]
        for label, value in rows:
            paragraph = self.document.add_paragraph(f"{label}\t: {value or blank}")
            paragraph.paragraph_format.tab_stops.add_tab_stop(Cm(3.5))
        names = {
            "ta": identity.doc_label or "Tugas Akhir",
            "makalah": "makalah",
            "capstone": "buku Capstone Design",
        }
        kind = names.get(identity.doc_type, "laporan")
        first = self.document.add_paragraph(style="Body Text")
        first.add_run(
            f"Dengan ini saya menyatakan bahwa {kind} berikut adalah hasil karya sendiri:"
        )
        first.paragraph_format.space_before = Pt(18)
        self.center(upper(unmark(identity.title)), bold=True, before=12)
        if identity.title_en:
            self.center(f"({upper(identity.title_en)})", bold=True, italic=True, before=4)
        last = self.document.add_paragraph(style="Body Text")
        last.paragraph_format.space_before = Pt(12)
        last.add_run(
            "Semua sumber yang saya kutip sudah dicantumkan. Jika kemudian ditemukan pelanggaran "
            "kejujuran akademik dalam karya ini, saya bersedia menerima sanksi sesuai aturan yang "
            "berlaku."
        )
        closing = (self.place_and_date(), identity.author or BLANK_LINE, identity.student_id)
        for index, line in enumerate(closing):
            paragraph = self.document.add_paragraph(line)
            paragraph.paragraph_format.left_indent = Cm(text_width(self.payload.format) / 2)
            paragraph.paragraph_format.space_before = Pt((30, 60, 0)[index])

    def prose(self, key: str, title: str, text: str) -> None:
        self.title(key, title, "Judul Awal")
        for line in filter(str.strip, text.splitlines()):
            paragraph = self.document.add_paragraph(style="Body Text")
            for run in self.prepared.runs(line.strip()):
                added = paragraph.add_run(run.text)
                added.italic = run.italic or None

    def keywords(self, label: str, words: str) -> None:
        if not words:
            return
        paragraph = self.document.add_paragraph()
        paragraph.paragraph_format.space_before = Pt(12)
        paragraph.add_run(f"{label}: ").bold = True
        paragraph.add_run(words).italic = True

    def signature(self) -> None:
        """Penutup kata pengantar."""
        identity = self.payload.identity
        group = len(identity.authors()) > 1
        lines = ("Tim Penulis",) if group else ("Penulis", identity.author)
        for index, line in enumerate(lines):
            paragraph = self.document.add_paragraph(line)
            paragraph.alignment = WD_ALIGN_PARAGRAPH.RIGHT
            paragraph.paragraph_format.space_before = Pt(24 if index == 0 else 42)

    def listing(self, key: str, title: str, kind: str, block_type) -> None:
        blocks = [
            block
            for _, chapter in number_chapters(self.payload)
            for section in chapter.sections
            for block in section.blocks
            if isinstance(block, block_type)
        ]
        if not blocks:
            return
        self.title(key, title, "Judul Daftar")
        paragraph = None
        for index, block in enumerate(blocks):
            paragraph = self.document.add_paragraph(style="table of figures")
            if index == 0:
                begin_field(paragraph, f'TOC \\h \\z \\c "{kind}"')
            paragraph.add_run(f"{self.prepared.caption(block.id, block.caption)}\t")
            add_field(paragraph, f"PAGEREF _Cap{block.id} \\h", dirty=True)
        end_field(paragraph)

    def write(self, add_contents) -> None:
        if self.front.approval:
            self.approval()
        if self.front.originality:
            self.originality()
        if self.front.abstract.strip():
            self.prose("abstract", "ABSTRAK", self.front.abstract)
            self.keywords("Kata Kunci", self.front.keywords)
        if self.front.abstract_en.strip():
            self.prose("abstract_en", "ABSTRACT", self.front.abstract_en)
            self.keywords("Keywords", self.front.keywords_en)
        if self.front.preface.strip():
            self.prose("preface", "KATA PENGANTAR", self.front.preface)
            self.signature()
        if self.front.thanks.strip():
            self.prose("thanks", "UCAPAN TERIMA KASIH", self.front.thanks)
        if self.front.contents:
            titled = [(text, mark) for _, text, mark in self.sheets]
            self.title("isi", "DAFTAR ISI", "Judul Daftar")
            add_contents(titled)
        if self.front.list_of_figures:
            self.listing("figure", "DAFTAR GAMBAR", "Gambar", Figure)
        if self.front.list_of_tables:
            self.listing("table", "DAFTAR TABEL", "Tabel", Table)
