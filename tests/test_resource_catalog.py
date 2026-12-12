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

    def test_all_eight_non_plugin_resource_domains_are_present(self):
        types = {item["type"] for item in self.catalog["resources"]}
        self.assertEqual(types, validator.RESOURCE_TYPES)


    def test_obsidian_knowledge_bases_have_dedicated_subcategories_and_github_evidence(self):
        records = [item for item in self.catalog["resources"] if item["type"] == "obsidian-knowledge-base"]
        self.assertGreaterEqual(len(records), 7)
        self.assertTrue(all(item.get("subcategories") for item in records))
        self.assertTrue(all(item.get("github_snapshot") for item in records))

    def test_github_snapshot_metrics_are_non_negative_and_timestamped(self):
        snapshots = [item["github_snapshot"] for item in self.catalog["resources"] if item.get("github_snapshot")]
        self.assertGreaterEqual(len(snapshots), 14)
        for snapshot in snapshots:
            self.assertGreaterEqual(snapshot["stars"], 0)
            self.assertGreaterEqual(snapshot["release_downloads"], 0)
            self.assertEqual(snapshot["collected_at"], "2026-12-08")

    def test_unverified_seed_watchers_are_null_not_copied_from_stars(self):
        for item in self.catalog["resources"]:
            snapshot = item.get("github_snapshot")
            if snapshot:
                self.assertIsNone(snapshot["watchers"])

    def test_malformed_pushed_at_timestamp_is_rejected(self):
        candidate = dict(self.catalog)
        candidate["resources"] = [dict(item) for item in self.catalog["resources"]]
        target = next(item for item in candidate["resources"] if item.get("github_snapshot"))
        target["github_snapshot"] = dict(target["github_snapshot"])
        target["github_snapshot"]["pushed_at"] = "not-a-date"
        self.assertTrue(any("pushed_at must be an ISO" in error for error in validator.validate(candidate)))

    def test_null_pushed_at_and_watchers_are_allowed_when_unverified(self):
        candidate = dict(self.catalog)
        candidate["resources"] = [dict(item) for item in self.catalog["resources"]]
        target = next(item for item in candidate["resources"] if item.get("github_snapshot"))
        target["github_snapshot"] = dict(target["github_snapshot"])
        target["github_snapshot"]["pushed_at"] = None
        target["github_snapshot"]["watchers"] = None
        self.assertEqual(validator.validate(candidate), [])

    def test_quantitative_trading_resources_are_excluded_from_v500(self):
        by_id = {item["id"]: item for item in self.catalog["resources"]}
        excluded_ids = ("oss-lean", "quant-backtesting-py", "quant-vectorbt", "quant-quantlib", "quant-freqtrade", "quant-ccxt")
        for resource_id in excluded_ids:
            self.assertNotIn(resource_id, by_id)
        serialized = str(self.catalog).lower()
        self.assertNotIn("金融量化", serialized)
        self.assertNotIn("量化回测", serialized)
        self.assertNotIn("algorithmic trading", serialized)

    def test_http_and_malformed_urls_are_rejected(self):
        for value in ("http://example.com", "javascript:alert(1)", "https:///missing-host", "https://example.com:abc", "https://example.com:65536"):
            with self.subTest(value=value):
                self.assertFalse(validator.is_https(value))

    def test_invalid_license_evidence_urls_are_rejected(self):
        candidate = dict(self.catalog)
        candidate["resources"] = [dict(self.catalog["resources"][0])]
        candidate["resources"][0]["license_url"] = "javascript:alert(1)"
        self.assertTrue(any("license_url must be an absolute HTTPS URL" in error for error in validator.validate(candidate)))

    def test_duplicate_ids_are_rejected(self):
        candidate = dict(self.catalog)
        candidate["resources"] = [dict(self.catalog["resources"][0]), dict(self.catalog["resources"][0])]
        self.assertTrue(any("duplicate resource id" in error for error in validator.validate(candidate)))

    def test_source_available_n8n_is_not_classified_as_osi_open_source(self):
        n8n = next(item for item in self.catalog["resources"] if item["id"] == "workflow-n8n")
        self.assertEqual(n8n["type"], "workflow-agent")
        self.assertIn("Sustainable Use License", n8n["license"])

    def test_unverified_resources_do_not_claim_a_verification_date(self):
        for item in self.catalog["resources"]:
            self.assertIsNone(item["last_verified"])
            self.assertTrue(item["catalogued_at"])

    def test_editorial_order_is_not_misrepresented_as_a_quality_score(self):
        self.assertEqual(self.catalog["ranking_policy"], "seed_editorial_order_not_a_quality_score")
        self.assertIn("质量评分", self.catalog["disclaimer"])


if __name__ == "__main__":
    unittest.main()
