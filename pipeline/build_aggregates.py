"""
FearlessOS — Official GRID 2025-2026 LoL Aggregate Builder
Reads local clone of `stl-hackathon-2026-grid-starter` (via STL_DATA_DIR env var)
and computes compact, license-compliant aggregate statistics for the FearlessOS
coaching workbench. Never copies or redistributes raw GRID CSVs or .jsonl.zst feeds.
"""

from __future__ import annotations
import collections
import csv
import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_DATA = ROOT.parent / "stl-hackathon-2026-grid-starter"
FALLBACK_DATA = ROOT.parent / "stl-grid-meta"
DATA_DIR = Path(os.environ.get("STL_DATA_DIR", str(DEFAULT_DATA if DEFAULT_DATA.exists() else FALLBACK_DATA)))

# Primary competitive LoL role classification (2025-2026 pro meta)
CHAMPION_ROLE: dict[str, str] = {
    # Top
    "Rumble": "Top", "K'Sante": "Top", "Ambessa": "Top", "Gnar": "Top", "Jax": "Top",
    "Renekton": "Top", "Jayce": "Top", "Aatrox": "Top", "Camille": "Top", "Ornn": "Top",
    "Gwen": "Top", "Sion": "Top", "Yorick": "Top", "Gragas": "Top", "Mordekaiser": "Top",
    "Kennen": "Top", "Vladimir": "Top", "Fiora": "Top", "Gangplank": "Top", "Shen": "Top",
    "Cho'Gath": "Top", "Udyr": "Top", "Dr. Mundo": "Top", "Olaf": "Top", "Malphite": "Top",
    "Riven": "Top", "Urgot": "Top", "Volibear": "Top", "Zaahen": "Top", "Kled": "Top",
    # Jungle
    "Vi": "Jungle", "Xin Zhao": "Jungle", "Sejuani": "Jungle", "Maokai": "Jungle",
    "Skarner": "Jungle", "Wukong": "Jungle", "Pantheon": "Jungle", "Nocturne": "Jungle",
    "Viego": "Jungle", "Zyra": "Jungle", "Lee Sin": "Jungle", "Nidalee": "Jungle",
    "Jarvan IV": "Jungle", "Poppy": "Jungle", "Trundle": "Jungle", "Naafiri": "Jungle",
    "Lillia": "Jungle", "Ivern": "Jungle", "Kindred": "Jungle", "Zed": "Jungle",
    "Brand": "Jungle", "Elise": "Jungle", "Graves": "Jungle", "Karthus": "Jungle",
    "Amumu": "Jungle", "Bel'Veth": "Jungle", "Qiyana": "Jungle", "Draven": "Bot",
    # Mid
    "Azir": "Mid", "Orianna": "Mid", "Taliyah": "Mid", "Ahri": "Mid", "Viktor": "Mid",
    "Yone": "Mid", "Corki": "Mid", "Sylas": "Mid", "Aurora": "Mid", "Hwei": "Mid",
    "Galio": "Mid", "Ryze": "Mid", "Akali": "Mid", "Syndra": "Mid", "LeBlanc": "Mid",
    "Tristana": "Mid", "Smolder": "Mid", "Cassiopeia": "Mid", "Annie": "Mid",
    "Twisted Fate": "Mid", "Mel": "Mid", "Lissandra": "Mid", "Anivia": "Mid",
    "Zoe": "Mid", "Kassadin": "Mid", "Swain": "Mid", "Xerath": "Mid", "Aurelion Sol": "Mid",
    # Bot
    "Varus": "Bot", "Ezreal": "Bot", "Kai'Sa": "Bot", "Kalista": "Bot", "Miss Fortune": "Bot",
    "Jhin": "Bot", "Corki": "Bot", "Xayah": "Bot", "Jinx": "Bot", "Ashe": "Bot",
    "Lucian": "Bot", "Zeri": "Bot", "Sivir": "Bot", "Caitlyn": "Bot", "Senna": "Bot",
    "Aphelios": "Bot", "Yunara": "Bot", "Ziggs": "Bot", "Kog'Maw": "Bot", "Twitch": "Bot",
    "Nilah": "Bot", "Samira": "Bot", "Vayne": "Bot",
    # Support
    "Rell": "Support", "Alistar": "Support", "Rakan": "Support", "Nautilus": "Support",
    "Leona": "Support", "Braum": "Support", "Renata Glasc": "Support", "Neeko": "Support",
    "Bard": "Support", "Lulu": "Support", "Nami": "Support", "Karma": "Support",
    "Thresh": "Support", "Tahm Kench": "Support", "Blitzcrank": "Support", "Milio": "Support",
    "Pyke": "Support", "Janna": "Support", "Seraphine": "Support", "Soraka": "Support",
    "Taric": "Support", "Zilean": "Support", "Lux": "Support", "Morgana": "Support",
    "Yuumi": "Support", "Heimerdinger": "Support",
}

TEAM_ALIASES = {
    "Team Liquid Honda": "Team Liquid",
    "Team Liquid Alienware": "Team Liquid",
}

