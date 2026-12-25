"""Heights are kept in metres. Only what a person reads is turned into feet."""

FEET = 3.280839895


def to_feet(metres: float) -> float:
    return metres * FEET


def height(metres: float, unit: str = "m") -> str:
    """A height as a person reads it: 1.42 m, or 4.7 ft."""
    if unit == "ft":
        return f"{to_feet(metres):.1f} ft"
    if unit == "m":
        return f"{metres:.2f} m"
    raise ValueError(f"unknown unit: {unit}")
