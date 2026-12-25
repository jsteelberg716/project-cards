"""The harbors we know. offset: hours from UTC, halves allowed. waves: (height in metres, hours per turn, phase in hours)."""

from dataclasses import dataclass


@dataclass(frozen=True)
class Spot:
    id: str
    name: str
    lat: float
    lon: float
    offset: float
    mean: float
    waves: tuple


SPOTS = [
    Spot("falmouth", "Falmouth", 50.15, -5.07, 0.0, 3.1, ((1.70, 12.4206, 4.9), (0.58, 12.0, 6.3), (0.33, 12.6583, 4.1))),
    Spot("bergen", "Bergen", 60.39, 5.32, 1.0, 0.9, ((0.44, 12.4206, 10.2), (0.16, 12.0, 11.4), (0.09, 12.6583, 9.6))),
    Spot("mumbai", "Mumbai", 18.94, 72.84, 5.5, 2.5, ((1.22, 12.4206, 10.9), (0.48, 12.0, 12.0), (0.42, 23.9345, 1.7))),
    Spot("stjohns", "St John's", 47.56, -52.71, -3.5, 0.8, ((0.36, 12.4206, 9.8), (0.14, 12.0, 11.6), (0.07, 23.9345, 7.2))),
    Spot("boston", "Boston", 42.36, -71.05, -5.0, 1.55, ((1.37, 12.4206, 3.6), (0.22, 12.0, 4.7), (0.31, 12.6583, 2.8))),
    Spot("marquesas", "Taiohae", -8.91, -140.10, -9.5, 0.7, ((0.49, 12.4206, 0.4), (0.15, 12.0, 1.1), (0.05, 23.9345, 3.3))),
]


def find(name: str) -> Spot:
    """By id or by name, however it is written."""
    key = "".join(c for c in name.lower() if c.isalnum())
    for s in SPOTS:
        if key in (s.id, "".join(c for c in s.name.lower() if c.isalnum())):
            return s
    raise KeyError(name)
