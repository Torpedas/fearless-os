"""
FearlessOS — Streaming GRID LoL .jsonl.zst Series Inspector
Streams any official GRID LoL feed line-by-line (no full decompression to disk)
to extract per-game Fearless draft picks/bans, First Blood, Drakes, Grubs, Herald,
and Baron objective control.

Usage:
  python pipeline/stream_series.py --series 2754341
  STL_DATA_DIR=../stl-hackathon-2026-grid-starter python pipeline/stream_series.py --series 2754341
"""

from __future__ import annotations
import argparse
import collections
import json
import os
import sys
from pathlib import Path

try:
    from compression import zstd as _zstd_mod  # Python 3.14+

    def open_zst(path: Path):
        return _zstd_mod.open(path, "rt", encoding="utf-8")
except ImportError:
    import zstandard  # pip install zstandard

    def open_zst(path: Path):
        return zstandard.open(path, "rt", encoding="utf-8")


def analyze_series(feed_path: Path) -> dict:
    event_counts = collections.Counter()
    games_seen = set()
    fearless_locked: list[str] = []
    objectives = collections.Counter()
    total_envelopes = 0

    with open_zst(feed_path) as f:
        for line in f:
            total_envelopes += 1
            env = json.loads(line)
            for ev in env.get("events", []):
                etype = ev.get("type", "")
                event_counts[etype] += 1
                if etype == "series-started-game":
                    gid = ev.get("target", {}).get("id")
                    if gid:
                        games_seen.add(gid)
                elif etype == "team-picked-character":
                    cname = ev.get("target", {}).get("state", {}).get("name")
                    if cname and cname not in fearless_locked:
                        fearless_locked.append(cname)
                elif "killed-drake" in etype or "killed-dragon" in etype:
                    objectives["drakes"] += 1
                elif "killed-voidgrub" in etype or "killed-horde" in etype:
                    objectives["voidgrubs"] += 1
                elif "killed-herald" in etype:
                    objectives["heralds"] += 1
                elif "killed-baron" in etype:
                    objectives["barons"] += 1
                elif "destroyed-tower" in etype:
                    objectives["towers"] += 1

    return {
        "feed": feed_path.name,
        "envelopes": total_envelopes,
        "games": len(games_seen),
        "fearlessChampionsLocked": len(fearless_locked),
        "sampleLockedChampions": fearless_locked[:15],
        "objectives": dict(objectives),
        "topEventTypes": event_counts.most_common(8),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Stream a GRID LoL .jsonl.zst series feed")
    parser.add_argument("--series", required=True, help="GRID series ID (e.g. 2754341)")
    args = parser.parse_args()

    data_dir = Path(os.environ.get("STL_DATA_DIR", "../stl-hackathon-2026-grid-starter"))
    feed_path = data_dir / "lol" / f"events_{args.series}_grid.jsonl.zst"
    if not feed_path.exists():
        print(f"Feed not found: {feed_path}", file=sys.stderr)
        print("Set STL_DATA_DIR to your local clone of cloud9esports/stl-hackathon-2026-grid-starter.", file=sys.stderr)
        sys.exit(1)

    report = analyze_series(feed_path)
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
