import unittest
from datetime import date

from harbor.report import day_report
from harbor.spots import find


class Report(unittest.TestCase):
    def test_falmouth(self):
        l = day_report(find("falmouth"), date(2026, 7, 4)).split("\n")
        self.assertEqual(l[0], "Falmouth, Sat 04 Jul 2026")
        self.assertIn(len(l), (4, 5))

    def test_mumbai_has_its_own_clock(self):
        l = day_report(find("mumbai"), date(2026, 7, 4)).split("\n")
        self.assertTrue(all(x[2] == ":" for x in l[1:]))
