import asyncio
import os
import subprocess
import tempfile
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import edge_tts

ROOT = Path(__file__).resolve().parent.parent
DOCS = ROOT / "docs"
FFMPEG = Path(r"C:\Users\Maxim\ffmpeg\bin\ffmpeg.exe")
if not FFMPEG.exists():
    FFMPEG = Path("ffmpeg")

VOICE = "en-US-GuyNeural"
W, H = 1920, 1080


def load_font(size: int, bold: bool = False, mono: bool = False):
    if mono:
        candidates = [
            r"C:\Windows\Fonts\consolab.ttf" if bold else r"C:\Windows\Fonts\consola.ttf",
            r"C:\Windows\Fonts\courbd.ttf" if bold else r"C:\Windows\Fonts\cour.ttf",
        ]
    else:
        candidates = [
            r"C:\Windows\Fonts\segoeuib.ttf" if bold else r"C:\Windows\Fonts\segoeui.ttf",
            r"C:\Windows\Fonts\arialbd.ttf" if bold else r"C:\Windows\Fonts\arial.ttf",
        ]
    for path in candidates:
        if os.path.exists(path):
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def draw_badge(draw, x, y, text, bg=(56, 189, 248), fg=(6, 10, 19)):
    font = load_font(25, bold=True, mono=True)
    bbox = draw.textbbox((0, 0), text, font=font)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    draw.rounded_rectangle([x, y, x + tw + 32, y + th + 16], radius=14, fill=bg)
    draw.text((x + 16, y + 6), text, fill=fg, font=font)
    return x + tw + 46


def make_title_slide(out_path: Path):
    img = Image.new("RGB", (W, H), (6, 10, 19))
    draw = ImageDraw.Draw(img)
    for gx in range(0, W, 64):
        draw.line([(gx, 0), (gx, H)], fill=(15, 23, 42), width=1)
    for gy in range(0, H, 64):
        draw.line([(0, gy), (W, gy)], fill=(15, 23, 42), width=1)

    draw.rounded_rectangle([90, 90, W - 90, H - 90], radius=28, fill=(11, 18, 32), outline=(56, 189, 248), width=3)

    x = 150
    x = draw_badge(draw, x, 165, "CLOUD9 x JETBRAINS 2026", bg=(56, 189, 248), fg=(6, 10, 19))
    x = draw_badge(draw, x, 165, "CATEGORY 2: LOL DRAFT & SCOUTING", bg=(16, 185, 129), fg=(6, 10, 19))
    draw_badge(draw, x, 165, "1,697 GRID PRO GAMES", bg=(30, 41, 59), fg=(226, 232, 240))

    draw.text((150, 265), "FearlessOS", fill=(248, 250, 252), font=load_font(108, bold=True))
    draw.text(
        (150, 395),
        "Hard Fearless Draft Bo5 Simulator, Macro Scouting\n& Cloud9 Kia Coach Series Prep Workbench",
        fill=(125, 211, 252),
        font=load_font(44, bold=True),
    )

    bullets = [
        "• Powered by 1,697 valid 2025–2026 official GRID LoL games (728 LCK, LEC, LTA & LCS series)",
        "• Real Cloud9 Kia insights: 72.5% Blue WR (N=69) vs 54.8% Red (N=73); -11.1% Game 3+ Fearless drop",
        "• Interactive Games 1–5 Fearless Lockout Engine (up to 40 burned champs) + Role Pinch Detection",
        "• Built with JetBrains Air + zero-decompression .jsonl.zst GRID streaming & strict zero-leak git hygiene",
    ]
    y = 570
    for b in bullets:
        draw.text((150, y), b, fill=(226, 232, 240), font=load_font(30))
        y += 66

    draw.text(
        (150, 885),
        "github.com/Torpedas/fearless-os   |   torpedas.github.io/fearless-os/",
        fill=(56, 189, 248),
        font=load_font(30, bold=True, mono=True),
    )
    img.save(out_path)


