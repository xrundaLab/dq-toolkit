"""Offline regression for connection-check metadata filtering and scope preflight."""
import json
import runpy
import unittest
from pathlib import Path

status = runpy.run_path(str(Path(__file__).resolve().parents[2] / "skills/galaxy-mall/scripts/mall.py"))["connection_status"]


class ConnectionTest(unittest.TestCase):
    def test_scope_and_redaction(self):
        state = {"grant": {"version": 1, "harness": "Codex", "scopes": [
            {"module": "projects", "actions": ["read", "edit", "create"], "range": "selected", "ids": [7]},
            {"module": "media", "actions": ["read", "upload"], "range": "own"}]},
            "expires": 123, "private": "SECRET_MARKER"}
        result = status(state, ["projects.create", "projects.edit", "media.upload", "cinema.publish"])
        self.assertEqual(result["missing"], ["projects.create", "cinema.publish"])
        self.assertEqual(result["restricted"], ["projects.edit"])
        self.assertNotIn("SECRET_MARKER", json.dumps(result))
        self.assertNotIn("ids", result["scopes"])
        self.assertEqual(result["expires"], 123)

    def test_requested_object_does_not_match(self):
        state = {"grant": {"version": 1, "scopes": [
            {"module": "projects", "actions": ["edit"], "range": "selected", "ids": [7]}
        ]}}
        self.assertEqual(status(state, ["projects.edit"], {"projects": "8"})["missing"], ["projects.edit"])
        self.assertEqual(status(state, ["projects.edit"], {"projects": "7"})["missing"], [])

    def test_legacy_and_missing_grant(self):
        result = status({"grant": {"op": "read", "exact": {"value": "SECRET_MARKER"}}}, ["projects.read"])
        self.assertTrue(result["legacy"])
        self.assertEqual(result["missing"], ["projects.read"])
        self.assertNotIn("SECRET_MARKER", json.dumps(result))
        with self.assertRaises(ValueError):
            status({}, [])


if __name__ == "__main__":
    unittest.main()
