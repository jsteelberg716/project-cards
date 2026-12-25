"""python3 -m harbor.cli day boston --date 2026-07-04 --unit ft"""

import argparse
import sys
from datetime import date

from .report import day_report
from .spots import SPOTS, find


def main(argv=None) -> int:
    p = argparse.ArgumentParser(prog="harbor")
    sub = p.add_subparsers(dest="do", required=True)
    d = sub.add_parser("day", help="the tides of one day")
    d.add_argument("spot")
    d.add_argument("--date", type=date.fromisoformat, default=None)
    d.add_argument("--unit", choices=["m", "ft"], default="m")
    sub.add_parser("spots", help="every harbor there is")
    a = p.parse_args(argv)
    if a.do == "spots":
        for s in SPOTS:
            print(f"{s.id:<10} {s.name}")
        return 0
    try:
        spot = find(a.spot)
    except KeyError:
        print(f"No harbor called {a.spot}.", file=sys.stderr)
        return 1
    print(day_report(spot, a.date or date.today(), a.unit))
    return 0


if __name__ == "__main__":
    sys.exit(main())
