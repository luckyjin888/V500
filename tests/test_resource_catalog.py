from __future__ import annotations

import importlib.util
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MODULE_PATH = ROOT / "tools" / "validate_resource_catalog.py"
SPEC = importlib.util.spec_from_file_location("validate_resource_catalog", MODULE_PATH)
assert SPEC and SPEC.loader
validator = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(validator)


class ResourceCatalogTests(unittest.TestCase):
    def setUp(self):
        import json
        self.catalog = json.loads((ROOT / "shared" / "resource-catalog.json").read_text(encoding="utf-8"))

    def test_shared_catalog_is_valid(self):
        self.assertEqual(validator.validate(self.catalog), [])

    def test_all_seven_non_plugin_resource_domains_are_present(self):
        types = {item["type"] for item in self.catalog["resources"]}
        self.assertEqual(types, validator.RESOURCE_TYPES)

    def test_http_and_malformed_urls_are_rejected(self):
        for value in ("http://example.com", "javascript:alert(1)", "https:///missing-host"):
            with self.subTest(value=value):
                self.assertFalse(validator.is_https(value))

    def test_duplicate_ids_are_rejected(self):
        candidate = dict(self.catalog)
        candidate["resources"] = [dict(self.catalog["resources"][0]), dict(self.catalog["resources"][0])]
        self.assertTrue(any("duplicate resource id" in error for error in validator.validate(candidate)))

    def test_editorial_order_is_not_misrepresented_as_a_quality_score(self):
        self.assertEqual(self.catalog["ranking_policy"], "seed_editorial_order_not_a_quality_score")
        self.assertIn("不是质量评分", self.catalog["disclaimer"])


if __name__ == "__main__":
    unittest.main()
