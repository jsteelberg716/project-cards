"""Between UTC and the clock on the harbor wall."""

from datetime import date, datetime, timedelta, timezone

from .spots import Spot


def _offset(spot: Spot) -> timedelta:
    hours = int(spot.offset)
    minutes = abs(round((spot.offset - hours) * 60))
    return timedelta(hours=hours, minutes=minutes)


def local(spot: Spot, at: datetime) -> datetime:
    """What the clock there shows, without a time zone."""
    return (at + _offset(spot)).replace(tzinfo=None)


def day(spot: Spot, on: date) -> tuple[datetime, datetime]:
    """The start and the end of a day there, in UTC."""
    start = datetime(on.year, on.month, on.day, tzinfo=timezone.utc) - _offset(spot)
    return start, start + timedelta(days=1)
