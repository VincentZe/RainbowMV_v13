"""Write a lightweight size inventory for the Rainbow Factory workspace."""
from __future__ import annotations

import csv
import json
import os
import stat
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs"


def linked(path: Path) -> bool:
    # Junctions can lead into a different version of this project on Windows.
    return bool(getattr(path.lstat(), "st_file_attributes", 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT) or path.is_symlink()


def walk_size(path: Path) -> tuple[int, int]:
    total = 0
    count = 0
    for root, dirs, files in os.walk(path):
        dirs[:] = [d for d in dirs if not linked(Path(root, d))]
        for name in files:
            file = Path(root, name)
            try:
                # Count the link itself, never the linked deliverable a second time.
                total += file.lstat().st_size
                count += 1
            except OSError:
                continue
    return total, count


def record(path: Path, label: str) -> dict[str, object]:
    size, files = walk_size(path)
    return {
        "path": label,
        "bytes": size,
        "gigabytes": round(size / 1_000_000_000, 3),
        "files": files,
        "updated": datetime.fromtimestamp(path.stat().st_mtime).isoformat(timespec="seconds"),
    }


def main() -> None:
    # Parent totals include their children. Shortcuts count only their own bytes.
    roots = [ROOT / name for name in ("src", "scripts", "match_render",
                                     "out", "assets", "archive", "delivery")]
    for label in ("out", "out/cycles", "out/shots", "assets", "delivery"):
        folder = ROOT / label
        if folder.is_dir() and not linked(folder):
            roots.extend(sorted(folder.iterdir()))
    rows = [record(path, path.relative_to(ROOT).as_posix()) for path in roots
            if path.is_dir() and not linked(path)]
    rows.sort(key=lambda row: int(row["bytes"]), reverse=True)
    OUT.mkdir(exist_ok=True)
    (OUT / "PROJECT_INVENTORY.json").write_text(
        json.dumps({"generated": datetime.now().isoformat(timespec="seconds"), "entries": rows}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    with (OUT / "PROJECT_INVENTORY.csv").open("w", newline="", encoding="utf-8-sig") as stream:
        writer = csv.DictWriter(stream, fieldnames=("path", "gigabytes", "files", "updated"))
        writer.writeheader()
        writer.writerows({key: row[key] for key in writer.fieldnames} for row in rows)
    print(f"Wrote {len(rows)} inventory entries")


if __name__ == "__main__":
    main()
