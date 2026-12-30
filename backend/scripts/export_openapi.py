"""Tulis skema OpenAPI untuk dijadikan tipe TypeScript."""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).parents[1]
sys.path.insert(0, str(ROOT))

from app.main import app  # noqa: E402

target = ROOT.parent / "frontend" / "lib" / "openapi.json"
target.parent.mkdir(parents=True, exist_ok=True)
target.write_text(json.dumps(app.openapi(), indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
print(f"Tersimpan: {target}")
