# Harbor

Tide tables for small boats, from the terminal.

    python3 -m harbor.cli day boston --date 2026-07-04 --unit ft
    python3 -m harbor.cli spots

Tests: `python3 -m unittest`

- `tides.py` works in UTC and metres. `clock.py` knows the time on the harbor wall. `report.py` is the only place that writes words for a person.
- No packages from outside: it has to run on the old laptop on the boat.
