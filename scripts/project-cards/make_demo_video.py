"""Turns a project card into a demo video: the card, with the demo
recordings playing inside its phones.

    python3 scripts/project-cards/make_demo_video.py attendo

Writes, in scripts/project-cards/out/:
  <id>_demo.mp4   1920x1080, 60 fps, silent
  <id>_demo.gif   a short clip of it (README size)

Each recording starts at its own moment ([start], seconds into the video),
waiting on its first frame before and holding its last frame after, so two
phones can tell one story. Needs Pillow and ffmpeg.
"""

import subprocess
import sys

from make_cards import DEMOS, HERE, PROJECTS, card

# Per project: when each shot's recording starts (seconds into the video),
# which part becomes the GIF, the frame rate, and optionally how many
# seconds to skip at the start of each recording.
VIDEOS = {
    # The admin creates a session (~0:34); the student then finds it,
    # checks in (~0:37), and appears on the admin's attendance list (~0:41).
    "attendo": {"starts": [0, 30.5], "gif": (29, 13), "fps": 60},
    # Sign up, log in, then the dashboard: upload a lab report and its AI
    # summary (the GIF).
    "sehhalink": {"starts": [0], "gif": (55, 14), "fps": 30},
    # The first 1.5 s show the screen recorder's own window: skipped.
    "nomad": {"starts": [0], "skip": [1.5], "gif": (86, 14), "fps": 30},
    # Only the exam (3:31-4:10): there the exam window stays in one place;
    # elsewhere it moves, and the rest shows the instructor's browser.
    "quizroom": {"starts": [0], "skip": [211], "take": [39], "gif": (0, 14),
                 "fps": 35},
    # The site's own recording (record_site.mjs); the GIF is the projects.
    "portfolio": {"starts": [0], "gif": (6.5, 14), "fps": 30},
}


def duration(video):
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration",
         "-of", "csv=p=0", str(DEMOS / video)],
        check=True, capture_output=True, text=True,
    ).stdout
    return float(out)


def make(pid):
    p = next(p for p in PROJECTS if p.id == pid)
    plan = VIDEOS[pid]
    out = HERE / "out"
    out.mkdir(exist_ok=True)

    holes = []
    frame_png = out / f"{pid}_frame.png"
    card(p, holes).save(frame_png)

    starts = plan["starts"]
    skips = plan.get("skip", [0] * len(p.shots))
    fps = plan["fps"]
    takes = plan.get("take", [None] * len(p.shots))
    lengths = [take or duration(s.video) - skip
               for s, skip, take in zip(p.shots, skips, takes)]
    length = max(start + n for start, n in zip(starts, lengths))

    inputs, chains = [], []
    for i, (shot, start, hole) in enumerate(zip(p.shots, starts, holes)):
        x0, y0, x1, y1 = (round(v) for v in hole["box"])
        tail = length - start - lengths[i]
        if skips[i]:
            inputs += ["-ss", str(skips[i])]
        if takes[i]:
            inputs += ["-t", str(takes[i])]
        inputs += ["-i", str(DEMOS / shot.video)]
        crop = ""
        if shot.crop:
            cx, cy, cw, ch = shot.crop
            crop = f"crop={cw}:{ch}:{cx}:{cy},"
        chains.append(
            f"[{i}:v]{crop}fps={fps},scale={x1 - x0}:{y1 - y0}:flags=lanczos,setsar=1,"
            f"tpad=start_mode=clone:start_duration={start}"
            f":stop_mode=clone:stop_duration={max(tail, 0) + 0.1}[s{i}]"
        )
    frame_index = len(p.shots)
    graph = [f"color=black:s=1920x1080:r={fps}:d={length}[base]", *chains]
    last = "base"
    for i, hole in enumerate(holes):
        x0, y0 = round(hole["box"][0]), round(hole["box"][1])
        graph.append(f"[{last}][s{i}]overlay={x0}:{y0}:eof_action=repeat[l{i}]")
        last = f"l{i}"
    graph.append(f"[{last}][{frame_index}:v]overlay=0:0,format=yuv420p[v]")

    video = out / f"{pid}_demo.mp4"
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", *inputs, "-i", str(frame_png),
         "-filter_complex", ";".join(graph), "-map", "[v]", "-an",
         "-t", f"{length:.2f}",
         "-c:v", "libx264", "-preset", "slow", "-crf", "20",
         "-movflags", "+faststart", str(video)],
        check=True,
    )
    print("made", video.name)

    start, seconds = plan["gif"]
    gif = out / f"{pid}_demo.gif"
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-ss", str(start), "-t", str(seconds),
         "-i", str(video), "-vf",
         "fps=15,scale=960:-1:flags=lanczos,split[a][b];"
         "[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=sierra2_4a",
         str(gif)],
        check=True,
    )
    print("made", gif.name)
    frame_png.unlink()


if __name__ == "__main__":
    for pid in sys.argv[1:] or VIDEOS:
        make(pid)
