"""The height of the water, as a sum of waves, and when it turns."""

import math
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

from .spots import Spot

EPOCH = datetime(2026, 1, 1, tzinfo=timezone.utc)
STEP = timedelta(minutes=10)


@dataclass(frozen=True)
class Turn:
    """A high or a low tide. at: in UTC."""

    kind: str
    at: datetime
    height: float


def height_at(spot: Spot, at: datetime) -> float:
    h = (at - EPOCH).total_seconds() / 3600
    return spot.mean + sum(a * math.cos(2 * math.pi * (h - p) / t) for a, t, p in spot.waves)


def _peak(spot: Spot, a: datetime, b: datetime, sign: int) -> datetime:
    """Narrows down the turn between two moments, to the second."""
    while (b - a) > timedelta(seconds=1):
        third = (b - a) / 3
        if sign * height_at(spot, a + third) < sign * height_at(spot, b - third):
            a += third
        else:
            b -= third
    return a.replace(microsecond=0)


def turns(spot: Spot, start: datetime, end: datetime) -> list[Turn]:
    """Every high and low tide from start up to, but not including, end."""
    out = []
    t = start - STEP
    while t < end + STEP:
        before, here, after = (height_at(spot, t + STEP * i) for i in (-1, 0, 1))
        if (here > before and here >= after) or (here < before and here <= after):
            sign = 1 if here > before else -1
            at = _peak(spot, t - STEP, t + STEP, sign)
            if start <= at < end:
                out.append(Turn("high" if sign > 0 else "low", at, height_at(spot, at)))
        t += STEP
    return out
