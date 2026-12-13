"""Draws the portfolio's project cards: the project on the left, a frame from
its demo video on the right, inside a phone, two phones, a browser or a
desktop window. (Melodix's card comes from the Melodix repo, same style.)

    python3 scripts/project-cards/make_cards.py            # all projects
    python3 scripts/project-cards/make_cards.py attendo    # just one

Writes public/projects/<id>.webp (1280x720, for the site's 16:9 cards) and
scripts/project-cards/out/<id>.png (1920x1080, for posts).

Needs Pillow and ffmpeg. The demo videos are read from DEMOS; change a
project's `at` (seconds) to show another moment of its demo.
"""

import subprocess
import sys
from dataclasses import dataclass, field
from io import BytesIO
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).resolve().parent
SITE = HERE.parents[1]
FONTS = HERE / "fonts"
DEMOS = Path("/media/infinity/d388ed3e-dae2-4f3a-8c5b-dc62e821e8fd")

W, H = 1920, 1080
BACKGROUND = (13, 12, 12)
WHITE = (255, 255, 255)
GRAY = (190, 190, 190)


@dataclass
class Shot:
    """One frame of a demo video: [video] at [at] seconds, cropped to
    [crop] = (x, y, width, height) when the recording has more than the
    app in it."""

    video: str
    at: float
    crop: tuple | None = None
    label: str | None = None  # under the device, e.g. "Admin"


@dataclass
class Project:
    id: str
    name: str
    headline: tuple
    description: str
    features: list
    stack: list
    accent: tuple
    device: str  # phone | phones | browser | window
    shots: list
    badge: str = ""  # letter in the logo badge (when there's no logo image)
    logo: str | None = None  # an image file next to this script
    url: str = ""  # browser address bar
    title: str = ""  # desktop window title
    extra: dict = field(default_factory=dict)


