#!/usr/bin/env python3
"""Validate V500's core architecture documents and their local Markdown links."""
from __future__ import annotations

import re
import sys
from pathlib import Path
from urllib.parse import unquote

REQUIRED_DOCS = (
    "docs/V500_UNIFIED_PLATFORM_ARCHITECTURE.md",
    "docs/MASTER_IMPLEMENTATION_PLAN.md",
    "docs/V500_ECOSYSTEM_PLATFORM_ROADMAP.md",
    "docs/RESOURCE_CATALOG.md",
    "docs/RESOURCE_STORAGE_AND_INSTALLATION.md",
    "docs/PLATFORM_COMPATIBILITY.md",
    "docs/SECURITY_AND_PRIVACY.md",
    "docs/PROJECT_OVERVIEW.md",
)
CORE_LINK_DOCS = (
    "docs/V500_UNIFIED_PLATFORM_ARCHITECTURE.md",
    "docs/MASTER_IMPLEMENTATION_PLAN.md",
    "docs/PROJECT_OVERVIEW.md",
)
REQUIRED_TERMS = {
    "docs/V500_UNIFIED_PLATFORM_ARCHITECTURE.md": (
        "## 2. Three top-level resource categories",
        "### 2.1 Plugins",
        "### 2.2 Knowledge Bases",
        "### 2.3 Other Digital Resources",
        "## 3. Shared product core",
        "## 7. Security, privacy and trust",
    ),
    "docs/MASTER_IMPLEMENTATION_PLAN.md": (
        "## 4. Work register",
        "### B. Plugins",
        "### C. Knowledge Bases",
        "### D. Other Digital Resources",
        "### E. Shared discovery and platform services",
        "### H. Runtime adapters and quality",
    ),
}
LINK_RE = re.compile(r"!?(?:\[[^\]]*\])\(([^)]+)\)")

def validate_required_docs(root: Path) -> list[str]:
    errors: list[str] = []
    for relative in REQUIRED_DOCS:
        if not (root / relative).is_file():
            errors.append(f"Missing required document: {relative}")
    for relative, terms in REQUIRED_TERMS.items():
        path = root / relative
        if not path.is_file():
            continue
        content = path.read_text(encoding="utf-8")
        for term in terms:
            if term not in content:
                errors.append(f"{relative}: missing required section: {term}")
    return errors

def validate_local_links(root: Path) -> list[str]:
    errors: list[str] = []
    for relative in CORE_LINK_DOCS:
        source = root / relative
        if not source.is_file():
            continue
        content = source.read_text(encoding="utf-8")
        for raw_target in LINK_RE.findall(content):
            target = raw_target.strip().split(maxsplit=1)[0].strip("<>")
            if not target or target.startswith(("#", "http://", "https://", "mailto:", "data:")):
                continue
            if "{" in target or "}" in target:
                continue
            target_path = unquote(target.split("#", 1)[0].split("?", 1)[0])
            if not target_path:
                continue
            resolved = (source.parent / target_path).resolve()
            try:
                resolved.relative_to(root.resolve())
            except ValueError:
                errors.append(f"{relative}: link escapes repository: {raw_target}")
                continue
            if not resolved.exists():
                errors.append(f"{relative}: broken local link: {raw_target}")
    return errors

def main() -> int:
    root = Path(__file__).resolve().parents[1]
    errors = validate_required_docs(root) + validate_local_links(root)
    if errors:
        print("V500 project documentation validation failed:")
        for error in errors:
            print(f"- {error}")
        return 1
    print(f"V500 project documentation validation passed ({len(REQUIRED_DOCS)} required documents).")
    return 0

if __name__ == "__main__":
    sys.exit(main())
