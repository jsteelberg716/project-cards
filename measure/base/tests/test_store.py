import tempfile
import unittest
from pathlib import Path

from harbor.store import Store


class Kept(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        self.path = Path(self.dir.name) / "kept.json"

    def tearDown(self):
        self.dir.cleanup()

    def test_add_twice(self):
        s = Store(self.path)
        s.add("boston")
        s.add("boston")
        self.assertEqual(Store(self.path).kept, ["boston"])

    def test_remove(self):
        s = Store(self.path)
        s.add("boston")
        s.remove("boston")
        s.remove("boston")
        self.assertEqual(Store(self.path).kept, [])
