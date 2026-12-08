"""Tests for the V500 project architecture documentation contract."""
from pathlib import Path
import unittest

from tools.validate_project_docs import validate_local_links, validate_required_docs

ROOT = Path(__file__).resolve().parents[1]


class ProjectDocumentationTests(unittest.TestCase):
    def test_required_architecture_documents_exist_and_are_complete(self):
        self.assertEqual(validate_required_docs(ROOT), [])

    def test_core_architecture_document_links_resolve_inside_repository(self):
        self.assertEqual(validate_local_links(ROOT), [])


if __name__ == "__main__":
    unittest.main()
