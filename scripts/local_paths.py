"""Resolve optional tool paths without executing the local configuration."""
import os
import shutil
from pathlib import Path

def tool_path(key, fallback):
    if os.environ.get(key):
        return Path(os.environ[key])
    config = Path(__file__).resolve().parents[1] / ".env.local"
    if config.is_file():
        for line in config.read_text(encoding="utf-8-sig").splitlines():
            name, _, value = line.partition("=")
            if name.strip() == key and value.strip():
                return Path(value.strip())
    return Path(shutil.which(str(fallback)) or fallback)