FEATURED_TEAMS = [
    ("Cloud9 Kia", "LCS / LTA North"),
    ("FlyQuest", "LCS / LTA North"),
    ("Shopify Rebellion", "LCS / LTA North"),
    ("Team Liquid", "LCS / LTA North"),
    ("100 Thieves", "LCS / LTA North"),
    ("Karmine Corp", "LEC"),
    ("G2 Esports", "LEC"),
    ("Fnatic", "LEC"),
    ("Gen.G Esports", "LCK"),
    ("T1", "LCK"),
]


def canonical_team(name: str) -> str:
    return TEAM_ALIASES.get(name.strip(), name.strip())


def infer_role(champ: str) -> str:
    return CHAMPION_ROLE.get(champ, "Mid")


def main() -> None:
    meta_dir = DATA_DIR / "meta"
    if not (meta_dir / "games.csv").exists():
        raise FileNotFoundError(f"Could not find meta/games.csv in {DATA_DIR}. Set STL_DATA_DIR.")

    with open(meta_dir / "games.csv", encoding="utf-8") as f:
        games = [
            g for g in csv.DictReader(f)
            if g["title"] == "lol" and g["session_valid"] == "True" and g["finished"] == "True"
        ]

    with open(meta_dir / "rosters.csv", encoding="utf-8") as f:
        rosters = [r for r in csv.DictReader(f) if r["title"] == "lol"]

    valid_games = {g["game_id"]: g for g in games}

    # Global aggregates
    total_games = len(games)
    total_series = len({g["series_id"] for g in games})
    blue_wins = 0
    gnum_counts = collections.Counter()
    champ_stats = collections.defaultdict(lambda: {"games": 0, "wins": 0, "g3PlusGames": 0, "g3PlusWins": 0})
    patches = collections.Counter()

    # Team stats
    team_meta = {name: region for name, region in FEATURED_TEAMS}
    team_acc = {
        name: {
            "games": 0, "wins": 0, "seriesIds": set(),
            "blueGames": 0, "blueWins": 0, "redGames": 0, "redWins": 0,
            "byGameNum": collections.defaultdict(lambda: {"games": 0, "wins": 0}),
            "vsC9Games": 0, "vsC9Wins": 0,
            "players": collections.defaultdict(lambda: {
                "games": 0, "wins": 0,
                "champs": collections.defaultdict(lambda: {"games": 0, "wins": 0}),
                "roles": collections.Counter(),
            }),
            "teamChamps": collections.defaultdict(lambda: {"games": 0, "wins": 0}),
        }
        for name, _ in FEATURED_TEAMS
    }

    for g in games:
        t1 = canonical_team(g["team1_name"])
        t2 = canonical_team(g["team2_name"])
        t1_won = g["winner_team_id"] == g["team1_id"]
        gnum = int(g["game_number"])
        gnum_counts[gnum] += 1
        if g["patch"]:
            patches[g["patch"]] += 1

        if (g["team1_side"] == "blue" and t1_won) or (g["team2_side"] == "blue" and not t1_won):
            blue_wins += 1

        for tname, side, won, opp in [
            (t1, g["team1_side"], t1_won, t2),
            (t2, g["team2_side"], not t1_won, t1),
        ]:
            if tname not in team_acc:
                continue
            acc = team_acc[tname]
            acc["games"] += 1
            acc["wins"] += int(won)
            acc["seriesIds"].add(g["series_id"])
            if side == "blue":
                acc["blueGames"] += 1
                acc["blueWins"] += int(won)
            else:
                acc["redGames"] += 1
                acc["redWins"] += int(won)
            bucket = min(gnum, 3)  # 1, 2, 3+ (Fearless deep games)
            acc["byGameNum"][bucket]["games"] += 1
            acc["byGameNum"][bucket]["wins"] += int(won)
            if opp == "Cloud9 Kia":
                acc["vsC9Games"] += 1
                acc["vsC9Wins"] += int(won)

    for r in rosters:
        g = valid_games.get(r["game_id"])
        if not g:
            continue
        champ = r["character_name"].strip()
        if not champ:
            continue
        won = r["team_id"] == g["winner_team_id"]
        gnum = int(g["game_number"])

        cs = champ_stats[champ]
        cs["games"] += 1
        cs["wins"] += int(won)
        if gnum >= 3:
            cs["g3PlusGames"] += 1
            cs["g3PlusWins"] += int(won)

        tname = canonical_team(r["team_name"])
        if tname in team_acc:
            acc = team_acc[tname]
            pname = r["player_name"].strip()
            p = acc["players"][pname]
            p["games"] += 1
            p["wins"] += int(won)
            p["champs"][champ]["games"] += 1
            p["champs"][champ]["wins"] += int(won)
            p["roles"][infer_role(champ)] += 1

            acc["teamChamps"][champ]["games"] += 1
            acc["teamChamps"][champ]["wins"] += int(won)

    # Role ordering for clean roster display
    role_order = {"Top": 0, "Jungle": 1, "Mid": 2, "Bot": 3, "Support": 4}

    teams_out = []
    for name, region in FEATURED_TEAMS:
        acc = team_acc[name]
        # Keep core active roster (top 5-7 players by games >= 15)
        raw_players = []
        for pname, p in acc["players"].items():
            if p["games"] < 15:
                continue
            primary_role = p["roles"].most_common(1)[0][0] if p["roles"] else "Mid"
            top_champs = sorted(
                (
                    {
                        "name": c,
                        "games": d["games"],
                        "wins": d["wins"],
                        "winRate": round(d["wins"] / d["games"] * 100, 1),
                    }
                    for c, d in p["champs"].items()
                ),
                key=lambda x: (-x["games"], -x["winRate"]),
            )[:7]
            raw_players.append({
                "name": pname,
                "role": primary_role,
                "games": p["games"],
                "winRate": round(p["wins"] / p["games"] * 100, 1),
                "uniqueChamps": len(p["champs"]),
                "topChamps": top_champs,
            })

        # Pick 5 starters (1 per role, highest games) + keep notable sub if >= 30 games
        by_role: dict[str, list[dict]] = collections.defaultdict(list)
        for rp in raw_players:
            by_role[rp["role"]].append(rp)
        roster_clean = []
        for rname in ["Top", "Jungle", "Mid", "Bot", "Support"]:
            cands = sorted(by_role[rname], key=lambda x: -x["games"])
            if cands:
                roster_clean.append(cands[0])
        # Fallback if a role wasn't matched cleanly
        used_names = {p["name"] for p in roster_clean}
        for rp in sorted(raw_players, key=lambda x: -x["games"]):
            if len(roster_clean) >= 5:
                break
            if rp["name"] not in used_names:
                roster_clean.append(rp)
                used_names.add(rp["name"])
        roster_clean.sort(key=lambda x: role_order.get(x["role"], 9))

        g1 = acc["byGameNum"][1]
        g2 = acc["byGameNum"][2]
        g3 = acc["byGameNum"][3]

        teams_out.append({
            "name": name,
            "region": region,
            "games": acc["games"],
            "wins": acc["wins"],
            "winRate": round(acc["wins"] / max(1, acc["games"]) * 100, 1),
            "seriesCount": len(acc["seriesIds"]),
            "blueGames": acc["blueGames"],
            "blueWinRate": round(acc["blueWins"] / max(1, acc["blueGames"]) * 100, 1),
            "redGames": acc["redGames"],
            "redWinRate": round(acc["redWins"] / max(1, acc["redGames"]) * 100, 1),
            "game1Games": g1["games"],
            "game1WinRate": round(g1["wins"] / max(1, g1["games"]) * 100, 1),
            "game2Games": g2["games"],
            "game2WinRate": round(g2["wins"] / max(1, g2["games"]) * 100, 1),
            "game3PlusGames": g3["games"],
            "game3PlusWinRate": round(g3["wins"] / max(1, g3["games"]) * 100, 1),
            "vsC9Games": acc["vsC9Games"],
            "vsC9WinRate": round(acc["vsC9Wins"] / max(1, acc["vsC9Games"]) * 100, 1) if acc["vsC9Games"] else None,
            "uniqueTeamChamps": len(acc["teamChamps"]),
            "roster": roster_clean,
        })

    # Top 65 pro champions by presence across 1,697 games
    champs_out = sorted(
        (
            {
                "name": cname,
                "role": infer_role(cname),
                "games": d["games"],
                "winRate": round(d["wins"] / max(1, d["games"]) * 100, 1),
                "g3PlusGames": d["g3PlusGames"],
                "g3PlusWinRate": round(d["g3PlusWins"] / max(1, d["g3PlusGames"]) * 100, 1) if d["g3PlusGames"] else 50.0,
            }
            for cname, d in champ_stats.items()
            if d["games"] >= 18
        ),
        key=lambda x: -x["games"],
    )[:65]

    payload = {
        "corpus": {
            "totalValidGames": total_games,
            "totalSeries": total_series,
            "globalBlueWinRate": round(blue_wins / max(1, total_games) * 100, 1),
            "game1Count": gnum_counts[1],
            "game2Count": gnum_counts[2],
            "game3Count": gnum_counts[3],
            "game4Count": gnum_counts[4],
            "game5Count": gnum_counts[5],
            "seasons": "2025–2026 (LCK, LEC, LTA, LCS)",
            "topPatches": [p for p, _ in patches.most_common(6)],
        },
        "teams": teams_out,
        "champions": champs_out,
    }

    out_path = ROOT / "src" / "data" / "gridAggregates.ts"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    ts_code = (
        "// Auto-generated compact statistical aggregates computed from official GRID 2025-2026 LoL corpus.\n"
        "// Zero raw GRID CSVs or .jsonl.zst feeds are stored or redistributed.\n"
        "import type { GridAggregateDataset } from '../core/types';\n\n"
        f"export const GRID_AGGREGATES: GridAggregateDataset = {json.dumps(payload, indent=2)};\n"
    )
    out_path.write_text(ts_code, encoding="utf-8")
    print(f"Wrote {out_path} ({len(teams_out)} teams, {len(champs_out)} champions from {total_games} valid GRID LoL games).")


if __name__ == "__main__":
    main()
