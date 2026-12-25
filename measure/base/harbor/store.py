"""The harbors a person keeps, in a small file. Version 1: {"version": 1, "kept": ["boston", …]}"""

import json
from pathlib import Path


class Store:
    def __init__(self, path):
        self.path = Path(path)
        self.kept: list[str] = []
        if self.path.exists():
            data = json.loads(self.path.read_text())
            if data.get("version") != 1:
                raise ValueError("this file was written by a newer version")
            self.kept = list(data["kept"])

    def save(self) -> None:
        self.path.write_text(json.dumps({"version": 1, "kept": self.kept}))

    def add(self, spot_id: str) -> None:
        if spot_id not in self.kept:
            self.kept.append(spot_id)
            self.save()

    def remove(self, spot_id: str) -> None:
        if spot_id in self.kept:
            self.kept.remove(spot_id)
            self.save()
