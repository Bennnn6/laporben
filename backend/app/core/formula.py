"""Rumus yang diketik biasa, misalnya P_n = P_0 * (1 + r)^n, diurai menjadi pohon.

Pohon yang sama dipakai untuk rumus Word dan pratinjau, jadi keduanya selalu sama.
Rumus yang belum selesai diketik tetap ditampilkan apa adanya, tidak pernah gagal.
"""

import re
from typing import Literal

from pydantic import BaseModel


class MathNode(BaseModel):
    kind: Literal["text", "row", "frac", "sub", "sup", "subsup", "sqrt"]
    text: str = ""
    children: list["MathNode"] = []


GREEK_NAMES = (
    "alpha beta gamma delta epsilon eta theta lambda mu pi rho sigma tau phi omega "
    "Delta Sigma Phi Omega"
)
GREEK = dict(zip(GREEK_NAMES.split(" "), "αβγδεηθλμπρστφωΔΣΦΩ", strict=True))
SYMBOLS = {"*": "×", "-": "−", "<=": "≤", ">=": "≥", "!=": "≠", "+-": "±", "~=": "≈"}
TOKEN = re.compile(r"(\s*)(\d+(?:[.,]\d+)*|[^\W\d_][^\W_]*|<=|>=|!=|\+-|~=|\S)")
CLOSING = {"(": ")", "{": "}"}
MAX_DEPTH = 12


def text(value: str) -> MathNode:
    return MathNode(kind="text", text=value)


def row(children: list[MathNode]) -> MathNode:
    return children[0] if len(children) == 1 else MathNode(kind="row", children=children)


class Parser:
    def __init__(self, source: str):
        found = TOKEN.findall(source)
        self.tokens = [token for _, token in found]
        # Kata dan angka yang ditulis terpisah tetap terpisah, misalnya "5 km".
        self.gaps = {
            index
            for index in range(1, len(found))
            if found[index][0]
            and re.search(r"[\w%)}]$", found[index - 1][1])
            and re.match(r"[\w(]", found[index][1])
        }
        self.position = 0

    def peek(self) -> str:
        return self.tokens[self.position] if self.position < len(self.tokens) else ""

    def take(self) -> str:
        token = self.peek()
        self.position += 1
        return token

    def items(self, closing: str, depth: int) -> list[MathNode]:
        found: list[MathNode] = []
        while self.peek() and self.peek() != closing:
            if self.peek() == "/" and found and self.position + 1 < len(self.tokens):
                self.take()
                over = self.unwrap(found.pop())
                found.append(
                    MathNode(kind="frac", children=[over, self.unwrap(self.factor(depth))])
                )
            else:
                if found and self.position in self.gaps:
                    found.append(text("\xa0"))
                found.append(self.factor(depth))
        return found

    @staticmethod
    def unwrap(node: MathNode) -> MathNode:
        """Kurung di sekeliling pembilang dan penyebut tidak perlu ditulis lagi."""
        parts = node.children
        if node.kind == "row" and len(parts) > 2 and (parts[0].text, parts[-1].text) == ("(", ")"):
            return row(parts[1:-1])
        return node

    def factor(self, depth: int) -> MathNode:
        base = self.atom(depth)
        scripts: dict[str, MathNode] = {}
        while self.peek() in ("_", "^") and self.peek() not in scripts:
            if self.position + 1 >= len(self.tokens):
                break
            mark = self.take()
            if self.peek() in ("-", "+"):
                token = self.take()
                sign = text(SYMBOLS.get(token, token))
                scripts[mark] = row([sign, self.atom(depth)]) if self.peek() else sign
            else:
                scripts[mark] = self.atom(depth)
        if len(scripts) == 2:
            return MathNode(kind="subsup", children=[base, scripts["_"], scripts["^"]])
        for mark, script in scripts.items():
            return MathNode(kind="sub" if mark == "_" else "sup", children=[base, script])
        return base

    def group(self, depth: int) -> tuple[list[MathNode], bool]:
        """Isi kurung, dan apakah kurungnya sudah ditutup."""
        closing = CLOSING[self.take()]
        inside = self.items(closing, depth + 1)
        return inside, self.take() == closing

    def atom(self, depth: int) -> MathNode:
        token = self.peek()
        nested = depth < MAX_DEPTH
        if token in CLOSING and nested:
            inside, closed = self.group(depth)
            if token == "{" and closed:
                return row(inside)
            ends = [text(CLOSING[token])] if closed else []
            return MathNode(kind="row", children=[text(token), *inside, *ends])
        self.take()
        if token in ("sqrt", "√") and self.peek() == "(" and nested:
            return MathNode(kind="sqrt", children=[row(self.group(depth)[0])])
        return text(GREEK.get(token, SYMBOLS.get(token, token)))


def parse_formula(source: str) -> MathNode:
    return MathNode(kind="row", children=Parser(source).items("", 0))
