#!/usr/bin/env python3
"""Validate V500's shared cross-category resource catalogue using stdlib only."""
from __future__ import annotations

import json
import re
import sys
from datetime import date
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
CATALOG_PATH = ROOT / "shared" / "resource-catalog.json"
RESOURCE_TYPES = {
    "knowledge-base",
    "obsidian-knowledge-base",
    "obsidian-knowledge-base",
    "open-source-project",
    "ai-model-service",
    "software-tool",
    "workflow-agent",
    "dataset",
    "template-resource",
}
RESOURCE_ID = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
OPTIONAL_FIELDS = {"subcategories"}
EXPECTED_FIELDS = {
    "id", "name", "type", "summary", "official_url", "source_url",
    "industries", "tasks", "editorial_rank", "rank_reason", "license",
    "pricing", "maintenance_status", "catalogued_at", "last_verified", "license_url", "evidence_status",
}


def is_https(value: object) -> bool:
    if not isinstance(value, str):
        return False
    try:
        parsed = urlsplit(value)
        port = parsed.port
        return (
            parsed.scheme == "https"
            and bool(parsed.hostname)
            and not parsed.username
            and not parsed.password
            and (port is None or 1 <= port <= 65535)
        )
    except ValueError:
        return False


def validate(data: object) -> list[str]:
    errors: list[str] = []
    if not isinstance(data, dict):
        return ["catalogue root must be an object"]
    required_root = {"catalog_version", "generated_at", "ranking_policy", "disclaimer", "resources"}
    if set(data) != required_root:
        errors.append("catalogue root fields do not match the schema")
    if not isinstance(data.get("catalog_version"), int) or data.get("catalog_version", 0) < 1:
        errors.append("catalog_version must be a positive integer")
    generated = data.get("generated_at")
    try:
        if not isinstance(generated, str) or date.fromisoformat(generated).isoformat() != generated:
            raise ValueError
    except ValueError:
        errors.append("generated_at must be a valid YYYY-MM-DD date")
    if data.get("ranking_policy") != "seed_editorial_order_not_a_quality_score":
        errors.append("ranking_policy must explicitly identify the seed editorial order")
    if not isinstance(data.get("disclaimer"), str) or not data["disclaimer"].strip():
        errors.append("disclaimer must be non-empty")
    resources = data.get("resources")
    if not isinstance(resources, list):
        errors.append("resources must be an array")
        return errors
    seen: set[str] = set()
    for index, item in enumerate(resources):
        prefix = f"resources[{index}]"
        if not isinstance(item, dict):
            errors.append(f"{prefix} must be an object")
            continue
        if not EXPECTED_FIELDS.issubset(item) or set(item) - EXPECTED_FIELDS - OPTIONAL_FIELDS:
            errors.append(f"{prefix} fields do not match the resource schema")
        subcategories = item.get("subcategories")
        if subcategories is not None and (not isinstance(subcategories, list) or not subcategories or any(not isinstance(value, str) or not value.strip() for value in subcategories)):
            errors.append(f"{prefix}.subcategories must be a non-empty array of strings when present")
        rid = item.get("id")
        if not isinstance(rid, str) or not RESOURCE_ID.fullmatch(rid):
            errors.append(f"{prefix}.id is invalid")
        elif rid in seen:
            errors.append(f"duplicate resource id: {rid}")
        else:
            seen.add(rid)
        for field in ("name", "summary", "rank_reason", "license", "pricing", "maintenance_status", "evidence_status"):
            if not isinstance(item.get(field), str) or not item[field].strip():
                errors.append(f"{prefix}.{field} must be non-empty")
        if item.get("type") not in RESOURCE_TYPES:
            errors.append(f"{prefix}.type is invalid")
        for field in ("official_url", "source_url"):
            if not is_https(item.get(field)):
                errors.append(f"{prefix}.{field} must be an absolute HTTPS URL")
        if item.get("license_url") is not None and not is_https(item.get("license_url")):
            errors.append(f"{prefix}.license_url must be an absolute HTTPS URL or null")
        for field in ("industries", "tasks"):
            values = item.get(field)
            if not isinstance(values, list) or not values or any(not isinstance(v, str) or not v.strip() for v in values):
                errors.append(f"{prefix}.{field} must be a non-empty array of strings")
        rank = item.get("editorial_rank")
        if not isinstance(rank, int) or isinstance(rank, bool) or rank < 1:
            errors.append(f"{prefix}.editorial_rank must be a positive integer")
        catalogued = item.get("catalogued_at")
        try:
            if not isinstance(catalogued, str) or date.fromisoformat(catalogued).isoformat() != catalogued:
                raise ValueError
        except ValueError:
            errors.append(f"{prefix}.catalogued_at must be a valid YYYY-MM-DD date")
        verified = item.get("last_verified")
        if verified is not None:
            try:
                if not isinstance(verified, str) or date.fromisoformat(verified).isoformat() != verified:
                    raise ValueError
            except ValueError:
                errors.append(f"{prefix}.last_verified must be a valid YYYY-MM-DD date or null")
    return errors


def main() -> int:
    try:
        data = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        print(f"ERROR: cannot read resource catalogue: {exc}", file=sys.stderr)
        return 1
    errors = validate(data)
    if errors:
        for error in errors:
            print(f"ERROR: {error}", file=sys.stderr)
        return 1
    print(f"V500 resource catalogue valid: {len(data['resources'])} resources across {len({item['type'] for item in data['resources']})} resource domains")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