PROJECTS = [
    Project(
        id="attendo",
        name="Attendo",
        badge="A",
        headline=("Attendance that", "verifies itself."),
        description=(
            "A Flutter app that reads ID cards and verifies faces fully "
            "on-device, with a phone-hosted server that syncs attendance "
            "over the local network."
        ),
        features=["On-device OCR", "Face verification", "Arabic numeral parsing",
                  "Local server & discovery", "Peer-to-peer sync",
                  "Admin & student roles", "Session attendance", "Sentry monitoring"],
        stack=["Flutter", "Cubit", "Tesseract", "ML Kit", "Sentry", "Fastlane"],
        accent=(79, 125, 243),
        device="phones",
        shots=[Shot("AttendoAdmin.mp4", 36, label="Admin"),
               Shot("attendoStudent.mp4", 3.5, label="Student")],
    ),
    Project(
        id="sehhalink",
        name="SehhaLink",
        badge="S",
        headline=("Your family's health,", "in one place."),
        description=(
            "A medical app that turns lab test results into AI-generated "
            "health summaries, with medication tracking and family health "
            "monitoring for parents and children."
        ),
        features=["AI health summaries", "Lab report uploads", "Medication tracking",
                  "Family profiles", "Localization", "Unit tests",
                  "Fastlane CI/CD", "Clean Architecture"],
        stack=["Flutter", "Cubit", "Clean Architecture", "Fastlane", "AI"],
        accent=(42, 167, 184),
        device="phone",
        shots=[Shot("sehhaLink.mp4", 81)],
    ),
    Project(
        id="quizroom",
        name="Quiz-room",
        badge="Q",
        headline=("Exams with", "built-in proctoring."),
        description=(
            "An Electron desktop app where students take timed exams while "
            "their screen is recorded, chunked and securely uploaded to "
            "instructors."
        ),
        features=["Timed exams", "Screen recording", "Chunked uploads",
                  "Interruption-safe backups", "Student dashboard", "Live progress",
                  "Results & rankings", "Light & dark themes"],
        stack=["Electron.js", "JavaScript", "Video"],
        accent=(139, 61, 255),
        device="window",
        title="QuizRoom",
        # The recording is split: during the exam (3:31-4:10) the exam app
        # is the right part of the screen, from x=508.
        shots=[Shot("quiz_room.mp4", 230, crop=(508, 0, 850, 768))],
    ),
    Project(
        id="nomad",
        name="Nomad Test Agent",
        logo="nomad_logo.png",
        headline=("Autonomous", "web testing."),
        description=(
            "A responsive Next.js and React app for an AI testing agent, with "
            "a cross-platform Flutter version built on Clean Architecture."
        ),
        features=["React Query caching", "Live execution logs", "Light & dark modes",
                  "Responsive UI", "Flutter + Riverpod", "Drift local database"],
        stack=["Next.js", "React", "React Query", "Flutter", "Riverpod", "Drift"],
        accent=(240, 178, 122),
        device="browser",
        url="test-agent-frontend.up.railway.app",
        # The page only: without the desktop's dock, top bar and tabs.
        shots=[Shot("TestAgent.mp4", 1.5, crop=(48, 78, 1224, 642))],
    ),
    Project(
        id="portfolio",
        name="Portfolio",
        badge="A",
        headline=("Bilingual portfolio,", "built with Next.js."),
        description=(
            "My personal site: a statically exported Next.js and TypeScript "
            "app in English and Arabic, with light and dark themes, an animated "
            "intro and a built-in content editor."
        ),
        features=["English & Arabic (RTL)", "Light & dark themes", "View transitions",
                  "Animated intro", "Built-in content editor", "Static export",
                  "Cloudflare Pages", "SEO & sitemap"],
        stack=["Next.js", "React", "TypeScript", "CSS", "Cloudflare Pages"],
        accent=(200, 205, 214),
        device="browser",
        # Put the site's real address here once it has one.
        url="Adel Saeed · Portfolio",
        # Recorded by record_site.mjs (project cards in full view, at 15.5 s).
        shots=[Shot(str(HERE / "out" / "site_recording.mp4"), 15.5)],
    ),
]


# Drawing helpers


def font(weight, size):
    return ImageFont.truetype(str(FONTS / f"Satoshi-{weight}.otf"), round(size))


def frame(shot: Shot) -> Image.Image:
    png = subprocess.run(
        ["ffmpeg", "-v", "error", "-ss", str(shot.at), "-i", str(DEMOS / shot.video),
         "-frames:v", "1", "-f", "image2pipe", "-vcodec", "png", "-"],
        check=True, capture_output=True,
    ).stdout
    img = Image.open(BytesIO(png)).convert("RGB")
    if shot.crop:
        x, y, w, h = shot.crop
        img = img.crop((x, y, x + w, y + h))
    return img


def glow(center, radius, color, alpha):
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    cx, cy = center
    ImageDraw.Draw(layer).ellipse((cx - radius, cy - radius, cx + radius, cy + radius),
                                  fill=(*color, alpha))
    return layer.filter(ImageFilter.GaussianBlur(radius * 0.55))


def shifted(color, by=45):
    """The accent's neighbour on the colour wheel, for the second glow."""
    import colorsys
    h, l, s = colorsys.rgb_to_hls(*(c / 255 for c in color))
    r, g, b = colorsys.hls_to_rgb((h + by / 360) % 1, l, s)
    return round(r * 255), round(g * 255), round(b * 255)


def wrap(text, fnt, width, d):
    lines, line = [], ""
    for word in text.split():
        trial = f"{line} {word}".strip()
        if d.textlength(trial, font=fnt) <= width:
            line = trial
        else:
            lines.append(line)
            line = word
    return lines + [line]


def shadow(img, box, radius, blur=40, alpha=200):
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    x0, y0, x1, y1 = box
    ImageDraw.Draw(layer).rounded_rectangle((x0 + 10, y0 + 30, x1 - 10, y1 + 10),
                                            radius=radius, fill=(0, 0, 0, alpha))
    return Image.alpha_composite(img, layer.filter(ImageFilter.GaussianBlur(blur)))


