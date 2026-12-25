"""What a person reads."""

from datetime import date

from .clock import day, local
from .spots import Spot
from .tides import turns
from .units import height


def line(spot: Spot, turn, unit: str) -> str:
    return f"{local(spot, turn.at):%H:%M}  {turn.kind:<4}  {height(turn.height, unit)}"


def day_report(spot: Spot, on: date, unit: str = "m") -> str:
    """The tides of one day, in the time of the harbor."""
    start, end = day(spot, on)
    out = [f"{spot.name}, {on:%a %d %b %Y}"]
    out += [line(spot, t, unit) for t in turns(spot, start, end)]
    return "\n".join(out)