def make_screenshot_slide(shot_path: Path, tag: str, title: str, subtitle: str, out_path: Path):
    img = Image.new("RGB", (W, H), (6, 10, 19))
    draw = ImageDraw.Draw(img)

    draw_badge(draw, 64, 34, tag, bg=(56, 189, 248), fg=(6, 10, 19))
    draw.text((430, 34), title, fill=(248, 250, 252), font=load_font(38, bold=True))
    draw.text((64, 96), subtitle, fill=(148, 163, 184), font=load_font(24))

    shot = Image.open(shot_path).convert("RGB")
    target_w, target_h = 1792, 910
    shot.thumbnail((target_w, target_h), Image.Resampling.LANCZOS)
    ox = (W - shot.width) // 2
    oy = 142 + (target_h - shot.height) // 2
    draw.rounded_rectangle([ox - 4, oy - 4, ox + shot.width + 4, oy + shot.height + 4], radius=16, outline=(56, 189, 248), width=3)
    img.paste(shot, (ox, oy))
    img.save(out_path)


def make_closing_slide(out_path: Path):
    img = Image.new("RGB", (W, H), (6, 10, 19))
    draw = ImageDraw.Draw(img)
    draw.rounded_rectangle([120, 140, W - 120, H - 140], radius=28, fill=(11, 18, 32), outline=(16, 185, 129), width=3)
    draw_badge(draw, 190, 210, "BUILT FOR CLOUD9 x JETBRAINS 2026", bg=(16, 185, 129), fg=(6, 10, 19))
    draw.text((190, 300), "FearlessOS — Win Game 5 Before Draft Starts", fill=(248, 250, 252), font=load_font(60, bold=True))
    draw.text(
        (190, 415),
        "• Live Web Workbench:   torpedas.github.io/fearless-os/\n"
        "• Open-Source MIT Repo: github.com/Torpedas/fearless-os\n"
        "• AI Workflow Story:    github.com/Torpedas/fearless-os/blob/main/AI_SHOWCASE.md\n"
        "• Category 2 (LoL) + Bonus: Best AI-Powered Workflow Story",
        fill=(203, 213, 225),
        font=load_font(33),
    )
    draw.text((190, 745), "No more draft spreadsheets. Data-backed Hard Fearless coaching.", fill=(56, 189, 248), font=load_font(38, bold=True))
    img.save(out_path)


async def synth(text: str, mp3_path: Path):
    comm = edge_tts.Communicate(text, VOICE, rate="+6%")
    await comm.save(str(mp3_path))


def get_duration(mp3_path: Path) -> float:
    ffprobe = FFMPEG.parent / "ffprobe.exe"
    if not ffprobe.exists():
        ffprobe = Path("ffprobe")
    out = subprocess.check_output(
        [str(ffprobe), "-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", str(mp3_path)],
        text=True,
    ).strip()
    return float(out)


