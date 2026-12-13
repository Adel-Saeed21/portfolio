"""Cuts the short, silent clips that play inside the device frame when a
visitor presses and holds a project card.

    python3 scripts/project-cards/make_previews.py            # all
    python3 scripts/project-cards/make_previews.py melodix    # one

Writes, in public/projects/previews/:
  <id>.mp4    H.264, no audio, faststart (plays as soon as it starts loading)
  <id>.webp   its first frame, shown while the video loads

Each clip is a few highlights of the full recording, joined and sped up.
Needs ffmpeg.
"""

import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = HERE.parent.parent / "public" / "projects" / "previews"
DRIVE = Path("/media/infinity/d388ed3e-dae2-4f3a-8c5b-dc62e821e8fd")
DOWNLOADS = Path.home() / "Downloads"

# Per project: the recording, the highlights as (start, seconds), the speed,
# an optional crop (x, y, width, height) and the output width in pixels.
# Phone clips are 480 px wide (sharp at the ~300 px the frame is drawn at on
# a 2x screen); desktop clips 960 px.
PREVIEWS = {
    # Library, new playlist, smart playlist rules, videos, player, lyrics.
    "melodix": {
        "video": DOWNLOADS / "Picsart_26-11-30_07-04-20-407.mp4",
        "parts": [(40, 6), (60, 5), (158, 6), (218, 5), (238, 6), (256, 7)],
        "speed": 1.25, "width": 480,
    },
    # Dashboard and notifications (starts after the save-password dialog),
    # new run, live run with screenshots, Arabic settings, recording, report.
    "nomad-mobile": {
        "video": DOWNLOADS / "VID_20261206080317.mp4",
        "parts": [(59.5, 9), (95, 7), (135, 12), (175, 6), (215, 7), (275, 8)],
        "speed": 1.5, "width": 480,
    },
    # Landing, new project, new run, live execution log, run report.
    "nomad-web": {
        "video": DRIVE / "TestAgent.mp4",
        "parts": [(2, 8), (18, 8), (60, 10), (110, 14), (150, 8)],
        "speed": 1.6, "crop": (48, 78, 1224, 642), "width": 960,
    },
    # Log in, profile, upload a lab report and read its AI summary.
    "sehhalink": {
        "video": DRIVE / "sehhaLink.mp4",
        "parts": [(52, 45)],
        "speed": 1.4, "width": 480,
    },
    # The admin creates a session and sees the student check in.
    "attendo": {
        "video": DRIVE / "AttendoAdmin.mp4",
        "parts": [(18, 43)],
        "speed": 1.4, "width": 480,
    },
    # The exam window (elsewhere the recording shows other windows).
    "quizroom": {
        "video": DRIVE / "quiz_room.mp4",
        "parts": [(211, 39)],
        "speed": 1.25, "crop": (508, 0, 850, 768), "width": 720,
    },
}


def make(pid: str) -> None:
    p = PREVIEWS[pid]
    pre = ""
    if crop := p.get("crop"):
        x, y, w, h = crop
        pre = f"crop={w}:{h}:{x}:{y},"
    chains, labels = [], []
    for i, (start, length) in enumerate(p["parts"]):
        chains.append(
            f"[0:v]trim=start={start}:duration={length},setpts=PTS-STARTPTS,"
            f"{pre}scale={p['width']}:-2,setsar=1,fps=30[v{i}]"
        )
        labels.append(f"[v{i}]")
    graph = ";".join(chains)
    graph += f";{''.join(labels)}concat=n={len(labels)}:v=1:a=0,"
    graph += f"setpts=PTS/{p['speed']},fps=30[out]"

    OUT.mkdir(parents=True, exist_ok=True)
    mp4 = OUT / f"{pid}.mp4"
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-i", str(p["video"]),
         "-filter_complex", graph, "-map", "[out]", "-an",
         "-c:v", "libx264", "-preset", "slow", "-crf", "30",
         "-pix_fmt", "yuv420p", "-profile:v", "high", "-movflags", "+faststart",
         str(mp4)],
        check=True,
    )
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-i", str(mp4), "-frames:v", "1",
         "-c:v", "libwebp", "-quality", "80", str(OUT / f"{pid}.webp")],
        check=True,
    )
    print(f"{pid}: {mp4.stat().st_size / 1e6:.1f} MB")


if __name__ == "__main__":
    for pid in sys.argv[1:] or PREVIEWS:
        make(pid)
