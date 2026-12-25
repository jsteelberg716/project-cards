import unittest

from harbor.units import height


class Units(unittest.TestCase):
    def test_metres(self):
        self.assertEqual(height(1.424), "1.42 m")

    def test_feet(self):
        self.assertEqual(height(1.424, "ft"), "4.7 ft")

    def test_unknown(self):
        with self.assertRaises(ValueError):
            height(1, "yd")