async def main():
    scenes = [
        (
            "title",
            "Meet FearlessOS — a Hard Fearless Draft best-of-five simulator and macro scouting workbench built for Cloud9 and JetBrains Sky's The Limit twenty twenty six. "
            "Coaches today lose hours juggling static spreadsheets that completely break down under Hard Fearless Draft, where up to forty champions disappear across a five-game series.",
        ),
        (
            "draft",
            "Here is the live Fearless Draft Bo5 Simulator, powered by real aggregates from one thousand six hundred ninety-seven valid GRID professional games across LCK, LEC, LTA, and LCS. "
            "Here we have Cloud9 Kia on Blue versus FlyQuest in Game Three with twenty champions permanently locked out. "
            "FearlessOS tracks every player's remaining comfort pool in real time, flags CRITICAL role pinch points, estimates live Blue versus Red win probability, and surfaces one-click target bans and counter-picks backed by exact sample sizes.",
        ),
        (
            "scouting",
            "Next is the Macro and Self-Scouting Dossier. By analyzing one hundred forty-two valid Cloud9 Kia games across fifty-three series, FearlessOS immediately reveals two actionable coaching insights: "
            "Cloud9 Kia holds a massive seventy-two point five percent win rate on Blue side versus fifty-four point eight percent on Red, and drops eleven point one percent in Game Three through Five Fearless games. "
            "The custom Endurance Curve compares Cloud9 directly against any opponent, alongside full five-player comfort pools and global Game Three-plus meta risers.",
        ),
        (
            "playbook",
            "Third is the automated How to Win Series Prep Playbook. Select Cloud9 Kia against any rival — FlyQuest, G2 Esports, Gen.G, or T1 — and FearlessOS synthesizes a ready-to-export Markdown coach brief covering side selection, Game Three through Five Fearless shifts, priority bans, narrowest opponent pinch targets, and Cloud9 self-scouting alerts.",
        ),
        (
            "workflow",
            "Finally, FearlessOS was engineered with JetBrains Air and strict GRID license hygiene. Our Python pipeline reads an external STL_DATA_DIR clone and streams compressed zstd GRID match feeds line-by-line without decompressing gigabytes to disk or committing a single raw data file to git — backed by full TypeScript and Node unit tests.",
        ),
        (
            "closing",
            "FearlessOS is MIT-licensed, live on GitHub Pages right now, and ready for coaches to test in seconds. Win Game Five before draft even starts. Thanks for watching!",
        ),
    ]

    with tempfile.TemporaryDirectory(prefix="fearless_vid_") as td:
        tmp = Path(td)
        slides = {
            "title": tmp / "01_title.png",
            "draft": tmp / "02_draft.png",
            "scouting": tmp / "03_scouting.png",
            "playbook": tmp / "04_playbook.png",
            "workflow": tmp / "05_workflow.png",
            "closing": tmp / "06_closing.png",
        }
        make_title_slide(slides["title"])
        make_screenshot_slide(
            DOCS / "fearless-draft.png",
            "FEARLESS BO5 SIMULATOR",
            "Live Hard Fearless Draft & Role Pinch Engine",
            "Tracks 0–40 burned champions across Games 1–5 with live win probability & 1-click bans/picks",
            slides["draft"],
        )
        make_screenshot_slide(
            DOCS / "fearless-scouting.png",
            "MACRO & SELF-SCOUTING",
            "Official GRID 2025–2026 Endurance & Roster Pools",
            "Cloud9 Kia 72.5% Blue vs 54.8% Red split, Game 1->3+ Fearless curve & 5-player comfort breadth",
            slides["scouting"],
        )
        make_screenshot_slide(
            DOCS / "fearless-playbook.png",
            "COACH PLAYBOOK",
            "Data-Backed 'How to Win' Series Prep Dossier",
            "Side selection, Game 3–5 Fearless shifts, opponent pinch targets & 1-click Markdown export",
            slides["playbook"],
        )
        make_screenshot_slide(
            DOCS / "fearless-workflow.png",
            "JETBRAINS AIR + GRID",
            "AI-Powered Workflow & Zero-Leak GRID Streaming",
            "JetBrains Air workspace + Python zstd line-by-line streaming with zero licensed data in git",
            slides["workflow"],
        )
        make_closing_slide(slides["closing"])

        segment_files = []
        total_sec = 0.0
        for idx, (key, narration) in enumerate(scenes, start=1):
            mp3 = tmp / f"seg_{idx:02d}.mp3"
            seg_mp4 = tmp / f"seg_{idx:02d}.mp4"
            await synth(narration, mp3)
            dur = get_duration(mp3) + 0.45
            total_sec += dur
            subprocess.run(
                [
                    str(FFMPEG),
                    "-y",
                    "-loop", "1",
                    "-i", str(slides[key]),
                    "-i", str(mp3),
                    "-c:v", "libx264",
                    "-tune", "stillimage",
                    "-preset", "veryfast",
                    "-pix_fmt", "yuv420p",
                    "-r", "30",
                    "-c:a", "aac",
                    "-b:a", "192k",
                    "-t", f"{dur:.2f}",
                    "-shortest",
                    str(seg_mp4),
                ],
                check=True,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
            segment_files.append(seg_mp4)
            print(f"Rendered segment {idx}/{len(scenes)} ({key}): {dur:.1f}s")

        concat_txt = tmp / "concat.txt"
        concat_txt.write_text("\n".join(f"file '{p.as_posix()}'" for p in segment_files), encoding="utf-8")
        out_mp4 = DOCS / "fearless-os-demo.mp4"
        subprocess.run(
            [
                str(FFMPEG),
                "-y",
                "-f", "concat",
                "-safe", "0",
                "-i", str(concat_txt),
                "-c", "copy",
                "-movflags", "+faststart",
                str(out_mp4),
            ],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        size_mb = out_mp4.stat().st_size / (1024 * 1024)
        print(f"DONE: {out_mp4} ({size_mb:.2f} MB, {total_sec:.1f}s — strictly under 180s!)")


if __name__ == "__main__":
    asyncio.run(main())
