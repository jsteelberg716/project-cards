import unittest
from datetime import datetime, timedelta, timezone

from harbor.spots import SPOTS, find
from harbor.tides import height_at, turns

START = datetime(2026, 7, 4, tzinfo=timezone.utc)


class Tides(unittest.TestCase):
    def test_find(self):
        self.assertEqual(find("St Johns").id, "stjohns")
        self.assertEqual(find("BOSTON").id, "boston")
        with self.assertRaises(KeyError):
            find("Atlantis")

    def test_high_and_low_take_turns(self):
        for s in SPOTS:
            kinds = [t.kind for t in turns(s, START, START + timedelta(days=3))]
            self.assertTrue(all(a != b for a, b in zip(kinds, kinds[1:])), s.name)
            self.assertIn(len(kinds), (11, 12, 13))

    def test_a_high_is_a_peak(self):
        s = find("falmouth")
        for t in turns(s, START, START + timedelta(days=1)):
            sign = 1 if t.kind == "high" else -1
            for m in (-15, 15):
                self.assertGreater(sign * t.height, sign * height_at(s, t.at + timedelta(minutes=m)))