def paste_rounded(img, shot_img, box, radius, top=True):
    """The shot in [box] with rounded corners (only the bottom ones when
    [top] is false: under a window's title bar)."""
    x0, y0, x1, y1 = (round(v) for v in box)
    w, h = x1 - x0, y1 - y0
    pic = shot_img.resize((w, h), Image.LANCZOS).convert("RGBA")
    mask = Image.new("L", (w, h), 0)
    md = ImageDraw.Draw(mask)
    md.rounded_rectangle((0, 0, w - 1, h - 1), radius=radius, fill=255)
    if not top:
        md.rectangle((0, 0, w - 1, radius), fill=255)
    img.paste(pic, (x0, y0), mask)


# Devices


def label_pill(img, cx, y, text, accent):
    d = ImageDraw.Draw(img)
    lf = font("Bold", 24)
    tw = d.textlength(text, font=lf)
    bx0 = cx - tw / 2 - 22
    d.rounded_rectangle((bx0, y, bx0 + tw + 44, y + 46), radius=23, fill=accent)
    d.text((cx, y + 23), text, font=lf, fill=WHITE, anchor="mm")


def phone(img, shot_img, cx, top, screen_h, label=None, accent=None, holes=None):
    """A phone whose screen has the shot's own shape, centred at [cx].

    With [holes] (a list), the screen is left for a video instead: its box
    and corner radius are added to [holes], and the label waits until the
    screens are cut out (it overlaps the screen's bottom edge)."""
    bezel = 14
    screen_w = screen_h * shot_img.width / shot_img.height
    pw, ph = screen_w + 2 * bezel, screen_h + 2 * bezel
    x0, y0 = cx - pw / 2, top
    radius = min(64, pw * 0.13)
    img = shadow(img, (x0, y0, x0 + pw, y0 + ph), radius)
    d = ImageDraw.Draw(img)
    for bx, t, h in [(x0 + pw - 2, 0.24, 0.1), (x0 - 6, 0.2, 0.07), (x0 - 6, 0.29, 0.11)]:
        d.rounded_rectangle((bx, y0 + ph * t, bx + 8, y0 + ph * (t + h)), radius=4,
                            fill=(52, 52, 56))
    d.rounded_rectangle((x0, y0, x0 + pw, y0 + ph), radius=radius, fill=(74, 74, 80))
    d.rounded_rectangle((x0 + 3, y0 + 3, x0 + pw - 3, y0 + ph - 3), radius=radius - 3,
                        fill=(18, 18, 20))
    screen = (x0 + bezel, y0 + bezel, x0 + bezel + screen_w, y0 + bezel + screen_h)
    if holes is not None:
        holes.append({"box": screen, "radius": radius - bezel,
                      "label": (cx, y0 + ph - 26, label, accent) if label else None})
        return img
    paste_rounded(img, shot_img, screen, radius - bezel)
    if label:
        label_pill(img, cx, y0 + ph - 26, label, accent)
    return img


def browser(img, shot_img, x0, width, url, holes=None):
    bar = 50
    content_h = width * shot_img.height / shot_img.width
    h = bar + content_h
    y0 = (H - h) / 2
    img = shadow(img, (x0, y0, x0 + width, y0 + h), 18)
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((x0, y0, x0 + width, y0 + h), radius=18, fill=(32, 32, 36))
    for i, c in enumerate([(255, 95, 87), (254, 188, 46), (40, 200, 64)]):
        cx = x0 + 28 + i * 24
        d.ellipse((cx - 7, y0 + bar / 2 - 7, cx + 7, y0 + bar / 2 + 7), fill=c)
    uf = font("Medium", 19)
    uw = d.textlength(url, font=uf) + 60
    d.rounded_rectangle((x0 + width / 2 - uw / 2, y0 + 11, x0 + width / 2 + uw / 2,
                         y0 + bar - 11), radius=14, fill=(52, 52, 58))
    d.text((x0 + width / 2, y0 + bar / 2), url, font=uf, fill=(205, 205, 210), anchor="mm")
    # The page, with the window's bottom corners.
    page = (x0, y0 + bar, x0 + width, y0 + h)
    if holes is not None:
        holes.append({"box": page, "radius": 18, "top": False, "label": None})
        return img
    paste_rounded(img, shot_img, page, 18, top=False)
    return img


