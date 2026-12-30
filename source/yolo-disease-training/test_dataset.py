import csv
import tempfile
import unittest
from pathlib import Path

from analyze_dataset import inspect_pairs
from split_dataset import split_dataset


class DatasetTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.labels = self.root / "labels"
        self.labels.mkdir()
        (self.root / "images").mkdir()
        for i in range(10):
            (self.root / "images" / f"{i}.JPG").touch()
            (self.labels / f"{i}.txt").write_text("1 0.5 0.5 0.2 0.2\n" if i else "")

    def test_counts_include_background(self):
        pairs, counts = inspect_pairs(self.root)
        self.assertEqual((len(pairs), counts[1]), (10, 9))

    def test_missing_and_orphan(self):
        (self.labels / "3.txt").rename(self.labels / "11.txt")
        with self.assertRaises(ValueError) as caught:
            split_dataset(self.root, self.root / "bad")
        self.assertIn("Missing label", str(caught.exception))
        self.assertIn("Orphan", str(caught.exception))
        self.assertFalse((self.root / "bad").exists())

    def test_invalid_rows(self):
        for row in ["3 0 0 1 1", "1 NaN 0 1 1", "1 0 0 0 1", "0 0 0", "1 0 0 1 2"]:
            with self.subTest(row=row), self.assertRaises(ValueError):
                (self.labels / "0.txt").write_text(row)
                inspect_pairs(self.root)

    def test_duplicate(self):
        (self.root / "images" / "1.png").touch()
        with self.assertRaisesRegex(ValueError, "Duplicate"):
            inspect_pairs(self.root)

    def test_manifest(self):
        first = split_dataset(self.root, self.root / "a")
        second = split_dataset(self.root, self.root / "b")
        self.assertEqual(first.read_bytes(), second.read_bytes())
        with first.open() as stream:
            rows = list(csv.DictReader(stream))
        self.assertEqual(len({r["image"] for r in rows}), 10)
        self.assertEqual([r["split"] for r in rows], ["train"] * 7 + ["val"] * 2 + ["test"])
        for row in rows:
            dest = first.parent / row["split"]
            self.assertTrue((dest / "images" / row["image"]).is_file())
            self.assertTrue((dest / "labels" / row["label"]).is_file())
        with self.assertRaises(FileExistsError):
            split_dataset(self.root, first.parent)