def window(img, shot_img, cx, height, title, holes=None, max_width=840):
    bar = 44
    aspect = shot_img.width / shot_img.height
    # Wide shots get a shorter window, to stay clear of the text.
    height = min(height, max_width / aspect + bar)
    content_w = (height - bar) * aspect
    x0, y0 = cx - content_w / 2, (H - height) / 2
    img = shadow(img, (x0, y0, x0 + content_w, y0 + height), 16)
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((x0, y0, x0 + content_w, y0 + height), radius=16,
                        fill=(236, 236, 240))
    d.text((x0 + 22, y0 + bar / 2), title, font=font("Bold", 20), fill=(60, 60, 70),
           anchor="lm")
    for i, glyph in enumerate(["×", "□", "–"]):
        d.text((x0 + content_w - 26 - i * 40, y0 + bar / 2), glyph,
               font=font("Medium", 22), fill=(90, 90, 100), anchor="mm")
    page = (x0, y0 + bar, x0 + content_w, y0 + height)
    if holes is not None:
        holes.append({"box": page, "radius": 16, "top": False, "label": None})
        return img
    paste_rounded(img, shot_img, page, 16, top=False)
    return img


# The card


def logo_badge(img, p: Project, x, y, size):
    d = ImageDraw.Draw(img)
    if p.logo:
        mark = Image.open(HERE / p.logo).convert("RGBA")
        mark.thumbnail((size, size), Image.LANCZOS)
        img.alpha_composite(mark, (x + (size - mark.width) // 2, y + (size - mark.height) // 2))
        return
    d.rounded_rectangle((x, y, x + size, y + size), radius=size * 0.28, fill=p.accent)
    d.text((x + size / 2, y + size / 2 + 2), p.badge, font=font("Black", size * 0.56),
           fill=WHITE, anchor="mm")


def card(p: Project, holes=None) -> Image.Image:
    """The card. With [holes] (a list), phone screens are left see-through
    for videos, and their boxes are added to [holes] (phones only)."""
    landscape = p.device == "browser"
    img = Image.new("RGBA", (W, H), (*BACKGROUND, 255))
    right_cx = 1400 if not landscape else 1370
    for center, radius, color, alpha in [
        ((260, 160), 520, p.accent, 70),
        ((right_cx, 540), 470, p.accent, 90),
        ((1850, 1020), 420, shifted(p.accent), 60),
        ((700, 1120), 380, p.accent, 35),
    ]:
        img = Image.alpha_composite(img, glow(center, radius, color, alpha))
    d = ImageDraw.Draw(img)

    # Left: the project.
    left = 120
    col = 640 if landscape else 800
    scale = 0.84 if landscape else 1.0
    # The shorter landscape column sits lower, centred against the window.
    down = 70 if landscape else 0
    logo_badge(img, p, left, 112 + down, 84)
    d.text((left + 108, 154 + down), p.name, font=font("Black", 56 * (0.86 if len(p.name) > 12 else 1)),
           fill=WHITE, anchor="lm")
    y = 268 + down
    head = font("Black", 78 * scale)
    for i, line in enumerate(p.headline):
        d.text((left, y), line, font=head, fill=WHITE if i == 0 else p.accent)
        y += 92 * scale
    y += 34
    body = font("Regular", 29 * scale)
    for line in wrap(p.description, body, col, d):
        d.text((left, y), line, font=body, fill=GRAY)
        y += 44 * scale
    y += 36

    chip_h, gap = 58 * scale, 16
    col_w = (col - gap) / 2
    glass = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glass)
    places = [(left + (i % 2) * (col_w + gap), y + (i // 2) * (chip_h + 16))
              for i in range(len(p.features))]
    for cx, cy in places:
        gd.rounded_rectangle((cx, cy, cx + col_w, cy + chip_h), radius=chip_h / 2,
                             fill=(255, 255, 255, 16), outline=(255, 255, 255, 40), width=2)
    img = Image.alpha_composite(img, glass)
    d = ImageDraw.Draw(img)
    chip_font = font("Medium", 25 * scale)
    for (cx, cy), name in zip(places, p.features):
        bx, by = cx + 24, cy + chip_h / 2
        for j, h in enumerate((14, 22, 10)):
            d.rounded_rectangle((bx + j * 8, by - h / 2 * scale, bx + j * 8 + 5,
                                 by + h / 2 * scale), radius=2.5, fill=p.accent)
        d.text((cx + 62, by), name, font=chip_font, fill=WHITE, anchor="lm")

    y = places[-1][1] + chip_h + 34
    tag_font = font("Medium", 21 * scale)
    d.text((left, y + 17), "Built with", font=tag_font, fill=(150, 150, 150), anchor="lm")
    x = left + d.textlength("Built with", font=tag_font) + 18
    tint = tuple(round(c * 0.35 + 255 * 0.65) for c in p.accent)
    for name in p.stack:
        w = d.textlength(name, font=tag_font) + 32
        if x + w > left + col + (150 if landscape else 40):  # next row
            x, y = left, y + 46
        d.rounded_rectangle((x, y, x + w, y + 34), radius=17, outline=(*p.accent, 160),
                            width=2)
        d.text((x + w / 2, y + 17), name, font=tag_font, fill=tint, anchor="mm")
        x += w + 10

    # Right: the demo.
    shots = [frame(s) for s in p.shots]
    if p.device == "phone":
        img = phone(img, shots[0], right_cx, 34, 984, holes=holes)
    elif p.device == "phones":
        # Two phones side by side, the second a little higher.
        img = phone(img, shots[0], 1210, 92, 900, p.shots[0].label, p.accent, holes)
        img = phone(img, shots[1], 1650, 40, 900, p.shots[1].label, p.accent, holes)
    elif p.device == "browser":
        img = browser(img, shots[0], 830, 1050, p.url, holes)
    elif p.device == "window":
        img = window(img, shots[0], right_cx, 860, p.title, holes)
    if holes:
        # Cut the screens out, then put the labels back on top.
        cut = Image.new("L", (W, H), 0)
        cd = ImageDraw.Draw(cut)
        for hole in holes:
            cd.rounded_rectangle(hole["box"], radius=hole["radius"], fill=255)
            if hole.get("top") is False:  # square top corners (under a bar)
                x0, y0, x1, _ = hole["box"]
                cd.rectangle((x0, y0, x1, y0 + hole["radius"]), fill=255)
        img.putalpha(ImageChops.subtract(img.getchannel("A"), cut))
        for hole in holes:
            if hole["label"]:
                label_pill(img, *hole["label"])
    return img


def main(only):
    out = HERE / "out"
    out.mkdir(exist_ok=True)
    (SITE / "public" / "projects").mkdir(parents=True, exist_ok=True)
    for p in PROJECTS:
        if only and p.id not in only:
            continue
        img = card(p).convert("RGB")
        img.save(out / f"{p.id}.png")
        img.resize((1280, 720), Image.LANCZOS).save(
            SITE / "public" / "projects" / f"{p.id}.webp", "WEBP", quality=86, method=6)
        print("made", p.id)


if __name__ == "__main__":
    main(sys.argv[1:])
